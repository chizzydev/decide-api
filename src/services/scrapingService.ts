// decide-api/src/services/scrapingService.ts
// Jumia: axios + cheerio scrape of catalog/?q=<term>&c=1229
// Slot:  axios with manually supplied X-Visibility token (env: SLOT_X_VISIBILITY)
//        When the token expires (HTTP 400/403), grab a fresh one:
//        slot.ng → DevTools → Network → any api-prod.slot.ng request → x-visibility header

import axios, { AxiosInstance } from 'axios'
import * as cheerio from 'cheerio'
import pool from '../config/db'
import {
  normalizeText,
  tokenize,
  isNameMatch,
  isPhoneFirstListing,
  hasSeriesMismatch,
  scoreNameMatch,
  BRAND_TOKENS,
} from '../utils/phoneNameMatching'
import {
  derivePhoneSearchTerms,
  getPhoneSearchTerms,
} from './phoneSearchAliasService'

// ── Types ──────────────────────────────────────────────────────────────────

export interface ScrapedPrice {
  price_ngn: number
  url: string | null
  in_stock: boolean
  product_name?: string
  variant_id?: number | null
  variant_label?: string | null
  variant_ram_gb?: number | null
  variant_storage_gb?: number | null
}

type StoreName = 'jumia' | 'slot'

export type StoreHtmlFetcher = (url: string) => Promise<{
  html: string
  finalUrl?: string
}>

type PageValidationResult = {
  ok: boolean
  finalUrl: string
  pageNames: string[]
  reason?: string
  pageScore?: number
}

type CandidateValidationResult = {
  ok: boolean
  reason?: string
  nameScore?: number
}

interface Candidate {
  store: StoreName
  productName: string
  price_ngn: number
  url: string
  in_stock: boolean
  cardScore: number
}

interface ValidatedCandidate extends Candidate {
  pageScore: number
  totalScore: number
  pageNames: string[]
}

interface PhoneVariantRow {
  id: number
  label: string
  ram_gb: number | null
  storage_gb: number | null
  is_default: boolean
}

interface PhoneContext {
  phoneName: string
  variants: PhoneVariantRow[]
  priceSearchTerms: string[]
}

class StoreFetchError extends Error {
  constructor(
    public readonly store: StoreName,
    public readonly reason: string
  ) {
    super(reason)
    this.name = 'StoreFetchError'
  }
}

// ── HTTP client ────────────────────────────────────────────────────────────

const USER_AGENTS = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:123.0) Gecko/20100101 Firefox/123.0',
]

const randomUA = () => USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)]

const httpClient: AxiosInstance = axios.create({
  timeout: 15000,
  maxRedirects: 5,
})

const isTransportFailure = (error: unknown): boolean => {
  const candidate = error as {
    code?: string
    message?: string
    response?: unknown
  }

  if (candidate?.response) return false

  const code = (candidate?.code ?? '').toUpperCase()
  if (['ECONNREFUSED', 'ECONNRESET', 'ETIMEDOUT', 'ENOTFOUND', 'EAI_AGAIN'].includes(code)) {
    return true
  }

  const message = candidate?.message ?? ''
  return /ECONNREFUSED|ECONNRESET|ETIMEDOUT|ENOTFOUND|EAI_AGAIN|timeout|socket hang up/i.test(
    message
  )
}

// ── Brand-aware price floors ───────────────────────────────────────────────

const getHttpStatus = (error: unknown): number | null => {
  const status = (error as { response?: { status?: unknown } })?.response?.status
  return typeof status === 'number' ? status : null
}

const isStoreAccessFailure = (error: unknown): boolean => {
  const status = getHttpStatus(error)

  return (
    isTransportFailure(error) ||
    status === 400 ||
    status === 401 ||
    status === 403 ||
    status === 408 ||
    status === 409 ||
    status === 425 ||
    status === 429 ||
    (typeof status === 'number' && status >= 500)
  )
}

const BRAND_PRICE_FLOORS: Record<string, number> = {
  apple: 300_000,
  iphone: 300_000,
  samsung: 60_000,
  google: 150_000,
  oneplus: 150_000,
  oppo: 80_000,
  xiaomi: 50_000,
  redmi: 40_000,
  tecno: 30_000,
  infinix: 30_000,
  itel: 25_000,
  realme: 40_000,
  nokia: 30_000,
}

const DEFAULT_PRICE_FLOOR = 80_000

const ACCESSORY_KEYWORDS = [
  'case',
  'cover',
  'pouch',
  'protector',
  'film',
  'wallet case',
   'wristband',
  'wristbands',
  'screen guard',
  'tempered glass',
  'phone case',
  'flip case',
  'back case',
  'silicone case',
  'silicon case',
  'shockproof',
  'bumper',
  'back cover',
  'screen protector',
  'ring holder',
  'kickstand',
  'strap case',
  'leather case',
  'charger',
  'charging head',
  'charging brick',
  'adapter',
  'earbuds',
  'earphone',
  'headphone',
  'power bank',
  'replacement screen',
]

const PHONE_SIGNAL_KEYWORDS = [
  'ram',
  'rom',
  'storage',
  'dual sim',
  'sim',
  'mah',
  'android',
  '5g',
  '4g',
  'amoled',
  'oled',
  'gb',
  'fingerprint',
  'camera',
  'display',
  'smartphone',
  'phone',
  'charging case',
]

const SLOT_GENERIC_PAGE_PREFIX = 'slot best online shop'
const PAGE_FETCH_LIMIT = 8
const MIN_ACCEPTABLE_TOTAL_SCORE = 140
const MIN_SCORE_GAP = 12
const MIN_CARD_NAME_SCORE = 95
const MIN_PAGE_NAME_SCORE = 110

const MODEL_NOISE_TOKENS = new Set([
  'apple',
  'black',
  'white',
  'silver',
  'gold',
  'blue',
  'deep',
  'cosmic',
  'orange',
  'purple',
  'natural',
  'desert',
  'titanium',
  'nano',
  'single',
  'dual',
  'sim',
  'esim',
  'physical',
  'ios',
  'lte',
  'ram',
  'rom',
  'gb',
  'tb',
  'mah',
  'inch',
  'inches',
])

const getPriceFloor = (phoneName: string): number => {
  const lower = phoneName.toLowerCase()
  for (const [brand, floor] of Object.entries(BRAND_PRICE_FLOORS)) {
    if (lower.startsWith(brand)) return floor
  }
  return DEFAULT_PRICE_FLOOR
}

const formatVariantLabel = (
  storage_gb: number | null,
  ram_gb: number | null
): string | null => {
  if (storage_gb && ram_gb) return `${storage_gb}GB / ${ram_gb}GB RAM`
  if (storage_gb) return `${storage_gb}GB`
  if (ram_gb) return `${ram_gb}GB RAM`
  return null
}

const extractVariantNumbers = (
  value: string
): { ram_gb: number | null; storage_gb: number | null } => {
  const normalized = value.toLowerCase()
  const ramMatch = normalized.match(/\b(\d{1,2})\s*gb\s*(?:ram|memory)\b/)

  const sizeMatches = Array.from(normalized.matchAll(/\b(\d{1,4})\s*(tb|gb)\b/g)).map(
    (match) => {
      const raw = Number(match[1])
      const size = match[2] === 'tb' ? raw * 1024 : raw
      const start = match.index ?? 0
      const context = normalized.slice(Math.max(0, start - 8), start + 24)

      return { size, context }
    }
  )

  const ram_gb = ramMatch ? Number(ramMatch[1]) : null

  const storageCandidate = sizeMatches
    .filter(({ size, context }) => {
      if (ram_gb != null && size === ram_gb && context.includes('ram')) {
        return false
      }

      return (
        context.includes('rom') ||
        context.includes('storage') ||
        context.includes('internal') ||
        size >= 32
      )
    })
    .sort((left, right) => right.size - left.size)[0]

  return {
    ram_gb,
    storage_gb: storageCandidate?.size ?? null,
  }
}

const resolveVariantForListing = (
  variants: PhoneVariantRow[],
  listingText: string
): PhoneVariantRow | null => {
  if (variants.length === 0) return null

  const parsed = extractVariantNumbers(listingText)
  const defaultVariant = variants.find((variant) => variant.is_default) ?? variants[0]
  const hasParsedVariantSignal = parsed.ram_gb != null || parsed.storage_gb != null

  if (!hasParsedVariantSignal) {
    return defaultVariant
  }

  const variantMatchesParsedNumbers = (variant: PhoneVariantRow): boolean => {
    if (parsed.storage_gb != null) {
      if (variant.storage_gb == null || variant.storage_gb !== parsed.storage_gb) {
        return false
      }
    }

    if (parsed.ram_gb != null) {
      if (variant.ram_gb == null || variant.ram_gb !== parsed.ram_gb) {
        return false
      }
    }

    return true
  }

  if (variants.length === 1) {
    return variantMatchesParsedNumbers(variants[0]) ? variants[0] : null
  }

  const ranked = variants
    .map((variant) => {
      let score = variant.is_default ? 1 : 0

      if (parsed.storage_gb != null) {
        if (variant.storage_gb === parsed.storage_gb) score += 4
        else if (variant.storage_gb != null) score -= 3
      }

      if (parsed.ram_gb != null) {
        if (variant.ram_gb === parsed.ram_gb) score += 3
        else if (variant.ram_gb != null) score -= 2
      }

      return { variant, score }
    })
    .sort((left, right) => right.score - left.score)

  return ranked[0]?.score > 0 ? ranked[0].variant : null
}

// ── Helpers ────────────────────────────────────────────────────────────────

const getPhoneContext = async (phone_id: number): Promise<PhoneContext | null> => {
  const phoneResult = await pool.query<{ name: string }>(
    'SELECT name FROM phones WHERE id = $1',
    [phone_id]
  )
  const phoneName = phoneResult.rows[0]?.name

  if (!phoneName) return null

  const [variantsResult, priceSearchTerms] = await Promise.all([
    pool.query<PhoneVariantRow>(
      `SELECT id, label, ram_gb, storage_gb, is_default
       FROM phone_variants
       WHERE phone_id = $1
         AND is_active = true
       ORDER BY is_default DESC, storage_gb NULLS LAST, ram_gb NULLS LAST, id ASC`,
      [phone_id]
    ),
    getPhoneSearchTerms(pool, phone_id, phoneName, 'price'),
  ])

  return {
    phoneName,
    variants: variantsResult.rows,
    priceSearchTerms,
  }
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

const escapeRegex = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const includesPhrase = (haystack: string, needle: string): boolean => {
  const escaped = escapeRegex(needle)
  const pattern = new RegExp(`(?:^|\\s)${escaped}(?:$|\\s)`)
  return pattern.test(haystack)
}

const parseNairaPrice = (raw: string | number): number | null => {
  if (typeof raw === 'number') return raw > 0 ? Math.round(raw) : null

  const first = String(raw).split('-')[0]
  const digitsOnly = first.replace(/[^\d]/g, '')
  if (!digitsOnly) return null

  const parsed = parseInt(digitsOnly, 10)
  return Number.isNaN(parsed) ? null : parsed
}

const hasAccessoryKeyword = (value: string): boolean => {
  const normalized = normalizeText(value)
  return ACCESSORY_KEYWORDS.some((keyword) =>
    includesPhrase(normalized, normalizeText(keyword))
  )
}

const countAccessorySignals = (...values: Array<string | null | undefined>): number => {
  let count = 0
  for (const value of values) {
    if (value && hasAccessoryKeyword(value)) count++
  }
  return count
}

const countPhoneSignals = (...values: Array<string | null | undefined>): number => {
  let count = 0
  for (const value of values) {
    const normalized = normalizeText(value ?? '')
    if (!normalized) continue

    if (
      PHONE_SIGNAL_KEYWORDS.some((keyword) =>
        includesPhrase(normalized, normalizeText(keyword))
      )
    ) {
      count++
    }
  }
  return count
}

const isAccessoryFirstListing = (
  expectedPhoneName: string,
  productName: string,
  productUrl?: string | null,
  pageTitle?: string | null
): boolean => {
  const normalizedExpected = normalizeText(expectedPhoneName)
  const normalizedProduct = normalizeText(productName)
  const normalizedPage = normalizeText(pageTitle ?? '')

  const strongMainModelMatch =
    isNameMatch(expectedPhoneName, productName) ||
    (!!pageTitle && isNameMatch(expectedPhoneName, pageTitle))

  const accessorySignals = countAccessorySignals(productName, productUrl, pageTitle)
  const phoneSignals = countPhoneSignals(productName, pageTitle)

  const hasAllowedBundleSignal =
    includesPhrase(normalizedProduct, 'with charging case') ||
    includesPhrase(normalizedPage, 'with charging case')

  if (accessorySignals >= 2 && phoneSignals === 0) return true
  if (!strongMainModelMatch && accessorySignals > 0) return true
  if (accessorySignals >= 2 && !hasAllowedBundleSignal) return true
  if (
    accessorySignals > 0 &&
    !hasAllowedBundleSignal &&
    !includesPhrase(normalizedProduct, normalizedExpected)
  ) {
    return true
  }

  return false
}

const toAbsoluteJumiaUrl = (value: string | null | undefined): string | null => {
  if (!value) return null
  if (value.startsWith('http://') || value.startsWith('https://')) return value
  return `https://www.jumia.com.ng${value}`
}

const isGenericJumiaListingTitle = (title: string): boolean => {
  const normalized = normalizeText(title)
  return (
    normalized.includes('jumia nigeria') &&
    normalized.includes('online shopping')
  )
}

const isLikelyListingUrl = (finalUrl: string, store: StoreName): boolean => {
  const lower = finalUrl.toLowerCase()

  if (store === 'jumia') {
    return (
      lower.includes('/catalog/') ||
      lower.includes('?q=') ||
      lower.includes('/mlp-') ||
      lower.includes('/all-products/')
    )
  }

  return (
    lower.includes('/search') ||
    lower.includes('/shop/') ||
    lower.includes('/category/') ||
    lower.endsWith('slot.ng/') ||
    lower === 'https://slot.ng/'
  )
}

const extractJsonLdNames = (html: string): string[] => {
  const $ = cheerio.load(html)
  const names: string[] = []

  $('script[type="application/ld+json"]').each((_, el) => {
    const raw = $(el).html()?.trim()
    if (!raw) return

    try {
      const parsed = JSON.parse(raw)
      const objects = Array.isArray(parsed) ? parsed : [parsed]

      for (const item of objects) {
        if (item && typeof item === 'object') {
          const maybeName =
            typeof item.name === 'string'
              ? item.name.trim()
              : typeof item?.itemListElement?.[0]?.name === 'string'
              ? item.itemListElement[0].name.trim()
              : ''

          if (maybeName) names.push(maybeName)
        }
      }
    } catch {
      // ignore malformed JSON-LD
    }
  })

  return names
}

const extractPageNames = (html: string): string[] => {
  const $ = cheerio.load(html)

  const names = [
    $('meta[property="og:title"]').attr('content')?.trim() ?? '',
    $('meta[name="twitter:title"]').attr('content')?.trim() ?? '',
    $('meta[name="title"]').attr('content')?.trim() ?? '',
    $('h1').first().text().trim(),
    $('[itemprop="name"]').first().text().trim(),
    $('.product-name').first().text().trim(),
    $('.product_title').first().text().trim(),
    $('title').text().trim(),
    ...extractJsonLdNames(html),
  ]
    .map((value) => value.trim())
    .filter(Boolean)

  return Array.from(new Set(names))
}

const buildCanonicalModelKey = (value: string): string => {
  const normalized = normalizeText(value)
  const tokens = tokenize(normalized)

  const filtered = tokens.filter((token) => {
    if (BRAND_TOKENS.includes(token as (typeof BRAND_TOKENS)[number])) return false
    if (MODEL_NOISE_TOKENS.has(token)) return false
    if (/^\d+(gb|mb|tb)$/i.test(token)) return false
    if (/^\d+(\.\d+)?$/.test(token)) return false
    if (/^\d+(\.\d+)?(inch|inches)$/.test(token)) return false
    if (/^\d+mah$/i.test(token)) return false
    if (/^\d+w$/i.test(token)) return false
    return true
  })

  return filtered.join(' ').trim()
}

const validateCandidateBeforePageFetch = (
  _store: StoreName,
  expectedPhoneName: string,
  productName: string,
  productUrl: string
): CandidateValidationResult => {
  if (!productName.trim()) {
    return { ok: false, reason: 'missing product name' }
  }

  if (hasSeriesMismatch(expectedPhoneName, productName)) {
    return { ok: false, reason: `series mismatch on card "${productName}"` }
  }

  const nameScore = scoreNameMatch(expectedPhoneName, productName)

  if (nameScore < MIN_CARD_NAME_SCORE) {
    return {
      ok: false,
      reason: `weak card match (${nameScore}) on "${productName}"`,
      nameScore,
    }
  }

  if (!isPhoneFirstListing(expectedPhoneName, productName)) {
    return {
      ok: false,
      reason: `not phone-first: "${productName}"`,
      nameScore,
    }
  }

  if (isAccessoryFirstListing(expectedPhoneName, productName, productUrl)) {
    return {
      ok: false,
      reason: `accessory-first candidate "${productName}"`,
      nameScore,
    }
  }

  return { ok: true, nameScore }
}

const validateProductPage = async (
  url: string,
  store: StoreName,
  phoneName: string
): Promise<PageValidationResult> => {
  try {
    const response = await httpClient.get<string>(url, {
      headers: {
        'User-Agent': randomUA(),
        Accept: 'text/html,application/xhtml+xml',
        'Accept-Language': 'en-NG,en;q=0.9',
        Referer: store === 'jumia' ? 'https://www.jumia.com.ng/' : 'https://slot.ng/',
      },
      responseType: 'text',
    })

    const finalUrl: string = response.request?.res?.responseUrl ?? url
    const html = typeof response.data === 'string' ? response.data : ''
    const pageNames = extractPageNames(html)

    if (isLikelyListingUrl(finalUrl, store)) {
      return { ok: false, finalUrl, pageNames, reason: 'redirected to listing' }
    }

    if (store === 'jumia') {
      const pageName = pageNames[0] ?? ''

      if (isGenericJumiaListingTitle(pageName)) {
        return { ok: false, finalUrl, pageNames, reason: 'generic jumia listing page' }
      }

      if (pageNames.length === 0) {
        return { ok: false, finalUrl, pageNames, reason: 'missing page title/name' }
      }
    }

    const scoredNames = pageNames
      .map((name) => ({
        name,
        score: scoreNameMatch(phoneName, name),
        exactPhrase: includesPhrase(normalizeText(name), normalizeText(phoneName)),
        canonicalKey: buildCanonicalModelKey(name),
      }))
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score
        if (a.exactPhrase !== b.exactPhrase) return a.exactPhrase ? -1 : 1
        return a.name.length - b.name.length
      })

    const bestPage = scoredNames[0]

    if (!bestPage) {
      return { ok: false, finalUrl, pageNames, reason: 'missing page identity signals' }
    }

    const normalizedBest = normalizeText(bestPage.name)
    const slotSlugText =
      store === 'slot'
        ? finalUrl
            .replace(/^https?:\/\/[^/]+\//i, '')
            .replace(/[-_/]+/g, ' ')
            .trim()
        : ''
    const slotSlugScore = slotSlugText ? scoreNameMatch(phoneName, slotSlugText) : -100

    if (store === 'slot' && normalizedBest.startsWith(SLOT_GENERIC_PAGE_PREFIX)) {
      if (slotSlugScore < 70) {
        return {
          ok: false,
          finalUrl,
          pageNames,
          reason: `slot page remained generic and slug was weak: "${slotSlugText}"`,
        }
      }

      return {
        ok: true,
        finalUrl,
        pageNames: [slotSlugText, ...pageNames],
        pageScore: slotSlugScore,
      }
    }

    if (isAccessoryFirstListing(phoneName, bestPage.name, finalUrl, bestPage.name)) {
      return {
        ok: false,
        finalUrl,
        pageNames,
        reason: `accessory-first page title "${bestPage.name}"`,
      }
    }

    if (
      store === 'slot' &&
      slotSlugScore >= MIN_PAGE_NAME_SCORE &&
      slotSlugScore > (bestPage.score ?? -100)
    ) {
      return {
        ok: true,
        finalUrl,
        pageNames: [slotSlugText, ...pageNames],
        pageScore: slotSlugScore,
      }
    }

    if ((bestPage.score ?? 0) < MIN_PAGE_NAME_SCORE) {
      return {
        ok: false,
        finalUrl,
        pageNames,
        reason: `expected "${phoneName}" but page score was too weak for "${bestPage.name}" (${bestPage.score})`,
      }
    }

    return {
      ok: true,
      finalUrl,
      pageNames,
      pageScore: bestPage.score,
    }
  } catch (err) {
    const status = (err as any)?.response?.status
    return {
      ok: false,
      finalUrl: url,
      pageNames: [],
      reason: status ? `HTTP ${status}` : (err as Error).message,
    }
  }
}

const scoreCandidate = (
  expectedPhoneName: string,
  candidate: Candidate,
  pageValidation?: PageValidationResult
): number => {
  let score = 0

  score += candidate.cardScore
  score += isPhoneFirstListing(expectedPhoneName, candidate.productName) ? 15 : -25
  score += isAccessoryFirstListing(expectedPhoneName, candidate.productName, candidate.url)
    ? -80
    : 10

  if (includesPhrase(normalizeText(candidate.productName), normalizeText(expectedPhoneName))) {
    score += 15
  }

  if (pageValidation?.ok) {
    score += pageValidation.pageScore ?? 0
    score += 20
  }

  if (candidate.in_stock) {
    score += 5
  }

  return score
}

const chooseBestValidatedCandidate = (
  expectedPhoneName: string,
  candidates: ValidatedCandidate[]
): ValidatedCandidate | null => {
  if (candidates.length === 0) return null

  const ranked = [...candidates].sort((a, b) => {
    if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore
    if (a.price_ngn !== b.price_ngn) return a.price_ngn - b.price_ngn
    return a.productName.localeCompare(b.productName)
  })

  const best = ranked[0]
  const second = ranked[1]

  if (best.totalScore < MIN_ACCEPTABLE_TOTAL_SCORE) {
    console.warn(
      `[scrapingService] reject best candidate for "${expectedPhoneName}" — weak score ${best.totalScore}`
    )
    return null
  }

  if (!second) {
    return best
  }

  const gap = best.totalScore - second.totalScore
  const bestKey = buildCanonicalModelKey(best.productName)
  const secondKey = buildCanonicalModelKey(second.productName)
  const searchKey = buildCanonicalModelKey(expectedPhoneName)

  const sameModel =
    bestKey.length > 0 &&
    secondKey.length > 0 &&
    bestKey === secondKey

  const bothMatchSearchModel =
    bestKey.length > 0 &&
    secondKey.length > 0 &&
    bestKey === searchKey &&
    secondKey === searchKey

  const isVariantConflict =
    bestKey.includes('max') !== secondKey.includes('max') ||
    bestKey.includes('plus') !== secondKey.includes('plus') ||
    bestKey.includes('ultra') !== secondKey.includes('ultra')

  const isSameFamily =
    !isVariantConflict &&
    (
      bestKey.startsWith(searchKey) ||
      secondKey.startsWith(searchKey) ||
      searchKey.startsWith(bestKey) ||
      searchKey.startsWith(secondKey)
    )

  if (
    !sameModel &&
    !bothMatchSearchModel &&
    !isSameFamily &&
    gap < MIN_SCORE_GAP
  ) {
    console.warn(
      `[scrapingService] reject "${expectedPhoneName}" — ambiguous mismatch (${bestKey} vs ${secondKey})`
    )
    return null
  }

  return best
}

const finalizeCandidates = async (
  expectedPhoneName: string,
  store: StoreName,
  candidates: Candidate[],
  htmlFetcher?: StoreHtmlFetcher
): Promise<ValidatedCandidate | null> => {
  const shortlisted = [...candidates]
    .sort((a, b) => b.cardScore - a.cardScore)
    .slice(0, PAGE_FETCH_LIMIT)

  const validated: ValidatedCandidate[] = []

  for (const candidate of shortlisted) {
    const pageValidation = htmlFetcher
      ? await validateProductPageWithHtmlFetcher(candidate.url, store, expectedPhoneName, htmlFetcher)
      : await validateProductPage(candidate.url, store, expectedPhoneName)

    if (!pageValidation.ok) {
      console.warn(
        `[scrapingService] ${store}: reject "${candidate.productName}" — ${pageValidation.reason}`
      )
      continue
    }

    const totalScore = scoreCandidate(expectedPhoneName, candidate, pageValidation)

    validated.push({
      ...candidate,
      pageScore: pageValidation.pageScore ?? 0,
      totalScore,
      pageNames: pageValidation.pageNames,
      url: pageValidation.finalUrl,
    })

    await sleep(150)
  }

  return chooseBestValidatedCandidate(expectedPhoneName, validated)
}

// ── No-op Slot session exports (kept for priceSync.ts compatibility) ───────

export const initSlotSession = async (): Promise<void> => {}
export const closeSlotSession = async (): Promise<void> => {}

// ── Jumia ──────────────────────────────────────────────────────────────────

const parseJumiaSearchHtml = async (
  phone_name: string,
  html: string,
  htmlFetcher?: StoreHtmlFetcher
): Promise<ScrapedPrice | null> => {
  const priceFloor = getPriceFloor(phone_name)
  const $ = cheerio.load(html)
  const cards = $('article.prd')

  console.log(
    `[scrapingService] Jumia: ${cards.length} cards for "${phone_name}" (floor â‚¦${priceFloor.toLocaleString()})`
  )

  const candidates: Candidate[] = []

  cards.each((_, el) => {
    const card = $(el)

    const productName =
      card.find('h3.name').text().trim() ||
      card.find('.name').text().trim() ||
      card.find('img').first().attr('alt')?.trim() ||
      ''

    const rawPrice = card.find('.prc').first().text().trim()
    const price_ngn = parseNairaPrice(rawPrice)

    if (!rawPrice || !price_ngn) return

    if (price_ngn < priceFloor) {
      console.log(
        `[scrapingService] Jumia: skip "${productName}" â‚¦${price_ngn.toLocaleString()} < floor`
      )
      return
    }

    const relativeUrl = card.find('a.core').attr('href') ?? null
    const productUrl = toAbsoluteJumiaUrl(relativeUrl)
    if (!productUrl) return

    const cardValidation = validateCandidateBeforePageFetch(
      'jumia',
      phone_name,
      productName,
      productUrl
    )

    if (!cardValidation.ok) {
      console.log(`[scrapingService] Jumia: skip "${productName}" â€” ${cardValidation.reason}`)
      return
    }

    candidates.push({
      store: 'jumia',
      productName,
      price_ngn,
      url: productUrl,
      in_stock: card.find('.out').length === 0,
      cardScore: cardValidation.nameScore ?? scoreNameMatch(phone_name, productName),
    })
  })

  const best = await finalizeCandidates(phone_name, 'jumia', candidates, htmlFetcher)

  if (!best) {
    console.warn(`[scrapingService] Jumia: no valid match for "${phone_name}"`)
    return null
  }

  console.log(
    `[scrapingService] Jumia: âœ… "${best.productName}" â†’ â‚¦${best.price_ngn.toLocaleString()} (score ${best.totalScore})`
  )

  const parsedVariant = extractVariantNumbers(best.productName)

  return {
    price_ngn: best.price_ngn,
    url: best.url,
    in_stock: best.in_stock,
    product_name: best.productName,
    variant_label: formatVariantLabel(parsedVariant.storage_gb, parsedVariant.ram_gb),
    variant_ram_gb: parsedVariant.ram_gb,
    variant_storage_gb: parsedVariant.storage_gb,
  }
}

const fetchFromJumia = async (phone_name: string): Promise<ScrapedPrice | null> => {
  const searchTerm = encodeURIComponent(phone_name)
  const priceFloor = getPriceFloor(phone_name)
  const searchUrl = `https://www.jumia.com.ng/catalog/?q=${searchTerm}&c=1229`

  try {
    const response = await httpClient.get<string>(searchUrl, {
      headers: {
        'User-Agent': randomUA(),
        Accept: 'text/html,application/xhtml+xml',
        'Accept-Language': 'en-NG,en;q=0.9',
        Referer: 'https://www.google.com/',
      },
      responseType: 'text',
    })

    const $ = cheerio.load(response.data)
    const cards = $('article.prd')

    console.log(
      `[scrapingService] Jumia: ${cards.length} cards for "${phone_name}" (floor ₦${priceFloor.toLocaleString()})`
    )

    const candidates: Candidate[] = []

    cards.each((_, el) => {
      const card = $(el)

      const productName =
        card.find('h3.name').text().trim() ||
        card.find('.name').text().trim() ||
        card.find('img').first().attr('alt')?.trim() ||
        ''

      const rawPrice = card.find('.prc').first().text().trim()
      const price_ngn = parseNairaPrice(rawPrice)

      if (!rawPrice || !price_ngn) return

      if (price_ngn < priceFloor) {
        console.log(
          `[scrapingService] Jumia: skip "${productName}" ₦${price_ngn.toLocaleString()} < floor`
        )
        return
      }

      const relativeUrl = card.find('a.core').attr('href') ?? null
      const productUrl = toAbsoluteJumiaUrl(relativeUrl)
      if (!productUrl) return

      const cardValidation = validateCandidateBeforePageFetch(
        'jumia',
        phone_name,
        productName,
        productUrl
      )

      if (!cardValidation.ok) {
        console.log(`[scrapingService] Jumia: skip "${productName}" — ${cardValidation.reason}`)
        return
      }

      candidates.push({
        store: 'jumia',
        productName,
        price_ngn,
        url: productUrl,
        in_stock: card.find('.out').length === 0,
        cardScore: cardValidation.nameScore ?? scoreNameMatch(phone_name, productName),
      })
    })

    const best = await finalizeCandidates(phone_name, 'jumia', candidates)

    if (!best) {
      console.warn(`[scrapingService] Jumia: no valid match for "${phone_name}"`)
      return null
    }

    console.log(
      `[scrapingService] Jumia: ✅ "${best.productName}" → ₦${best.price_ngn.toLocaleString()} (score ${best.totalScore})`
    )

    const parsedVariant = extractVariantNumbers(best.productName)

    return {
      price_ngn: best.price_ngn,
      url: best.url,
      in_stock: best.in_stock,
      product_name: best.productName,
      variant_label: formatVariantLabel(parsedVariant.storage_gb, parsedVariant.ram_gb),
      variant_ram_gb: parsedVariant.ram_gb,
      variant_storage_gb: parsedVariant.storage_gb,
    }
  } catch (err) {
    const message = (err as Error).message
    const status = getHttpStatus(err)
    console.warn(`[scrapingService] Jumia failed for "${phone_name}":`, message)
    if (isStoreAccessFailure(err)) {
      throw new StoreFetchError(
        'jumia',
        status ? `HTTP ${status}: ${message}` : message
      )
    }
    return null
  }
}

const validateProductPageWithHtmlFetcher = async (
  url: string,
  store: StoreName,
  phoneName: string,
  htmlFetcher: StoreHtmlFetcher
): Promise<PageValidationResult> => {
  try {
    const fetched = await htmlFetcher(url)
    const finalUrl = fetched.finalUrl ?? url
    const pageNames = extractPageNames(fetched.html)

    if (isLikelyListingUrl(finalUrl, store)) {
      return { ok: false, finalUrl, pageNames, reason: 'redirected to listing' }
    }

    if (store === 'jumia') {
      const pageName = pageNames[0] ?? ''

      if (isGenericJumiaListingTitle(pageName)) {
        return { ok: false, finalUrl, pageNames, reason: 'generic jumia listing page' }
      }

      if (pageNames.length === 0) {
        return { ok: false, finalUrl, pageNames, reason: 'missing page title/name' }
      }
    }

    const scoredNames = pageNames
      .map((name) => ({
        name,
        score: scoreNameMatch(phoneName, name),
        exactPhrase: includesPhrase(normalizeText(name), normalizeText(phoneName)),
        canonicalKey: buildCanonicalModelKey(name),
      }))
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score
        if (a.exactPhrase !== b.exactPhrase) return a.exactPhrase ? -1 : 1
        return a.name.length - b.name.length
      })

    const bestPage = scoredNames[0]

    if (!bestPage) {
      return { ok: false, finalUrl, pageNames, reason: 'missing page identity signals' }
    }

    const normalizedBest = normalizeText(bestPage.name)
    const slotSlugText =
      store === 'slot'
        ? finalUrl
            .replace(/^https?:\/\/[^/]+\//i, '')
            .replace(/[-_/]+/g, ' ')
            .trim()
        : ''
    const slotSlugScore = slotSlugText ? scoreNameMatch(phoneName, slotSlugText) : -100

    if (store === 'slot' && normalizedBest.startsWith(SLOT_GENERIC_PAGE_PREFIX)) {
      if (slotSlugScore < 70) {
        return {
          ok: false,
          finalUrl,
          pageNames,
          reason: `slot page remained generic and slug was weak: "${slotSlugText}"`,
        }
      }

      return {
        ok: true,
        finalUrl,
        pageNames: [slotSlugText, ...pageNames],
        pageScore: slotSlugScore,
      }
    }

    if (isAccessoryFirstListing(phoneName, bestPage.name, finalUrl, bestPage.name)) {
      return {
        ok: false,
        finalUrl,
        pageNames,
        reason: `accessory-first page title "${bestPage.name}"`,
      }
    }

    if (
      store === 'slot' &&
      slotSlugScore >= MIN_PAGE_NAME_SCORE &&
      slotSlugScore > (bestPage.score ?? -100)
    ) {
      return {
        ok: true,
        finalUrl,
        pageNames: [slotSlugText, ...pageNames],
        pageScore: slotSlugScore,
      }
    }

    if ((bestPage.score ?? 0) < MIN_PAGE_NAME_SCORE) {
      return {
        ok: false,
        finalUrl,
        pageNames,
        reason: `expected "${phoneName}" but page score was too weak for "${bestPage.name}" (${bestPage.score})`,
      }
    }

    return {
      ok: true,
      finalUrl,
      pageNames,
      pageScore: bestPage.score,
    }
  } catch (err) {
    return {
      ok: false,
      finalUrl: url,
      pageNames: [],
      reason: (err as Error).message,
    }
  }
}

// ── Slot ───────────────────────────────────────────────────────────────────

const SLOT_API_SEARCH_PATH = '/api/v1/product-search'
const SLOT_SEARCH_PARAM = 'q'

const fetchFromSlot = async (phone_name: string): Promise<ScrapedPrice | null> => {
  const token = process.env.SLOT_X_VISIBILITY

  if (!token) {
    console.warn(
      `[scrapingService] Slot: SLOT_X_VISIBILITY not set — skipping "${phone_name}"`
    )
    return null
  }

  const priceFloor = getPriceFloor(phone_name)
  const apiUrl = `https://api-prod.slot.ng${SLOT_API_SEARCH_PATH}?${SLOT_SEARCH_PARAM}=${encodeURIComponent(phone_name)}&page=1&per_page=20`

  try {
    const response = await httpClient.get(apiUrl, {
      headers: {
        'User-Agent': randomUA(),
        Accept: 'application/json',
        'Accept-Language': 'en-NG,en;q=0.9',
        'x-visibility': token,
        Origin: 'https://slot.ng',
        Referer: 'https://slot.ng/',
      },
    })

    const raw = response.data
    const products: Array<{
      name?: string
      slug?: string
      price?: number | string
      status?: string
    }> = Array.isArray(raw)
      ? raw
      : Array.isArray(raw?.data)
      ? raw.data
      : []

    console.log(`[scrapingService] Slot: ${products.length} results for "${phone_name}"`)

    const candidates: Candidate[] = []

    for (const product of products) {
      const productName = (product.name ?? '').trim()
      const price_ngn =
        typeof product.price === 'number'
          ? Math.round(product.price)
          : parseNairaPrice(product.price ?? '')

      if (!price_ngn) continue

      if (price_ngn < priceFloor) {
        console.log(
          `[scrapingService] Slot: skip "${productName}" ₦${price_ngn.toLocaleString()} < floor`
        )
        continue
      }

      const slug = (product.slug ?? '').trim()
      if (!slug) continue

      const productUrl = `https://slot.ng/${slug}`
      const in_stock = (product.status ?? '').toLowerCase() === 'in stock'

      const cardValidation = validateCandidateBeforePageFetch(
        'slot',
        phone_name,
        productName,
        productUrl
      )

      if (!cardValidation.ok) {
        console.log(`[scrapingService] Slot: skip "${productName}" — ${cardValidation.reason}`)
        continue
      }

      candidates.push({
        store: 'slot',
        productName,
        price_ngn,
        url: productUrl,
        in_stock,
        cardScore: cardValidation.nameScore ?? scoreNameMatch(phone_name, productName),
      })
    }

    const best = await finalizeCandidates(phone_name, 'slot', candidates)

    if (!best) {
      console.warn(`[scrapingService] Slot: no valid match for "${phone_name}"`)
      return null
    }

    console.log(
      `[scrapingService] Slot: ✅ "${best.productName}" → ₦${best.price_ngn.toLocaleString()} (score ${best.totalScore})`
    )

    const parsedVariant = extractVariantNumbers(best.productName)

    return {
      price_ngn: best.price_ngn,
      url: best.url,
      in_stock: best.in_stock,
      product_name: best.productName,
      variant_label: formatVariantLabel(parsedVariant.storage_gb, parsedVariant.ram_gb),
      variant_ram_gb: parsedVariant.ram_gb,
      variant_storage_gb: parsedVariant.storage_gb,
    }
  } catch (err) {
    const message = (err as Error).message
    const status = getHttpStatus(err)
    const body = (err as any)?.response?.data

    if (status === 404) {
      console.warn(
        `[scrapingService] Slot 404 for "${phone_name}" — check SLOT_API_SEARCH_PATH / SLOT_SEARCH_PARAM`
      )
      console.warn(`[scrapingService] Slot 404 body:`, JSON.stringify(body))
    } else {
      console.warn(`[scrapingService] Slot failed for "${phone_name}": HTTP ${status ?? message}`)
      if (isStoreAccessFailure(err)) {
        throw new StoreFetchError(
          'slot',
          status ? `HTTP ${status}: ${message}` : message
        )
      }
    }

    return null
  }
}

// ── Public API ─────────────────────────────────────────────────────────────

export const scrapingService = {
  fetchPrice: async (
    phone_id: number,
    store: 'jumia' | 'slot'
  ): Promise<ScrapedPrice | null> => {
    const phoneContext = await getPhoneContext(phone_id)

    if (!phoneContext) {
      console.warn(`[scrapingService] No phone found with id ${phone_id}`)
      return null
    }

    const { phoneName, variants, priceSearchTerms } = phoneContext

    console.log(`[scrapingService] Fetching "${phoneName}" on ${store}`)

    for (let index = 0; index < priceSearchTerms.length; index += 1) {
      const searchTerm = priceSearchTerms[index]

      if (index > 0) {
        console.log(
          `[scrapingService] ${store}: retrying "${phoneName}" with alias "${searchTerm}"`
        )
      }

      const rawResult = await (store === 'jumia'
        ? fetchFromJumia(searchTerm)
        : fetchFromSlot(searchTerm))

      if (!rawResult) {
        continue
      }

      const resolvedVariant = resolveVariantForListing(
        variants,
        [rawResult.product_name, rawResult.variant_label, searchTerm, phoneName]
          .filter(Boolean)
          .join(' ')
      )

      return {
        ...rawResult,
        variant_id: resolvedVariant?.id ?? null,
        variant_label:
          resolvedVariant?.label ??
          rawResult.variant_label ??
          formatVariantLabel(rawResult.variant_storage_gb ?? null, rawResult.variant_ram_gb ?? null),
        variant_ram_gb: resolvedVariant?.ram_gb ?? rawResult.variant_ram_gb ?? null,
        variant_storage_gb: resolvedVariant?.storage_gb ?? rawResult.variant_storage_gb ?? null,
      }
    }

    return null
  },

  fetchJumiaPriceWithHtmlFetcher: async (
    phone_id: number,
    htmlFetcher: StoreHtmlFetcher
  ): Promise<ScrapedPrice | null> => {
    const phoneContext = await getPhoneContext(phone_id)

    if (!phoneContext) {
      console.warn(`[scrapingService] No phone found with id ${phone_id}`)
      return null
    }

    const { phoneName, variants, priceSearchTerms } = phoneContext

    console.log(`[scrapingService] Browser fetching "${phoneName}" on jumia`)

    for (let index = 0; index < priceSearchTerms.length; index += 1) {
      const searchTerm = priceSearchTerms[index]

      if (index > 0) {
        console.log(
          `[scrapingService] jumia-browser: retrying "${phoneName}" with alias "${searchTerm}"`
        )
      }

      const searchUrl = `https://www.jumia.com.ng/catalog/?q=${encodeURIComponent(searchTerm)}&c=1229`
      const fetched = await htmlFetcher(searchUrl)
      const rawResult = await parseJumiaSearchHtml(searchTerm, fetched.html, htmlFetcher)

      if (!rawResult) {
        continue
      }

      const resolvedVariant = resolveVariantForListing(
        variants,
        [rawResult.product_name, rawResult.variant_label, searchTerm, phoneName]
          .filter(Boolean)
          .join(' ')
      )

      return {
        ...rawResult,
        variant_id: resolvedVariant?.id ?? null,
        variant_label:
          resolvedVariant?.label ??
          rawResult.variant_label ??
          formatVariantLabel(rawResult.variant_storage_gb ?? null, rawResult.variant_ram_gb ?? null),
        variant_ram_gb: resolvedVariant?.ram_gb ?? rawResult.variant_ram_gb ?? null,
        variant_storage_gb: resolvedVariant?.storage_gb ?? rawResult.variant_storage_gb ?? null,
      }
    }

    return null
  },

  fetchPriceByName: async (
    phone_name: string,
    store: 'jumia' | 'slot'
  ): Promise<ScrapedPrice | null> => {
    const searchTerms = [phone_name, ...derivePhoneSearchTerms(phone_name)]

    for (let index = 0; index < searchTerms.length; index += 1) {
      const searchTerm = searchTerms[index]

      if (index > 0) {
        console.log(
          `[scrapingService] ${store}: retrying "${phone_name}" with alias "${searchTerm}"`
        )
      }

      const result =
        store === 'jumia'
          ? await fetchFromJumia(searchTerm)
          : await fetchFromSlot(searchTerm)

      if (result) return result

      if (index < searchTerms.length - 1) {
        await sleep(300)
      }
    }

    return null
  },

  scrapePhonePrices: async (
    phone_id: number
  ): Promise<Array<{ store: 'jumia' | 'slot' } & ScrapedPrice>> => {
    const results: Array<{ store: 'jumia' | 'slot' } & ScrapedPrice> = []

    for (const store of ['jumia', 'slot'] as const) {
      try {
        const price = await scrapingService.fetchPrice(phone_id, store)
        if (price) results.push({ store, ...price })
        await sleep(500)
      } catch (err) {
        console.error(`[scrapingService] Error on ${store} for phone ${phone_id}:`, err)
      }
    }

    return results
  },
}

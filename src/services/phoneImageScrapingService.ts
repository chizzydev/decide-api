// decide-api/src/services/phoneImageScrapingService.ts
// Fetches and saves phone images locally.
// Strategy:
//   1. Search Jumia catalog for the phone
//   2. For each matching card, fetch the product detail page and grab og:image
//      (catalog thumbnails are low-res — detail page has the real render)
//   3. Fall back to Slot API if Jumia finds nothing
// Image scraping is intentionally separate from scrapingService.ts
// so the working price scraper remains untouched.

import axios, { AxiosInstance } from 'axios'
import * as cheerio from 'cheerio'
import fs from 'node:fs/promises'
import path from 'node:path'
import pool from '../config/db'
import {
  BRAND_TOKENS,
  isNameMatch,
  isPhoneFirstListing,
  normalizeText,
  scoreNameMatch,
} from '../utils/phoneNameMatching'
import {
  derivePhoneSearchTerms,
  getPhoneSearchTerms,
} from './phoneSearchAliasService'

// ── Types ──────────────────────────────────────────────────────────────────

export interface ScrapedImage {
  source: 'jumia' | 'slot'
  image_url: string
  image_source_url: string | null
  product_name: string
}

export type PhoneImageHealthStatus =
  | 'resolved_local'
  | 'resolved_external'
  | 'missing_local_file'
  | 'fallback'
  | 'missing'

export interface PhoneImageAuditRow {
  id: number
  name: string
  slug: string
  image_url: string | null
  manual_image_url: string | null
  manual_image_note: string | null
  image_status: 'resolved' | 'fallback' | null
  image_source: 'jumia' | 'slot' | 'manual' | 'fallback' | null
  image_source_url: string | null
  health_status: PhoneImageHealthStatus
  local_file_exists: boolean | null
  manual_override: boolean
  current_price_source_stores: Array<'jumia' | 'slot'>
  repopulate_strategy: 'trusted_store_urls' | 'search_discovery_only'
}

export interface PhoneImageAuditSummary {
  total_active: number
  resolved_local: number
  resolved_external: number
  missing_local_file: number
  fallback: number
  missing: number
  manual_overrides: number
}

type PhoneRow = {
  id: number
  name: string
  slug: string
}

type PhoneManualUploadRow = PhoneRow & {
  manual_image_url: string | null
}

type PhoneImageRepairRow = PhoneRow & {
  image_url: string | null
  manual_image_url: string | null
  manual_image_note: string | null
  image_status: 'resolved' | 'fallback' | null
  image_source: 'jumia' | 'slot' | 'manual' | 'fallback' | null
  image_source_url: string | null
}

type PhoneImageRepairResult = {
  status: 'updated' | 'skipped' | 'failed'
  detail: string
  localPath: string | null
}

type CurrentPriceImageSourceRow = {
  store: 'jumia' | 'slot'
  url: string
  in_stock: boolean
  scraped_at: string
}

type CurrentPriceImageSourceSummaryRow = {
  phone_id: number
  store: 'jumia' | 'slot'
}

type JumiaDetailImageResult = {
  imageUrl: string
  pageName: string
}

type ScoredImageCandidate = ScrapedImage & {
  score: number
}

interface DetailPageTrustOptions {
  pageLooksGeneric?: boolean
  productUrl?: string | null
  trustedListingName?: string | null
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
  validateStatus: () => true,
})

// ── Slot config ────────────────────────────────────────────────────────────

const SLOT_API_SEARCH_PATH = '/api/v1/product-search'
const SLOT_SEARCH_PARAM = 'q'

// ── Paths ──────────────────────────────────────────────────────────────────

const PUBLIC_DIR = path.resolve(process.cwd(), '../decide-web/public')
const PHONE_IMAGE_DIR = path.join(PUBLIC_DIR, 'images', 'phones')
const FALLBACK_IMAGE_PATH = '/images/phones/placeholder.png'

// ── Helpers ────────────────────────────────────────────────────────────────

export const sleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms))

const getPhone = async (phone_id: number): Promise<PhoneRow | null> => {
  const result = await pool.query<PhoneRow>(
    'SELECT id, name, slug FROM phones WHERE id = $1',
    [phone_id]
  )
  return result.rows[0] ?? null
}

const getCurrentPriceImageSources = async (
  phone_id: number
): Promise<CurrentPriceImageSourceRow[]> => {
  const result = await pool.query<CurrentPriceImageSourceRow>(
    `SELECT
       current_urls.store,
       current_urls.url,
       current_urls.in_stock,
       current_urls.scraped_at
     FROM (
       SELECT DISTINCT ON (pr.store, pr.url)
         pr.store,
         pr.url,
         pr.in_stock,
         pr.scraped_at
       FROM prices pr
       WHERE pr.phone_id = $1
         AND pr.is_valid = true
         AND pr.url IS NOT NULL
         AND pr.url <> ''
         AND pr.store IN ('jumia', 'slot')
       ORDER BY pr.store, pr.url, pr.scraped_at DESC
     ) AS current_urls
     ORDER BY
       CASE current_urls.store
         WHEN 'jumia' THEN 0
         ELSE 1
       END,
       current_urls.in_stock DESC,
       current_urls.scraped_at DESC
     LIMIT 8`,
    [phone_id]
  )

  return result.rows
}

const getCurrentPriceImageSourceSummary = async (): Promise<
  Map<number, Array<'jumia' | 'slot'>>
> => {
  const result = await pool.query<CurrentPriceImageSourceSummaryRow>(
    `SELECT
       current_store_urls.phone_id,
       current_store_urls.store
     FROM (
       SELECT DISTINCT ON (pr.phone_id, pr.store)
         pr.phone_id,
         pr.store,
         pr.scraped_at
       FROM prices pr
       WHERE pr.is_valid = true
         AND pr.url IS NOT NULL
         AND pr.url <> ''
         AND pr.store IN ('jumia', 'slot')
       ORDER BY pr.phone_id, pr.store, pr.scraped_at DESC
     ) AS current_store_urls
     ORDER BY current_store_urls.phone_id ASC,
       CASE current_store_urls.store
         WHEN 'jumia' THEN 0
         ELSE 1
       END`
  )

  return result.rows.reduce<Map<number, Array<'jumia' | 'slot'>>>((acc, row) => {
    const existing = acc.get(row.phone_id) ?? []
    existing.push(row.store)
    acc.set(row.phone_id, existing)
    return acc
  }, new Map())
}

const getPhoneForManualUpload = async (
  phone_id: number
): Promise<PhoneManualUploadRow | null> => {
  const result = await pool.query<PhoneManualUploadRow>(
    `SELECT id, name, slug, manual_image_url
     FROM phones
     WHERE id = $1`,
    [phone_id]
  )
  return result.rows[0] ?? null
}

const getPhoneForImageRepair = async (
  phone_id: number
): Promise<PhoneImageRepairRow | null> => {
  const result = await pool.query<PhoneImageRepairRow>(
    `SELECT
       id,
       name,
       slug,
       image_url,
       manual_image_url,
       manual_image_note,
       image_status,
       image_source,
       image_source_url
     FROM phones
     WHERE id = $1`,
    [phone_id]
  )
  return result.rows[0] ?? null
}

const ensureDirectories = async () => {
  await fs.mkdir(PHONE_IMAGE_DIR, { recursive: true })
}

const safeText = (value: unknown): string => String(value ?? '').trim()

const toNullIfBlank = (value: unknown): string | null => {
  const normalized = safeText(value)
  return normalized.length > 0 ? normalized : null
}

const buildAutoClearedManualNote = (existingNote: string | null): string => {
  const timestamp = new Intl.DateTimeFormat('en-NG', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date())
  const autoNote = `Auto-cleared missing manual image override on ${timestamp}.`
  const baseNote = safeText(existingNote)

  if (!baseNote) return autoNote
  if (baseNote.includes('Auto-cleared missing manual image override')) {
    return baseNote
  }

  return `${baseNote} ${autoNote}`.trim()
}

const tokenize = (value: string): string[] =>
  normalizeText(value).split(' ').filter(Boolean)

const absolutizeUrl = (value: string | null | undefined, base: string): string | null => {
  if (!value) return null
  if (value.startsWith('http://') || value.startsWith('https://')) return value
  if (value.startsWith('//')) return `https:${value}`
  if (value.startsWith('/')) return `${base}${value}`
  return `${base}/${value}`
}

const getExtensionFromContentType = (contentType: string | undefined): string => {
  const value = String(contentType ?? '').toLowerCase()
  if (value.includes('image/png')) return 'png'
  if (value.includes('image/webp')) return 'webp'
  if (value.includes('image/gif')) return 'gif'
  return 'jpg'
}

const getUrlOrigin = (value: string, fallback: string): string => {
  try {
    return new URL(value).origin
  } catch {
    return fallback
  }
}

const getUrlSlugText = (value: string): string => {
  try {
    const pathname = new URL(value).pathname.replace(/^\/+|\/+$/g, '')
    const segment = pathname.split('/').filter(Boolean).pop() ?? ''
    return decodeURIComponent(segment).replace(/[-_]+/g, ' ').trim()
  } catch {
    return ''
  }
}

const MANUAL_UPLOAD_EXTENSION_BY_MIME: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

const ALLOWED_MANUAL_UPLOAD_EXTENSIONS = new Set(
  Object.values(MANUAL_UPLOAD_EXTENSION_BY_MIME)
)

const resolveManualUploadExtension = (
  mimeType: string,
  originalName?: string | null
): string | null => {
  const normalizedMimeType = safeText(mimeType).toLowerCase()
  if (normalizedMimeType in MANUAL_UPLOAD_EXTENSION_BY_MIME) {
    return MANUAL_UPLOAD_EXTENSION_BY_MIME[normalizedMimeType]
  }

  const candidateExtension = path.extname(safeText(originalName)).replace('.', '').toLowerCase()
  if (ALLOWED_MANUAL_UPLOAD_EXTENSIONS.has(candidateExtension)) {
    return candidateExtension
  }

  return null
}

const downloadImage = async (url: string) => {
  const response = await httpClient.get(url, {
    responseType: 'arraybuffer',
    headers: {
      'User-Agent': randomUA(),
      Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
      Referer: 'https://www.jumia.com.ng/',
    },
  })

  if (response.status !== 200) return null

  const contentType = String(response.headers['content-type'] ?? '')
  if (!contentType.startsWith('image/')) return null

  return {
    buffer: Buffer.from(response.data),
    extension: getExtensionFromContentType(contentType),
  }
}

const saveLocalImage = async (slug: string, imageUrl: string): Promise<string | null> => {
  await ensureDirectories()

  const downloaded = await downloadImage(imageUrl)
  if (!downloaded) return null

  const safeSlug = slug.trim() || `phone-${Date.now()}`
  const fileName = `${safeSlug}.${downloaded.extension}`
  const outputPath = path.join(PHONE_IMAGE_DIR, fileName)

  await fs.writeFile(outputPath, downloaded.buffer)
  return `/images/phones/${fileName}`
}

const isLocalImagePath = (value: string | null | undefined): boolean =>
  typeof value === 'string' && value.startsWith('/images/phones/')

const resolveLocalImagePath = (value: string): string =>
  path.join(PUBLIC_DIR, value.replace(/^\/+/, ''))

const doesLocalImageExist = async (value: string): Promise<boolean> => {
  try {
    await fs.access(resolveLocalImagePath(value))
    return true
  } catch {
    return false
  }
}

const deleteLocalImageIfExists = async (value: string | null | undefined) => {
  if (typeof value !== 'string' || !isLocalImagePath(value)) return

  try {
    await fs.unlink(resolveLocalImagePath(value))
  } catch {
    // Ignore cleanup failures here; the new file still becomes the live override.
  }
}

const updatePhoneImage = async (
  phone_id: number,
  payload: {
    image_url: string
    image_status: 'resolved' | 'fallback'
    image_source: 'jumia' | 'slot' | 'manual' | 'fallback'
    image_source_url: string | null
  }
) => {
  await pool.query(
    `UPDATE phones
     SET image_url        = $1,
         image_status     = $2,
         image_source     = $3,
         image_source_url = $4,
         updated_at       = NOW()
     WHERE id = $5`,
    [
      payload.image_url,
      payload.image_status,
      payload.image_source,
      payload.image_source_url,
      phone_id,
    ]
  )
}

const setFallbackImage = async (phone_id: number) => {
  await updatePhoneImage(phone_id, {
    image_url: FALLBACK_IMAGE_PATH,
    image_status: 'fallback',
    image_source: 'fallback',
    image_source_url: null,
  })
}

// ── Candidate validation ───────────────────────────────────────────────────

const ACCESSORY_TERMS = new Set([
  'case',
  'cover',
  'pouch',
  'protectors',
   'protector',
  'film',
  'glass',
  'tempered',
  'transparent',
  'translucent',
  'silicone',
  'leather',
  'shockproof',
  'bumper',
  'screen',
  'charger',
  'cable',
  'adapter',
  'magsafe',
  'wireless',
  'earphone',
  'earbuds',
  'headphone',
  'power bank',
  'stand',
  'mount',
  'holder',
  'grip',
  'band',
  'strap',
  'dock',
  'hub',
  'stylus',
  'tripod',
  'ring light',
  'watch',
  'tablet',
  'speaker',
  'replacement',
  'housing',
  'lcd',
  'back cover',
   'wristband',
  'wristbands',
])

const OS_VERSION_PREFIXES = new Set([
  'android',
  'ios',
  'miui',
  'hyperos',
  'oneui',
  'emui',
  'funtouch',
  'coloros',
])

const BRAND_ALIASES: Record<string, string> = {
  iphone: 'apple',
  apple: 'apple',
  pixel: 'google',
  google: 'google',
  oneplus: 'oneplus',
  samsung: 'samsung',
  oppo: 'oppo',
  xiaomi: 'xiaomi',
  redmi: 'redmi',
  poco: 'poco',
  tecno: 'tecno',
  infinix: 'infinix',
  itel: 'itel',
  realme: 'realme',
  nokia: 'nokia',
}

const DIRECT_BRAND_TOKENS = new Set<string>(BRAND_TOKENS)

const HARD_FAMILY_TOKENS = new Set([
  'redmi',
  'poco',
  'pad',
  'tab',
  'note',
  'nord',
  'galaxy',
  'pixel',
  'iphone',
])

const PHONE_SERIES_TOKENS = new Set([
  'galaxy',
  'note',
  'iphone',
  'pixel',
  'nord',
  'reno',
  'camon',
  'spark',
  'phantom',
  'pova',
  'hot',
  'zero',
  'smart',
  'redmi',
  'poco',
  'find',
])

const NON_PHONE_LEAD_WORDS = new Set([
  'charger',
  'cable',
  'adapter',
  'case',
  'cover',
  'pouch',
  'protector',
  'glass',
  'film',
  'screen',
  'magsafe',
  'wireless',
  'power',
  'bank',
  'earphone',
  'earbuds',
  'headphone',
  'stylus',
  'stand',
  'mount',
  'holder',
  'grip',
  'band',
  'strap',
  'dock',
  'hub',
  'kit',
  'trio',
  'wall',
  'fast',
  'super',
  'original',
  'turbo',
  'duo',
  'dual',
  'port',
  'usb',
  'type',
  'pd',
  'gan',
  'for',
  'compatible',
])

const STORAGE_TOKENS = new Set([
  '4gb',
  '6gb',
  '8gb',
  '12gb',
  '16gb',
  '32gb',
  '64gb',
  '128gb',
  '256gb',
  '512gb',
  '1tb',
  '5g',
  '4g',
  '3g',
])

const WATT_FOLLOW_TOKENS = new Set([
  'w',
  'watt',
  'watts',
  'super',
  'fast',
  'quick',
  'turbo',
  'usb',
  'type',
  'port',
  'ports',
  'dual',
  'trio',
  'gan',
  'pd',
])

const SOFT_ECOSYSTEM_PREFIXES = new Set(['xiaomi'])

const ACCESSORY_KEYWORDS = [
  'case',
  'cover',
  'pouch',
  'protector',
  'film',
  'wallet case',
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
] as const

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
] as const

const normalizeBrandToken = (token: string): string =>
  BRAND_ALIASES[token] ?? token

// Market-facing family/brand extractor.
// Important:
// - "Xiaomi Redmi 15" should resolve to "redmi"
// - "Xiaomi POCO X7" should resolve to "poco"
// - plain "Xiaomi 15" should resolve to "xiaomi"
const extractBrand = (value: string): string | null => {
  const tokens = tokenize(value)

  if (tokens.includes('redmi')) return 'redmi'
  if (tokens.includes('poco')) return 'poco'

  for (const token of tokens) {
    const brand = normalizeBrandToken(token)
    if (brand !== token || DIRECT_BRAND_TOKENS.has(token)) {
      return brand
    }
  }

  return null
}

const includesPhrase = (haystack: string, needle: string): boolean =>
  haystack.includes(normalizeText(needle))

const hasNormalizedKeyword = (normalizedValue: string, keyword: string): boolean => {
  const normalizedKeyword = normalizeText(keyword)

  if (normalizedKeyword.includes(' ')) {
    return normalizedValue.includes(normalizedKeyword)
  }

  return tokenize(normalizedValue).includes(normalizedKeyword)
}

const hasAccessoryKeyword = (value: string): boolean => {
  const normalized = normalizeText(value)
  return ACCESSORY_KEYWORDS.some((keyword) =>
    hasNormalizedKeyword(normalized, keyword)
  )
}

const countAccessorySignals = (...values: Array<string | null | undefined>): number => {
  const matchedKeywords = new Set<string>()

  for (const value of values) {
    const normalized = normalizeText(value ?? '')
    if (!normalized) continue

    for (const keyword of ACCESSORY_KEYWORDS) {
      if (hasNormalizedKeyword(normalized, keyword)) {
        matchedKeywords.add(keyword)
      }
    }
  }

  return matchedKeywords.size
}

const countPhoneSignals = (...values: Array<string | null | undefined>): number => {
  const matchedKeywords = new Set<string>()

  for (const value of values) {
    const normalized = normalizeText(value ?? '')
    if (!normalized) continue

    for (const keyword of PHONE_SIGNAL_KEYWORDS) {
      if (hasNormalizedKeyword(normalized, keyword)) {
        matchedKeywords.add(keyword)
      }
    }
  }

  return matchedKeywords.size
}

const DETAIL_CONFIDENCE_SCORE_FLOOR = 180
const GENERIC_DETAIL_PAGE_PREFIXES = [
  'slot best online shop',
  'buy phones online',
  'buy smartphones online',
  'shop phones online',
]

const hasStrongPhoneSpecSignals = (value: string): boolean => {
  const normalized = normalizeText(value)
  const tokens = tokenize(normalized)

  let score = 0

  if (tokens.some((token) => /^\d+(gb|tb)$/i.test(token))) score += 2
  if (tokens.some((token) => /^\d+mah$/i.test(token))) score += 2
  if (tokens.includes('ram')) score += 2
  if (tokens.includes('rom')) score += 2
  if (tokens.includes('storage')) score += 2
  if (tokens.includes('android')) score += 1
  if (tokens.includes('5g') || tokens.includes('4g')) score += 1
  if (
    tokens.includes('amoled') ||
    tokens.includes('oled') ||
    tokens.includes('lcd') ||
    tokens.includes('display')
  ) {
    score += 1
  }

  return score >= 2
}

export const isHighConfidenceImageCandidate = (
  searchName: string,
  productName: string
): boolean => {
  const candidate = safeText(productName)
  if (!candidate) return false

  if (isValidPhoneCandidate(searchName, candidate)) {
    return true
  }

  const searchBrand = extractBrand(searchName)
  const resultBrand = extractBrand(candidate)

  if (!searchBrand || !resultBrand || searchBrand !== resultBrand) {
    return false
  }

  if (hasSeriesMismatch(searchName, candidate)) return false
  if (!isStorePhoneFirstListing(searchName, candidate)) return false
  if (!isPhoneFirstListing(searchName, candidate)) return false
  if (isAccessoryFirstListing(searchName, candidate)) return false

  return (
    hasStrongPhoneSpecSignals(candidate) &&
    scoreNameMatch(searchName, candidate) >= DETAIL_CONFIDENCE_SCORE_FLOOR
  )
}

export const resolveTrustedImageDetailName = (
  expectedPhoneName: string,
  observedPageName: string,
  options: DetailPageTrustOptions = {}
): string | null => {
  const pageName = safeText(observedPageName)
  const trustedListingName = safeText(options.trustedListingName)
  const slugText = safeText(options.productUrl ? getUrlSlugText(options.productUrl) : '')
  const normalizedPageName = normalizeText(pageName)
  const pageLooksGeneric =
    options.pageLooksGeneric === true ||
    GENERIC_DETAIL_PAGE_PREFIXES.some((prefix) =>
      normalizedPageName.startsWith(prefix)
    )

  const pageLooksAccessory =
    pageName.length > 0 &&
    isAccessoryFirstListing(expectedPhoneName, pageName, options.productUrl, pageName)

  if (!pageLooksGeneric && pageName && !pageLooksAccessory) {
    if (isHighConfidenceImageCandidate(expectedPhoneName, pageName)) {
      return pageName
    }
  }

  if (
    trustedListingName &&
    !pageLooksAccessory &&
    isHighConfidenceImageCandidate(expectedPhoneName, trustedListingName)
  ) {
    if (!pageLooksGeneric && pageName) {
      const expectedBrand = extractBrand(expectedPhoneName)
      const pageBrand = extractBrand(pageName)

      if (!expectedBrand || !pageBrand || expectedBrand === pageBrand) {
        return pageName
      }
    }

    return trustedListingName
  }

  if (slugText && isHighConfidenceImageCandidate(expectedPhoneName, slugText)) {
    if (!pageLooksGeneric && pageName && !pageLooksAccessory) {
      return pageName
    }

    return slugText
  }

  return null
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

  if (accessorySignals > 0 && phoneSignals === 0 && !hasAllowedBundleSignal) {
    return true
  }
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

const getPureNumberTokens = (value: string): string[] =>
  tokenize(value).filter((token) => /^\d+$/.test(token))

const hasNumberInModelContext = (num: string, resultTokens: string[]): boolean => {
  for (let i = 0; i < resultTokens.length; i++) {
    if (resultTokens[i] !== num) continue

    const prev = i > 0 ? resultTokens[i - 1] : ''
    if (OS_VERSION_PREFIXES.has(prev)) {
      continue
    }

    return true
  }

  return false
}

const hasSeriesMismatch = (searchName: string, resultName: string): boolean => {
  const searchTokens = new Set(tokenize(searchName))
  const resultTokens = new Set(tokenize(resultName))

  for (const token of HARD_FAMILY_TOKENS) {
    const inSearch = searchTokens.has(token)
    const inResult = resultTokens.has(token)

    if (inSearch !== inResult) {
      return true
    }
  }

  return false
}

// Store-aware phone-first check.
// Allows:
// - Redmi 15 -> Xiaomi Redmi 15
// - POCO X7 -> Xiaomi POCO X7
// Still rejects accessories/non-phone-led titles.
const isStorePhoneFirstListing = (searchName: string, productName: string): boolean => {
  const searchTokens = tokenize(searchName)
  const productTokens = tokenize(productName)

  if (productTokens.length === 0) return false

  const searchBrand = extractBrand(searchName)
  if (!searchBrand) return true

  let startIndex = 0

  if (productTokens[0] === searchBrand) {
    startIndex = 1
  } else if (
    SOFT_ECOSYSTEM_PREFIXES.has(productTokens[0]) &&
    productTokens[1] === searchBrand &&
    (searchBrand === 'redmi' || searchBrand === 'poco')
  ) {
    startIndex = 2
  } else {
    return false
  }

  const afterBrand = productTokens.slice(startIndex)

  for (let i = 0; i < Math.min(afterBrand.length, 5); i++) {
    const token = afterBrand[i]
    const nextToken = afterBrand[i + 1] ?? ''

    if (PHONE_SERIES_TOKENS.has(token)) return true
    if (STORAGE_TOKENS.has(token)) continue

    if (/^\d+$/.test(token)) {
      if (WATT_FOLLOW_TOKENS.has(nextToken)) return false
      return true
    }

    if (/^\d+w$/.test(token)) return false

    if (/^[a-z]\d+[a-z]?$/i.test(token) || /^\d+[a-z]$/i.test(token)) return true
    if (NON_PHONE_LEAD_WORDS.has(token)) return false
  }

  return true
}

const isValidPhoneCandidate = (searchName: string, productName: string): boolean => {
  if (!productName.trim()) return false

  const searchBrand = extractBrand(searchName)
  const resultBrand = extractBrand(productName)

  if (!searchBrand || !resultBrand || searchBrand !== resultBrand) {
    return false
  }

  const resultTokens = tokenize(productName)
  for (const num of getPureNumberTokens(searchName)) {
    if (!hasNumberInModelContext(num, resultTokens)) {
      return false
    }
  }

  if (hasSeriesMismatch(searchName, productName)) {
    console.log(
      `[phoneImageScrapingService] ❌ Series mismatch: "${productName}"`
    )
    return false
  }

  if (!isStorePhoneFirstListing(searchName, productName)) return false
  if (!isPhoneFirstListing(searchName, productName)) return false
  if (isAccessoryFirstListing(searchName, productName)) return false
  if (!isNameMatch(searchName, productName)) return false

  return true
}

const scoreCandidate = (searchName: string, productName: string): number => {
  if (!isHighConfidenceImageCandidate(searchName, productName)) {
    return -1
  }

  return scoreNameMatch(searchName, productName)
}

// ── Jumia detail page ──────────────────────────────────────────────────────

// Fetches the Jumia product detail page and extracts the best image URL.
// og:image is always the full-size product render — much better than catalog thumbnails.

const fetchJumiaDetailPageImage = async (
  productUrl: string,
  expectedPhoneName: string,
  trustedListingName?: string | null
): Promise<JumiaDetailImageResult | null> => {
  try {
    const response = await httpClient.get(productUrl, {
      headers: {
        'User-Agent': randomUA(),
        Accept: 'text/html,application/xhtml+xml',
        'Accept-Language': 'en-NG,en;q=0.9',
        Referer: 'https://www.jumia.com.ng/',
      },
    })

    if (response.status !== 200) return null

    const $ = cheerio.load(response.data)

    const pageName =
      $('h1.-fs20.-pts.-pbxs').first().text().trim() ||
      $('h1').first().text().trim() ||
      $('meta[property="og:title"]').attr('content')?.trim() ||
      $('title').text().trim() ||
      ''

    const trustedPageName = resolveTrustedImageDetailName(expectedPhoneName, pageName, {
      productUrl,
      trustedListingName,
    })

    if (!trustedPageName) {
      console.log(
        `[phoneImageScrapingService] Jumia detail reject: "${pageName}"`
      )
      return null
    }

    const ogImage = $('meta[property="og:image"]').attr('content')?.trim()
    if (ogImage && ogImage.startsWith('http')) {
      return { imageUrl: ogImage, pageName: trustedPageName }
    }

    const fallbackImage =
      $('img.img.-fw.-fh').first().attr('src')?.trim() ||
      $('img[data-src]').first().attr('data-src')?.trim()

    if (!fallbackImage) return null

    return { imageUrl: fallbackImage, pageName: trustedPageName }
  } catch {
    return null
  }
}

// ── Jumia ──────────────────────────────────────────────────────────────────

const fetchSlotDetailPageImage = async (
  productUrl: string,
  expectedPhoneName: string,
  trustedListingName?: string | null
): Promise<JumiaDetailImageResult | null> => {
  try {
    const response = await httpClient.get(productUrl, {
      headers: {
        'User-Agent': randomUA(),
        Accept: 'text/html,application/xhtml+xml',
        'Accept-Language': 'en-NG,en;q=0.9',
        Referer: 'https://slot.ng/',
      },
    })

    if (response.status !== 200) return null

    const $ = cheerio.load(response.data)
    const pageName =
      $('h1').first().text().trim() ||
      $('meta[property="og:title"]').attr('content')?.trim() ||
      $('meta[name="twitter:title"]').attr('content')?.trim() ||
      $('title').text().trim() ||
      ''

    const slugText = getUrlSlugText(productUrl)
    const normalizedPageName = normalizeText(pageName)
    const pageLooksGeneric = normalizedPageName.startsWith('slot best online shop')

    const trustedPage = resolveTrustedImageDetailName(expectedPhoneName, pageName, {
      pageLooksGeneric,
      productUrl,
      trustedListingName,
    })

    if (!trustedPage) {
      console.log(
        `[phoneImageScrapingService] Slot detail reject: "${pageName || slugText || productUrl}"`
      )
      return null
    }

    const baseUrl = getUrlOrigin(productUrl, 'https://slot.ng')
    const imageUrl =
      absolutizeUrl($('meta[property="og:image"]').attr('content')?.trim(), baseUrl) ||
      absolutizeUrl($('meta[property="og:image:secure_url"]').attr('content')?.trim(), baseUrl) ||
      absolutizeUrl($('meta[name="twitter:image"]').attr('content')?.trim(), baseUrl) ||
      absolutizeUrl($('link[rel="image_src"]').attr('href')?.trim(), baseUrl) ||
      absolutizeUrl($('img.wp-post-image').first().attr('src')?.trim(), baseUrl) ||
      absolutizeUrl($('img[data-src]').first().attr('data-src')?.trim(), baseUrl) ||
      absolutizeUrl($('img').first().attr('src')?.trim(), baseUrl)

    if (!imageUrl || imageUrl.startsWith('data:image')) return null

    return {
      imageUrl,
      pageName: !pageLooksGeneric && pageName ? pageName : slugText,
    }
  } catch {
    return null
  }
}

const fetchImageFromJumia = async (phone_name: string): Promise<ScrapedImage | null> => {
  const searchTerm = encodeURIComponent(phone_name)
  const searchUrl = `https://www.jumia.com.ng/catalog/?q=${searchTerm}&c=1229`

  try {
    const response = await httpClient.get(searchUrl, {
      headers: {
        'User-Agent': randomUA(),
        Accept: 'text/html,application/xhtml+xml',
        'Accept-Language': 'en-NG,en;q=0.9',
        Referer: 'https://www.google.com/',
      },
    })

    if (response.status !== 200) return null

    const $ = cheerio.load(response.data)
    const cards = $('article.prd').toArray()

    console.log(`[phoneImageScrapingService] Jumia: ${cards.length} cards for "${phone_name}"`)

    const candidates: Array<{
      productName: string
      productUrl: string
      score: number
    }> = []

    for (const el of cards) {
      const card = $(el)

      const productName =
        card.find('h3.name').text().trim() ||
        card.find('.name').text().trim() ||
        card.find('img').first().attr('alt')?.trim() ||
        ''

      if (!productName) continue

      if (hasAccessoryKeyword(productName) && !hasStrongPhoneSpecSignals(productName)) {
        console.log(`[phoneImageScrapingService] Jumia: skip "${productName}"`)
        continue
      }

      const score = scoreCandidate(phone_name, productName)
      if (score < 0) {
        console.log(`[phoneImageScrapingService] Jumia: skip "${productName}"`)
        continue
      }

      const relativeHref = card.find('a.core').attr('href') ?? null
      const productUrl = relativeHref
        ? `https://www.jumia.com.ng${relativeHref}`
        : null

      if (!productUrl) continue

      candidates.push({
        productName,
        productUrl,
        score,
      })
    }

    candidates.sort((a, b) => b.score - a.score)

    for (const candidate of candidates) {
      console.log(
        `[phoneImageScrapingService] Jumia: matched "${candidate.productName}" — fetching detail page`
      )

      const detailResult = await fetchJumiaDetailPageImage(
        candidate.productUrl,
        phone_name,
        candidate.productName
      )

      if (!detailResult) {
        console.log('[phoneImageScrapingService] Jumia: detail rejected')
        continue
      }

      return {
        source: 'jumia',
        image_url: detailResult.imageUrl,
        image_source_url: candidate.productUrl,
        product_name: detailResult.pageName || candidate.productName,
      }
    }

    console.warn(`[phoneImageScrapingService] Jumia: no valid image for "${phone_name}"`)
    return null
  } catch (err) {
    console.warn(
      `[phoneImageScrapingService] Jumia image failed for "${phone_name}":`,
      (err as Error).message
    )
    return null
  }
}

// ── Slot ───────────────────────────────────────────────────────────────────

type SlotProduct = {
  name?: string
  slug?: string
  image?: string
  image_url?: string
  thumbnail?: string
  thumb?: string
  [key: string]: unknown
}

const fetchImageFromSlot = async (phone_name: string): Promise<ScrapedImage | null> => {
  const token = process.env.SLOT_X_VISIBILITY

  if (!token) {
    console.warn(
      `[phoneImageScrapingService] Slot: SLOT_X_VISIBILITY not set — skipping "${phone_name}"`
    )
    return null
  }

  const apiUrl =
    `https://api-prod.slot.ng${SLOT_API_SEARCH_PATH}` +
    `?${SLOT_SEARCH_PARAM}=${encodeURIComponent(phone_name)}&page=1&per_page=20`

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

    if (response.status !== 200) return null

    const raw = response.data
    const products: SlotProduct[] = Array.isArray(raw)
      ? raw
      : Array.isArray(raw?.data) ? raw.data : []

    console.log(`[phoneImageScrapingService] Slot: ${products.length} results for "${phone_name}"`)

    const candidates: ScoredImageCandidate[] = []

    for (const product of products) {
      const productName = safeText(product.name)
      const slug = safeText(product.slug)

      if (!productName) continue

      if (hasAccessoryKeyword(productName) && !hasStrongPhoneSpecSignals(productName)) {
        console.log(`[phoneImageScrapingService] Slot: skip "${productName}"`)
        continue
      }

      const score = scoreCandidate(phone_name, productName)
      if (score < 0) {
        console.log(`[phoneImageScrapingService] Slot: skip "${productName}"`)
        continue
      }

      const imageUrl =
        absolutizeUrl(safeText(product.image_url), 'https://slot.ng') ||
        absolutizeUrl(safeText(product.image), 'https://slot.ng') ||
        absolutizeUrl(safeText(product.thumbnail), 'https://slot.ng') ||
        absolutizeUrl(safeText(product.thumb), 'https://slot.ng')

      if (!imageUrl || imageUrl.startsWith('data:image')) continue

      const productUrl = slug ? `https://slot.ng/${slug}` : null

      candidates.push({
        source: 'slot',
        image_url: imageUrl,
        image_source_url: productUrl,
        product_name: productName,
        score,
      })
    }

    candidates.sort((a, b) => b.score - a.score)

    const best = candidates[0]
    if (!best) {
      console.warn(`[phoneImageScrapingService] Slot: no valid image for "${phone_name}"`)
      return null
    }

    console.log(`[phoneImageScrapingService] Slot: ✅ "${best.product_name}" → ${best.image_url}`)

    return {
      source: 'slot',
      image_url: best.image_url,
      image_source_url: best.image_source_url,
      product_name: best.product_name,
    }
  } catch (err) {
    console.warn(
      `[phoneImageScrapingService] Slot image failed for "${phone_name}":`,
      (err as Error).message
    )
    return null
  }
}

// ── Public API ─────────────────────────────────────────────────────────────

const fetchImageFromCurrentPriceUrls = async (
  phone_id: number,
  phone_name: string
): Promise<ScrapedImage | null> => {
  const currentUrls = await getCurrentPriceImageSources(phone_id)

  for (const currentUrl of currentUrls) {
    console.log(
      `[phoneImageScrapingService] ${currentUrl.store}: trying current price URL for "${phone_name}"`
    )

    const detailResult =
      currentUrl.store === 'jumia'
        ? await fetchJumiaDetailPageImage(currentUrl.url, phone_name)
        : await fetchSlotDetailPageImage(currentUrl.url, phone_name)

    if (!detailResult) {
      console.log(
        `[phoneImageScrapingService] ${currentUrl.store}: current price URL rejected for "${phone_name}"`
      )
      continue
    }

    console.log(
      `[phoneImageScrapingService] ${currentUrl.store}: current price URL matched "${detailResult.pageName}"`
    )

    return {
      source: currentUrl.store,
      image_url: detailResult.imageUrl,
      image_source_url: currentUrl.url,
      product_name: detailResult.pageName,
    }
  }

  return null
}

const fetchImageBySearchTerms = async (
  canonicalPhoneName: string,
  searchTerms: string[]
): Promise<ScrapedImage | null> => {
  for (let index = 0; index < searchTerms.length; index += 1) {
    const searchTerm = searchTerms[index]

    if (index > 0) {
      console.log(
        `[phoneImageScrapingService] retrying "${canonicalPhoneName}" with alias "${searchTerm}"`
      )
    }

    const jumia = await fetchImageFromJumia(searchTerm)
    if (jumia) return jumia

    await sleep(500)

    const slot = await fetchImageFromSlot(searchTerm)
    if (slot) return slot

    if (index < searchTerms.length - 1) {
      await sleep(300)
    }
  }

  return null
}

export const phoneImageScrapingService = {
  fetchImageByName: async (phone_name: string): Promise<ScrapedImage | null> => {
    return fetchImageBySearchTerms(phone_name, [
      phone_name,
      ...derivePhoneSearchTerms(phone_name),
    ])
  },

  fetchImageByPhoneId: async (phone_id: number): Promise<ScrapedImage | null> => {
    const phone = await getPhone(phone_id)
    if (!phone) {
      console.warn(`[phoneImageScrapingService] No phone found with id ${phone_id}`)
      return null
    }

    const currentPriceImage = await fetchImageFromCurrentPriceUrls(phone.id, phone.name)
    if (currentPriceImage) return currentPriceImage

    const imageSearchTerms = await getPhoneSearchTerms(pool, phone.id, phone.name, 'image')
    return fetchImageBySearchTerms(phone.name, imageSearchTerms)
  },

  fetchAndSaveLocalImageByPhoneId: async (
    phone_id: number
  ): Promise<{
    localPath: string | null
    source: 'jumia' | 'slot' | 'fallback'
    sourceUrl: string | null
  }> => {
    const phone = await getPhone(phone_id)

    if (!phone) {
      return { localPath: null, source: 'fallback', sourceUrl: null }
    }

    const scraped = await phoneImageScrapingService.fetchImageByPhoneId(phone.id)

    if (!scraped) {
      await setFallbackImage(phone.id)
      return { localPath: null, source: 'fallback', sourceUrl: null }
    }

    const localPath = await saveLocalImage(phone.slug, scraped.image_url)

    if (!localPath) {
      await setFallbackImage(phone.id)
      return {
        localPath: null,
        source: 'fallback',
        sourceUrl: scraped.image_source_url,
      }
    }

    await updatePhoneImage(phone.id, {
      image_url: localPath,
      image_status: 'resolved',
      image_source: scraped.source,
      image_source_url: scraped.image_source_url,
    })

    return {
      localPath,
      source: scraped.source,
      sourceUrl: scraped.image_source_url,
    }
  },

  localizeExistingExternalImage: async (phone_id: number): Promise<string | null> => {
    const result = await pool.query<{
      id: number
      slug: string
      image_url: string | null
      image_source: 'jumia' | 'slot' | 'manual' | 'fallback' | null
      image_source_url: string | null
    }>(
      `SELECT id, slug, image_url, image_source, image_source_url
       FROM phones WHERE id = $1`,
      [phone_id]
    )

    const phone = result.rows[0]
    if (!phone?.image_url) return null
    if (phone.image_url.startsWith('/images/phones/')) return phone.image_url

    const localPath = await saveLocalImage(phone.slug, phone.image_url)

    if (!localPath) {
      await setFallbackImage(phone.id)
      return null
    }

    await updatePhoneImage(phone.id, {
      image_url: localPath,
      image_status: 'resolved',
      image_source: phone.image_source ?? 'manual',
      image_source_url: phone.image_source_url ?? phone.image_url,
    })

    return localPath
  },

  uploadManualImageByPhoneId: async ({
    phone_id,
    buffer,
    mimeType,
    originalName,
    note,
  }: {
    phone_id: number
    buffer: Buffer
    mimeType: string
    originalName?: string | null
    note?: string | null
  }): Promise<{
    publicPath: string
    note: string | null
  }> => {
    const phone = await getPhoneForManualUpload(phone_id)

    if (!phone) {
      throw new Error(`No phone found with id ${phone_id}`)
    }

    if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
      throw new Error('Uploaded file is empty.')
    }

    const extension = resolveManualUploadExtension(mimeType, originalName)
    if (!extension) {
      throw new Error('Only JPG, PNG, and WEBP images are supported for manual uploads.')
    }

    await ensureDirectories()

    const fileName = `${phone.slug}-manual.${extension}`
    const publicPath = `/images/phones/${fileName}`
    const outputPath = path.join(PHONE_IMAGE_DIR, fileName)

    if (
      phone.manual_image_url &&
      phone.manual_image_url !== publicPath &&
      phone.manual_image_url.startsWith(`/images/phones/${phone.slug}-manual.`)
    ) {
      await deleteLocalImageIfExists(phone.manual_image_url)
    }

    await fs.writeFile(outputPath, buffer)

    const normalizedNote = safeText(note) || null

    await pool.query(
      `UPDATE phones
       SET manual_image_url = $1,
           manual_image_note = $2,
           updated_at = NOW()
       WHERE id = $3`,
      [publicPath, normalizedNote, phone.id]
    )

    return {
      publicPath,
      note: normalizedNote,
    }
  },

  repairMissingLocalImageByPhoneId: async (
    phone_id: number
  ): Promise<PhoneImageRepairResult> => {
    const phone = await getPhoneForImageRepair(phone_id)

    if (!phone) {
      throw new Error(`No phone found with id ${phone_id}`)
    }

    let clearedManualOverride = false
    const manualImageUrl = toNullIfBlank(phone.manual_image_url)

    if (
      manualImageUrl &&
      isLocalImagePath(manualImageUrl) &&
      !(await doesLocalImageExist(manualImageUrl))
    ) {
      const repairedNote = buildAutoClearedManualNote(phone.manual_image_note)

      await pool.query(
        `UPDATE phones
         SET manual_image_url = NULL,
             manual_image_note = $1,
             updated_at = NOW()
         WHERE id = $2`,
        [repairedNote, phone.id]
      )

      phone.manual_image_url = null
      phone.manual_image_note = repairedNote
      clearedManualOverride = true
    }

    const currentImageUrl = toNullIfBlank(phone.image_url)

    if (
      !currentImageUrl ||
      phone.image_status === 'fallback' ||
      currentImageUrl === FALLBACK_IMAGE_PATH ||
      currentImageUrl.includes('placeholder')
    ) {
      const repopulated =
        await phoneImageScrapingService.fetchAndSaveLocalImageByPhoneId(phone.id)

      if (repopulated.localPath) {
        return {
          status: 'updated',
          detail: `${clearedManualOverride ? 'Cleared missing manual override and ' : ''}repopulated a fresh local image from ${repopulated.source}.`,
          localPath: repopulated.localPath,
        }
      }

      return {
        status: clearedManualOverride ? 'updated' : 'failed',
        detail: clearedManualOverride
          ? 'Cleared the missing manual override, but automated repair still fell back to the placeholder.'
          : 'Automated repair still fell back to the placeholder.',
        localPath: null,
      }
    }

    if (isLocalImagePath(currentImageUrl)) {
      if (await doesLocalImageExist(currentImageUrl)) {
        return {
          status: clearedManualOverride ? 'updated' : 'skipped',
          detail: clearedManualOverride
            ? 'Cleared the missing manual override; the underlying localized image is already healthy.'
            : 'The localized image is already healthy.',
          localPath: currentImageUrl,
        }
      }

      const repopulated =
        await phoneImageScrapingService.fetchAndSaveLocalImageByPhoneId(phone.id)

      if (repopulated.localPath) {
        return {
          status: 'updated',
          detail: `${clearedManualOverride ? 'Cleared missing manual override and ' : ''}restored a fresh local image from ${repopulated.source}.`,
          localPath: repopulated.localPath,
        }
      }

      return {
        status: clearedManualOverride ? 'updated' : 'failed',
        detail: clearedManualOverride
          ? 'Cleared the missing manual override, but automated restore still fell back to the placeholder.'
          : 'Automated restore still fell back to the placeholder.',
        localPath: null,
      }
    }

    if (/^https?:\/\//i.test(currentImageUrl)) {
      const localizedPath =
        await phoneImageScrapingService.localizeExistingExternalImage(phone.id)

      if (localizedPath) {
        return {
          status: 'updated',
          detail: `${clearedManualOverride ? 'Cleared missing manual override and ' : ''}localized the current remote image to stable local storage.`,
          localPath: localizedPath,
        }
      }

      return {
        status: clearedManualOverride ? 'updated' : 'failed',
        detail: clearedManualOverride
          ? 'Cleared the missing manual override, but the current remote image could not be localized cleanly.'
          : 'The current remote image could not be localized cleanly.',
        localPath: null,
      }
    }

    return {
      status: clearedManualOverride ? 'updated' : 'failed',
      detail: clearedManualOverride
        ? 'Cleared the missing manual override, but no automatic image repair path applied after that.'
        : 'No automatic repair path applied to the current image state.',
      localPath: null,
    }
  },

  auditImages: async (): Promise<{
    summary: PhoneImageAuditSummary
    rows: PhoneImageAuditRow[]
  }> => {
    const currentPriceSourceSummary = await getCurrentPriceImageSourceSummary()
    const result = await pool.query<{
      id: number
      name: string
      slug: string
      image_url: string | null
      manual_image_url: string | null
      manual_image_note: string | null
      image_status: 'resolved' | 'fallback' | null
      image_source: 'jumia' | 'slot' | 'manual' | 'fallback' | null
      image_source_url: string | null
    }>(
      `SELECT
         id,
         name,
         slug,
         image_url,
         manual_image_url,
         manual_image_note,
         image_status,
         image_source,
         image_source_url
       FROM phones
       WHERE is_active = true
       ORDER BY name ASC`
    )

    const rows = await Promise.all(
      result.rows.map(async (phone): Promise<PhoneImageAuditRow> => {
        const manualImageUrl = phone.manual_image_url?.trim() || null
        const imageUrl = manualImageUrl || phone.image_url?.trim() || null
        const manual_override = manualImageUrl !== null
        const current_price_source_stores =
          currentPriceSourceSummary.get(phone.id) ?? []
        const repopulate_strategy =
          current_price_source_stores.length > 0
            ? ('trusted_store_urls' as const)
            : ('search_discovery_only' as const)

        if (!imageUrl) {
          return {
            ...phone,
            image_url: null,
            manual_image_url: manualImageUrl,
            health_status: 'missing',
            local_file_exists: null,
            manual_override,
            current_price_source_stores,
            repopulate_strategy,
          }
        }

        if (
          phone.image_status === 'fallback' ||
          imageUrl === FALLBACK_IMAGE_PATH ||
          imageUrl.includes('placeholder')
        ) {
          return {
            ...phone,
            image_url: imageUrl,
            manual_image_url: manualImageUrl,
            health_status: 'fallback',
            local_file_exists: null,
            manual_override,
            current_price_source_stores,
            repopulate_strategy,
          }
        }

        if (isLocalImagePath(imageUrl)) {
          const local_file_exists = await doesLocalImageExist(imageUrl)
          return {
            ...phone,
            image_url: imageUrl,
            manual_image_url: manualImageUrl,
            health_status: local_file_exists ? 'resolved_local' : 'missing_local_file',
            local_file_exists,
            manual_override,
            current_price_source_stores,
            repopulate_strategy,
          }
        }

        if (/^https?:\/\//i.test(imageUrl)) {
          return {
            ...phone,
            image_url: imageUrl,
            manual_image_url: manualImageUrl,
            health_status: 'resolved_external',
            local_file_exists: null,
            manual_override,
            current_price_source_stores,
            repopulate_strategy,
          }
        }

        return {
          ...phone,
          image_url: imageUrl,
          manual_image_url: manualImageUrl,
          health_status: 'missing',
          local_file_exists: null,
          manual_override,
          current_price_source_stores,
          repopulate_strategy,
        }
      })
    )

    const summary = rows.reduce<PhoneImageAuditSummary>(
      (acc, row) => {
        acc.total_active += 1
        acc[row.health_status] += 1
        if (row.manual_override) {
          acc.manual_overrides += 1
        }
        return acc
      },
      {
        total_active: 0,
        resolved_local: 0,
        resolved_external: 0,
        missing_local_file: 0,
        fallback: 0,
        missing: 0,
        manual_overrides: 0,
      }
    )

    return { summary, rows }
  },

  setFallbackImage,
}

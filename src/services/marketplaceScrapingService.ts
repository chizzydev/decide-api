import axios, { AxiosInstance } from 'axios'
import * as cheerio from 'cheerio'
import pool from '../config/db'
import {
  hasSeriesMismatch,
  isNameMatch,
  isPhoneFirstListing,
  normalizeText,
  scoreNameMatch,
  tokenize,
} from '../utils/phoneNameMatching'
import { getPhoneSearchTerms } from './phoneSearchAliasService'
import {
  MarketplaceOfferInput,
  MarketplaceOfferRow,
  MarketplaceSource,
  marketplaceOfferQueries,
} from '../db/queries/marketplaceOfferQueries'
import { auditLogger } from '../utils/auditLogger'
import { isJijiBlockedHtml } from '../utils/jijiBlockDetection'

interface PhoneVariantRow {
  id: number
  label: string
  ram_gb: number | null
  storage_gb: number | null
  is_default: boolean
}

interface MarketplacePhoneContext {
  id: number
  name: string
  brand_slug: string
  search_terms: string[]
  variants: PhoneVariantRow[]
}

interface RawMarketplaceListing {
  title: string
  price_ngn: number
  url: string
  location: string | null
  condition_label: string | null
}

interface ParsedVariantHint {
  ram_gb: number | null
  storage_gb: number | null
}

interface MarketplaceSyncResult {
  source: MarketplaceSource
  phone_id: number
  phone_name: string
  searched_terms: string[]
  found: number
  saved: MarketplaceOfferRow[]
}

interface MarketplaceCatalogSyncSummary {
  processedPhones: number
  found: number
  saved: number
  errors: number
  items: Array<{
    phone_id: number
    phone_name: string
    status: 'updated' | 'empty' | 'failed'
    found: number
    saved: number
    error?: string
  }>
}

type MarketplaceHtmlFetcher = (searchTerm: string) => Promise<string>

const USER_AGENTS = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:123.0) Gecko/20100101 Firefox/123.0',
]

const httpClient: AxiosInstance = axios.create({
  timeout: 15_000,
  maxRedirects: 5,
  proxy: false,
})

const MAX_JIJI_OFFERS_PER_PHONE = 3
const MIN_LISTING_SCORE = 85
const RELAXED_MARKETPLACE_SCORE = 45
const JIJI_BASE_URL = 'https://jiji.ng'
const CATALOG_JIJI_SYNC_DELAY_MS = 1200

const randomUA = () => USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)]

class JijiScraperBlockedError extends Error {
  constructor(message = 'Jiji blocked the scraper with an anti-bot challenge.') {
    super(message)
    this.name = 'JijiScraperBlockedError'
  }
}

const assertReadableJijiHtml = (html: string, searchTerm: string): void => {
  if (isJijiBlockedHtml(html)) {
    throw new JijiScraperBlockedError(
      `Jiji anti-bot challenge returned for "${searchTerm}". Keeping existing marketplace offers.`
    )
  }
}

const isJijiScraperBlockedError = (error: unknown): boolean =>
  error instanceof JijiScraperBlockedError

const isJijiAccessBlockedError = (error: unknown): boolean =>
  isJijiScraperBlockedError(error) ||
  (axios.isAxiosError(error) &&
    (error.response?.status === 403 || error.response?.status === 429))

const MARKETPLACE_PRICE_FLOORS: Record<string, number> = {
  apple: 80_000,
  iphone: 80_000,
  samsung: 35_000,
  google: 70_000,
  oneplus: 60_000,
  oppo: 35_000,
  xiaomi: 30_000,
  redmi: 25_000,
  poco: 35_000,
  tecno: 18_000,
  infinix: 18_000,
  itel: 12_000,
  realme: 25_000,
  vivo: 25_000,
  nokia: 12_000,
}

const ACCESSORY_TERMS = [
  'case',
  'cover',
  'pouch',
  'screen protector',
  'protector',
  'tempered glass',
  'glass',
  'charger',
  'adapter',
  'earbuds',
  'earphone',
  'headphone',
  'powerbank',
  'power bank',
  'smart watch',
  'watch',
]

const MARKETPLACE_LISTING_PREFIXES = new Set([
  'new',
  'brand',
  'original',
  'uk',
  'us',
  'usa',
  'foreign',
  'london',
  'neatly',
  'clean',
  'used',
  'sealed',
  'open',
  'box',
  'direct',
  'available',
])

const MARKETPLACE_NON_MODEL_TOKENS = new Set([
  ...MARKETPLACE_LISTING_PREFIXES,
  'phone',
  'phones',
  'mobile',
  'gb',
  'ram',
  'rom',
  'storage',
  'black',
  'white',
  'blue',
  'green',
  'gold',
  'silver',
  'gray',
  'grey',
  'purple',
  'pink',
])

const normalizeWhitespace = (value: unknown): string =>
  String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()

const getMarketplaceFloor = (brandSlug: string): number =>
  MARKETPLACE_PRICE_FLOORS[brandSlug] ?? 20_000

const isLikelyAccessory = (title: string): boolean => {
  const normalized = normalizeText(title)
  return ACCESSORY_TERMS.some((term) => normalized.includes(term))
}

const getJijiSearchTerms = (context: MarketplacePhoneContext): string[] => {
  const terms = [context.name, ...context.search_terms]
    .map((term) => normalizeWhitespace(term))
    .filter(Boolean)

  const seen = new Set<string>()
  return terms.filter((term) => {
    const key = normalizeText(term)
    if (!key || seen.has(key)) return false
    seen.add(key)
    return true
  })
}

const getMarketplaceCoreTokens = (value: string): string[] =>
  tokenize(value).filter((token) => {
    if (MARKETPLACE_NON_MODEL_TOKENS.has(token)) return false
    if (/^\d{1,4}gb$/i.test(token)) return false
    return true
  })

const hasOrderedTokenMatch = (needle: string[], haystack: string[]): boolean => {
  let cursor = 0

  for (const token of needle) {
    const foundIndex = haystack.indexOf(token, cursor)
    if (foundIndex === -1) return false
    cursor = foundIndex + 1
  }

  return true
}

const isJijiPhoneListingMatch = (
  context: MarketplacePhoneContext,
  listing: RawMarketplaceListing,
  bestScore: number
): boolean => {
  if (hasSeriesMismatch(context.name, listing.title)) return false
  if (!isNameMatch(context.name, listing.title)) return false

  if (
    bestScore >= MIN_LISTING_SCORE &&
    context.search_terms.some((searchTerm) =>
      isPhoneFirstListing(searchTerm, listing.title)
    )
  ) {
    return true
  }

  if (bestScore < RELAXED_MARKETPLACE_SCORE) return false

  const listingTokens = getMarketplaceCoreTokens(listing.title)

  for (const searchTerm of getJijiSearchTerms(context)) {
    const searchTokens = getMarketplaceCoreTokens(searchTerm)
    if (searchTokens.length < 2) continue

    const requiredTokens = searchTokens.slice(0, 5)
    const allRequiredPresent = requiredTokens.every((token) =>
      listingTokens.includes(token)
    )

    if (allRequiredPresent && hasOrderedTokenMatch(requiredTokens, listingTokens)) {
      return true
    }
  }

  return false
}

const parseNairaPrice = (value: string): number | null => {
  const normalized = value.replace(/\u00a0/g, ' ')
  const match = normalized.match(/(?:₦|NGN|N)\s*([\d,. ]{3,})/i)
  if (!match) return null

  const digits = match[1].replace(/[^\d]/g, '')
  if (!digits) return null

  const parsed = Number(digits)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null
}

const toAbsoluteJijiUrl = (href: string): string | null => {
  const trimmed = href.trim()
  if (!trimmed) return null

  if (/^https?:\/\//i.test(trimmed)) return canonicalizeJijiUrl(trimmed)

  if (!trimmed.startsWith('/')) return null
  return canonicalizeJijiUrl(`${JIJI_BASE_URL}${trimmed}`)
}

const canonicalizeJijiUrl = (url: string): string | null => {
  try {
    const parsed = new URL(url)
    parsed.search = ''
    parsed.hash = ''
    return parsed.toString()
  } catch {
    return null
  }
}

const isLikelyJijiPhoneUrl = (href: string): boolean => {
  if (!href || href.startsWith('#')) return false
  if (/\/(seller|login|register|messages|favorites|privacy|terms)\b/i.test(href)) return false

  return /\/mobile-phones\//i.test(href)
}

const extractCondition = (text: string): string | null => {
  const normalized = normalizeWhitespace(text)
  const match = normalized.match(/\b(Brand New|New|Foreign Used|Nigerian Used|Used|Refurbished)\b/i)
  return match ? match[1].replace(/\b\w/g, (char) => char.toUpperCase()) : null
}

const extractLocation = ($card: cheerio.Cheerio<any>): string | null => {
  const location = normalizeWhitespace(
    $card
      .find('[class*="location"], [class*="region"], [class*="address"]')
      .first()
      .text()
  )

  return location || null
}

const extractTitle = (
  $card: cheerio.Cheerio<any>,
  $link: cheerio.Cheerio<any>
): string => {
  const titleFromCard = normalizeWhitespace(
    $card
      .find('[class*="title"], [class*="name"]')
      .first()
      .text()
  )
  if (titleFromCard) return titleFromCard

  const titleFromLink = normalizeWhitespace($link.attr('title'))
  if (titleFromLink) return titleFromLink

  const titleFromImage = normalizeWhitespace($link.find('img').attr('alt') ?? $card.find('img').attr('alt'))
  if (titleFromImage) return titleFromImage

  return normalizeWhitespace($link.text())
}

const pickListingContainer = (
  $link: cheerio.Cheerio<any>
): cheerio.Cheerio<any> => {
  const candidates = [
    $link.closest('[class*="b-list-advert"]'),
    $link.closest('[class*="advert"]'),
    $link.closest('[class*="item"]'),
    $link.closest('article'),
    $link.closest('li'),
    $link.closest('div'),
  ]

  for (const candidate of candidates) {
    if (candidate.length > 0 && parseNairaPrice(candidate.text()) != null) {
      return candidate
    }
  }

  return $link.closest('div')
}

const extractJijiListings = (html: string): RawMarketplaceListing[] => {
  const $ = cheerio.load(html)
  const listings: RawMarketplaceListing[] = []
  const seenUrls = new Set<string>()

  $('a[href]').each((_, element) => {
    const $link = $(element)
    const href = $link.attr('href') ?? ''
    if (!isLikelyJijiPhoneUrl(href)) return

    const url = toAbsoluteJijiUrl(href)
    if (!url || seenUrls.has(url)) return

    const $card = pickListingContainer($link)
    const cardText = normalizeWhitespace($card.text())
    const price = parseNairaPrice(cardText)
    if (!price) return

    const title = extractTitle($card, $link)
    if (!title) return

    seenUrls.add(url)
    listings.push({
      title,
      price_ngn: price,
      url,
      location: extractLocation($card),
      condition_label: extractCondition(cardText),
    })
  })

  return listings
}

const parseStorageValue = (amount: number, unit: string): number => {
  if (unit.toLowerCase() === 'tb') return amount * 1024
  return amount
}

const extractVariantHint = (title: string): ParsedVariantHint => {
  const normalized = title.toLowerCase().replace(/\s+/g, ' ')
  const slashMatch = normalized.match(/\b(\d{1,2})\s*\/\s*(\d{2,4})\s*(gb|tb)\b/i)

  if (slashMatch) {
    return {
      ram_gb: Number(slashMatch[1]),
      storage_gb: parseStorageValue(Number(slashMatch[2]), slashMatch[3]),
    }
  }

  const ramMatch =
    normalized.match(/\b(\d{1,2})\s*gb\s*(?:ram|memory)\b/i) ??
    normalized.match(/\b(\d{1,2})\s*gb\s*\+/i)

  const storageMatches = [...normalized.matchAll(/\b(\d{2,4}|1)\s*(gb|tb)\s*(?:rom|storage)?\b/gi)]
  let storageGb: number | null = null

  for (const match of storageMatches) {
    const amount = Number(match[1])
    const unit = match[2]
    const storage = parseStorageValue(amount, unit)
    if (storage >= 32) {
      storageGb = storage
      break
    }
  }

  return {
    ram_gb: ramMatch ? Number(ramMatch[1]) : null,
    storage_gb: storageGb,
  }
}

const resolveVariantId = (
  variants: PhoneVariantRow[],
  hint: ParsedVariantHint
): number | null => {
  if (variants.length === 0) return null

  const exact = variants.find(
    (variant) =>
      hint.storage_gb != null &&
      variant.storage_gb === hint.storage_gb &&
      (hint.ram_gb == null || variant.ram_gb === hint.ram_gb)
  )
  if (exact) return exact.id

  const storageOnly = variants.find(
    (variant) =>
      hint.storage_gb != null &&
      variant.storage_gb === hint.storage_gb &&
      hint.ram_gb == null
  )

  return storageOnly?.id ?? null
}

const confidenceFromScore = (score: number): number =>
  Math.max(0, Math.min(100, Math.round(score / 5)))

const getPhoneContext = async (phoneId: number): Promise<MarketplacePhoneContext | null> => {
  const phoneResult = await pool.query<{
    id: number
    name: string
    brand_slug: string
  }>(
    `SELECT p.id, p.name, b.slug AS brand_slug
     FROM phones p
     JOIN brands b ON b.id = p.brand_id
     WHERE p.id = $1
       AND p.is_active = true
     LIMIT 1`,
    [phoneId]
  )

  const phone = phoneResult.rows[0]
  if (!phone) return null

  const variantResult = await pool.query<PhoneVariantRow>(
    `SELECT id, label, ram_gb, storage_gb, is_default
     FROM phone_variants
     WHERE phone_id = $1
       AND is_active = true
     ORDER BY is_default DESC, storage_gb NULLS LAST, ram_gb NULLS LAST, id ASC`,
    [phoneId]
  )

  const searchTerms = await getPhoneSearchTerms(pool, phoneId, phone.name, 'price')

  return {
    id: Number(phone.id),
    name: phone.name,
    brand_slug: phone.brand_slug,
    search_terms: searchTerms.length > 0 ? searchTerms : [phone.name],
    variants: variantResult.rows.map((row) => ({
      ...row,
      id: Number(row.id),
      ram_gb: row.ram_gb == null ? null : Number(row.ram_gb),
      storage_gb: row.storage_gb == null ? null : Number(row.storage_gb),
      is_default: Boolean(row.is_default),
    })),
  }
}

const findActivePhoneByName = async (
  phoneName: string
): Promise<{ id: number; name: string } | null> => {
  const normalizedName = normalizeWhitespace(phoneName)
  const result = await pool.query<{ id: number; name: string }>(
    `SELECT id, name
     FROM phones
     WHERE is_active = true
       AND (
         name ILIKE $1
         OR slug = $2
       )
     ORDER BY
       CASE WHEN LOWER(name) = LOWER($3) THEN 0 ELSE 1 END,
       id ASC
     LIMIT 1`,
    [normalizedName, normalizeText(normalizedName).replace(/\s+/g, '-'), normalizedName]
  )

  const phone = result.rows[0]
  return phone ? { id: Number(phone.id), name: phone.name } : null
}

const listActiveMarketplacePhones = async (): Promise<Array<{ id: number; name: string }>> => {
  const result = await pool.query<{ id: number; name: string }>(
    `SELECT id, name
     FROM phones
     WHERE is_active = true
     ORDER BY id ASC`
  )

  return result.rows.map((row) => ({
    id: Number(row.id),
    name: row.name,
  }))
}

const wait = (milliseconds: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, milliseconds))

const fetchJijiSearchHtml = async (searchTerm: string): Promise<string> => {
  const url = `${JIJI_BASE_URL}/search?query=${encodeURIComponent(searchTerm)}`
  try {
    const response = await httpClient.get<string>(url, {
      headers: {
        'User-Agent': randomUA(),
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-NG,en;q=0.9',
      },
    })

    assertReadableJijiHtml(response.data, searchTerm)
    return response.data
  } catch (error) {
    if (axios.isAxiosError(error) && typeof error.response?.data === 'string') {
      assertReadableJijiHtml(error.response.data, searchTerm)
    }

    throw error
  }
}

const rankListingsForPhone = (
  context: MarketplacePhoneContext,
  listings: RawMarketplaceListing[]
): MarketplaceOfferInput[] => {
  const floor = getMarketplaceFloor(context.brand_slug)
  const accepted: MarketplaceOfferInput[] = []
  const seenUrls = new Set<string>()

  for (const listing of listings) {
    if (seenUrls.has(listing.url)) continue
    if (listing.price_ngn < floor) continue
    if (isLikelyAccessory(listing.title)) continue

    let bestScore = -200
    for (const searchTerm of context.search_terms) {
      const score = scoreNameMatch(searchTerm, listing.title)
      if (score > bestScore) bestScore = score
    }

    if (!isJijiPhoneListingMatch(context, listing, bestScore)) continue

    const variantHint = extractVariantHint(listing.title)
    const variantId = resolveVariantId(context.variants, variantHint)

    seenUrls.add(listing.url)
    accepted.push({
      phone_id: context.id,
      variant_id: variantId,
      source: 'jiji',
      listing_title: listing.title,
      price_ngn: listing.price_ngn,
      url: listing.url,
      location: listing.location,
      condition_label: listing.condition_label,
      seller_type: null,
      confidence_score: confidenceFromScore(bestScore),
    })
  }

  return accepted
    .sort((left, right) => {
      if (right.confidence_score !== left.confidence_score) {
        return right.confidence_score - left.confidence_score
      }

      return left.price_ngn - right.price_ngn
    })
    .slice(0, MAX_JIJI_OFFERS_PER_PHONE)
}

const fetchJijiOffersForContextWithHtmlFetcher = async (
  context: MarketplacePhoneContext,
  htmlFetcher: MarketplaceHtmlFetcher
): Promise<MarketplaceOfferInput[]> => {
  const allListings: RawMarketplaceListing[] = []
  const searchTerms = getJijiSearchTerms(context).slice(0, 4)
  let failedSearches = 0
  let firstError: unknown = null

  for (const searchTerm of searchTerms) {
    try {
      const html = await htmlFetcher(searchTerm)
      allListings.push(...extractJijiListings(html))
    } catch (error) {
      failedSearches++
      firstError ??= error

      if (isJijiAccessBlockedError(error)) {
        throw error
      }

      console.warn(`[marketplaceScrapingService] Jiji: failed search for "${searchTerm}"`, error)
    }
  }

  if (failedSearches === searchTerms.length && firstError) {
    throw firstError
  }

  return rankListingsForPhone(context, allListings)
}

const fetchJijiOffersForContext = async (
  context: MarketplacePhoneContext
): Promise<MarketplaceOfferInput[]> =>
  fetchJijiOffersForContextWithHtmlFetcher(context, fetchJijiSearchHtml)

export const marketplaceScrapingService = {
  fetchJijiOffersByPhoneId: async (phoneId: number): Promise<MarketplaceOfferInput[]> => {
    const context = await getPhoneContext(phoneId)
    if (!context) return []

    return fetchJijiOffersForContext(context)
  },

  testJijiOffersByName: async (
    phoneName: string
  ): Promise<{
    source: MarketplaceSource
    phone: { id: number; name: string } | null
    offers: MarketplaceOfferInput[]
  }> => {
    const phone = await findActivePhoneByName(phoneName)
    if (!phone) {
      return { source: 'jiji', phone: null, offers: [] }
    }

    const offers = await marketplaceScrapingService.fetchJijiOffersByPhoneId(phone.id)
    return { source: 'jiji', phone, offers }
  },

  syncJijiOffersForPhone: async (phoneId: number): Promise<MarketplaceSyncResult> => {
    const context = await getPhoneContext(phoneId)
    if (!context) {
      throw new Error(`No active phone found for id ${phoneId}`)
    }

    try {
      const offers = await fetchJijiOffersForContext(context)
      const saved = await marketplaceOfferQueries.replaceForPhoneSource(
        context.id,
        'jiji',
        offers
      )

      auditLogger.info('marketplace.jiji_sync_completed', {
        phone_id: context.id,
        phone_name: context.name,
        source: 'jiji',
        sync_status: 'success',
        found_count: offers.length,
        saved_count: saved.length,
      })

      return {
        source: 'jiji',
        phone_id: context.id,
        phone_name: context.name,
        searched_terms: getJijiSearchTerms(context),
        found: offers.length,
        saved,
      }
    } catch (error) {
      auditLogger.warn('marketplace.jiji_sync_failed', {
        phone_id: context.id,
        phone_name: context.name,
        source: 'jiji',
        sync_status: 'error',
        found_count: 0,
        saved_count: 0,
        reason:
          error instanceof Error
            ? error.message.slice(0, 240)
            : 'Failed to sync Jiji marketplace signals.',
      })
      throw error
    }
  },

  syncJijiOffersForPhoneWithHtmlFetcher: async (
    phoneId: number,
    htmlFetcher: MarketplaceHtmlFetcher
  ): Promise<MarketplaceSyncResult> => {
    const context = await getPhoneContext(phoneId)
    if (!context) {
      throw new Error(`No active phone found for id ${phoneId}`)
    }

    try {
      const offers = await fetchJijiOffersForContextWithHtmlFetcher(context, htmlFetcher)
      const saved = await marketplaceOfferQueries.replaceForPhoneSource(
        context.id,
        'jiji',
        offers
      )

      auditLogger.info('marketplace.jiji_browser_sync_completed', {
        phone_id: context.id,
        phone_name: context.name,
        source: 'jiji',
        sync_status: 'success',
        found_count: offers.length,
        saved_count: saved.length,
      })

      return {
        source: 'jiji',
        phone_id: context.id,
        phone_name: context.name,
        searched_terms: getJijiSearchTerms(context),
        found: offers.length,
        saved,
      }
    } catch (error) {
      auditLogger.warn('marketplace.jiji_browser_sync_failed', {
        phone_id: context.id,
        phone_name: context.name,
        source: 'jiji',
        sync_status: 'error',
        found_count: 0,
        saved_count: 0,
        reason:
          error instanceof Error
            ? error.message.slice(0, 240)
            : 'Failed to sync Jiji marketplace signals with local browser ingestion.',
      })
      throw error
    }
  },

  syncJijiOffersByName: async (phoneName: string): Promise<MarketplaceSyncResult | null> => {
    const phone = await findActivePhoneByName(phoneName)
    if (!phone) return null

    return marketplaceScrapingService.syncJijiOffersForPhone(phone.id)
  },

  syncAllJijiOffers: async (
    phones?: Array<{ id: number; name: string }>
  ): Promise<MarketplaceCatalogSyncSummary> => {
    const targets = phones ?? (await listActiveMarketplacePhones())

    console.log(
      `[marketplaceSync] Syncing Jiji marketplace offers for ${targets.length} active phone${targets.length === 1 ? '' : 's'}.`
    )

    const summary: MarketplaceCatalogSyncSummary = {
      processedPhones: 0,
      found: 0,
      saved: 0,
      errors: 0,
      items: [],
    }

    for (const phone of targets) {
      summary.processedPhones++

      try {
        const result = await marketplaceScrapingService.syncJijiOffersForPhone(phone.id)
        const savedCount = result.saved.length
        summary.found += result.found
        summary.saved += savedCount
        summary.items.push({
          phone_id: phone.id,
          phone_name: phone.name,
          status: savedCount > 0 ? 'updated' : 'empty',
          found: result.found,
          saved: savedCount,
        })

        console.log(
          `[marketplaceSync] Jiji ${phone.id} ${phone.name}: saved ${savedCount}/${result.found}`
        )
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message.slice(0, 180)
            : 'Unknown Jiji sync error'
        summary.errors++
        summary.items.push({
          phone_id: phone.id,
          phone_name: phone.name,
          status: 'failed',
          found: 0,
          saved: 0,
          error: message,
        })
        console.warn(`[marketplaceSync] Jiji ${phone.id} ${phone.name}: ${message}`)
      }

      await wait(CATALOG_JIJI_SYNC_DELAY_MS)
    }

    console.log(
      `[marketplaceSync] Jiji done. ${summary.saved} saved from ${summary.found} matched listing${summary.found === 1 ? '' : 's'}; ${summary.errors} error${summary.errors === 1 ? '' : 's'}.`
    )

    return summary
  },
}

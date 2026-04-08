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
import { isNameMatch, normalizeText } from '../utils/phoneNameMatching'

// ── Types ──────────────────────────────────────────────────────────────────

export interface ScrapedImage {
  source: 'jumia' | 'slot'
  image_url: string
  image_source_url: string | null
  product_name: string
}

type PhoneRow = {
  id: number
  name: string
  slug: string
}

type JumiaDetailImageResult = {
  imageUrl: string
  pageName: string
}

type ScoredImageCandidate = ScrapedImage & {
  score: number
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

const ensureDirectories = async () => {
  await fs.mkdir(PHONE_IMAGE_DIR, { recursive: true })
}

const safeText = (value: unknown): string => String(value ?? '').trim()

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
    if (brand !== token || BRAND_ALIASES[token]) {
      return brand
    }
  }

  return null
}

const isAccessoryName = (productName: string): boolean => {
  const normalized = normalizeText(productName)
  const tokens = normalized.split(' ')

  return [...ACCESSORY_TERMS].some((term) =>
    term.includes(' ')
      ? normalized.includes(term)
      : tokens.includes(term)
  )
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
  if (isAccessoryName(productName)) return false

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
  if (!isNameMatch(searchName, productName)) return false

  return true
}

const scoreCandidate = (searchName: string, productName: string): number => {
  if (!isValidPhoneCandidate(searchName, productName)) {
    return -1
  }

  const search = normalizeText(searchName)
  const result = normalizeText(productName)
  const searchTokens = tokenize(searchName)
  const resultTokens = tokenize(productName)
  const resultSet = new Set(resultTokens)

  let score = 0

  if (result === search) score += 200
  if (result.startsWith(`${search} `)) score += 120
  if (result.includes(search)) score += 40

  for (const token of searchTokens) {
    if (!resultSet.has(token)) continue
    score += /^\d+$/.test(token) ? 25 : 8
  }

  // Prefer cleaner, shorter marketplace titles once model match is satisfied.
  score -= Math.max(0, resultTokens.length - searchTokens.length) * 2

  return score
}

// ── Jumia detail page ──────────────────────────────────────────────────────

// Fetches the Jumia product detail page and extracts the best image URL.
// og:image is always the full-size product render — much better than catalog thumbnails.

const fetchJumiaDetailPageImage = async (
  productUrl: string,
  expectedPhoneName: string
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

    if (!pageName) return null

    if (!isValidPhoneCandidate(expectedPhoneName, pageName)) {
      console.log(
        `[phoneImageScrapingService] Jumia detail reject: "${pageName}"`
      )
      return null
    }

    const ogImage = $('meta[property="og:image"]').attr('content')?.trim()
    if (ogImage && ogImage.startsWith('http')) {
      return { imageUrl: ogImage, pageName }
    }

    const fallbackImage =
      $('img.img.-fw.-fh').first().attr('src')?.trim() ||
      $('img[data-src]').first().attr('data-src')?.trim()

    if (!fallbackImage) return null

    return { imageUrl: fallbackImage, pageName }
  } catch {
    return null
  }
}

// ── Jumia ──────────────────────────────────────────────────────────────────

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
        phone_name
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

export const phoneImageScrapingService = {
  fetchImageByName: async (phone_name: string): Promise<ScrapedImage | null> => {
    const jumia = await fetchImageFromJumia(phone_name)
    if (jumia) return jumia

    await sleep(500)

    const slot = await fetchImageFromSlot(phone_name)
    return slot
  },

  fetchImageByPhoneId: async (phone_id: number): Promise<ScrapedImage | null> => {
    const phone = await getPhone(phone_id)
    if (!phone) {
      console.warn(`[phoneImageScrapingService] No phone found with id ${phone_id}`)
      return null
    }
    return phoneImageScrapingService.fetchImageByName(phone.name)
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

    const scraped = await phoneImageScrapingService.fetchImageByName(phone.name)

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

  setFallbackImage,
}
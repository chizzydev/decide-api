// decide-api/src/scripts/cleanDeadPriceUrls.ts
// Strong cleanup for Jumia + Slot price URLs.
// Invalidates rows when:
// 1. URL is dead (404 / bad HTTP / empty HTML)
// 2. URL redirects to listing/search/generic page
// 3. Product page content clearly does NOT match the expected phone name
// 4. Page looks accessory-first
//
// This version is intentionally tolerant of messy marketplace spelling like:
// - Tecno -> Teccno / TTecno
// - Spark -> Sparkk
// - Pro+ -> Pro Plus
//
// Run:
// npx ts-node src/scripts/cleanDeadPriceUrls.ts

import 'dotenv/config'
import axios from 'axios'
import * as cheerio from 'cheerio'
import pool from '../config/db'

const USER_AGENTS = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:123.0) Gecko/20100101 Firefox/123.0',
]

const BRAND_TOKENS = [
  'oneplus',
  'samsung',
  'apple',
  'iphone',
  'google',
  'pixel',
  'oppo',
  'xiaomi',
  'redmi',
  'tecno',
  'infinix',
  'itel',
  'realme',
  'nokia',
]

const DANGEROUS_SUFFIXES = [
  'pro',
  'plus',
  'ultra',
  'lite',
  'fe',
  'fold',
  'flip',
  'max',
  'mini',
  'air',
  'xl',
]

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
  'shockproof',
  'bumper',
  'screen protector',
  'tool',
  'toolkit',
  'tool kit',
  'repair kit',
  'charger',
  'cable',
  'adapter',
  'earbuds',
  'earbud',
  'headset',
  'headphone',
  'power bank',
]

type StoreName = 'jumia' | 'slot'

type CheckResult =
  | { status: 'alive'; pageName: string; finalUrl: string }
  | { status: 'dead'; reason: string }
  | { status: 'redirect'; reason: string; finalUrl: string }
  | { status: 'mismatch'; reason: string; pageName: string; finalUrl: string }
  | { status: 'accessory'; reason: string; pageName: string; finalUrl: string }

const randomUA = () => USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)]

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/\+/g, ' plus ')
    .replace(/[_/()-]/g, ' ')
    .replace(/[^\w\s]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function tokenize(value: string): string[] {
  return normalizeText(value).split(' ').filter(Boolean)
}

function collapseRepeatedLetters(value: string): string {
  // teccno -> tecno, sparkk -> spark, tttecno -> ttecno
  return value.replace(/([a-z])\1+/g, '$1')
}

function canonicalizeToken(token: string): string {
  const collapsed = collapseRepeatedLetters(token)

  if (collapsed === 'iphone') return 'apple'
  if (collapsed === 'pixel') return 'google'

  if (collapsed === 'proplus') return 'plus'
  if (collapsed === 'pro+') return 'plus'

  return collapsed
}

function canonicalizeTokens(tokens: string[]): string[] {
  return tokens.map(canonicalizeToken)
}

function extractBrand(value: string): string | null {
  const tokens = canonicalizeTokens(tokenize(value))

  if (tokens.includes('apple')) return 'apple'
  if (tokens.includes('google')) return 'google'

  for (const brand of BRAND_TOKENS) {
    const canonicalBrand = canonicalizeToken(brand)
    if (tokens.includes(canonicalBrand)) return canonicalBrand
  }

  return null
}

function hasAccessoryKeyword(value: string): boolean {
  const normalized = normalizeText(value)
  return ACCESSORY_KEYWORDS.some((keyword) => normalized.includes(normalizeText(keyword)))
}

function isLikelyListingUrl(url: string, store: StoreName): boolean {
  const lower = url.toLowerCase()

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

function extractJumiaPageName(html: string): string {
  const $ = cheerio.load(html)

  const candidates = [
    $('h1.-fs20.-pts.-pbxs').first().text().trim(),
    $('h1').first().text().trim(),
    $('meta[property="og:title"]').attr('content')?.trim() ?? '',
    $('title').text().trim(),
  ].filter(Boolean)

  return candidates[0] ?? ''
}

function extractSlotPageName(html: string): string {
  const $ = cheerio.load(html)

  const candidates = [
    $('h1').first().text().trim(),
    $('meta[property="og:title"]').attr('content')?.trim() ?? '',
    $('title').text().trim(),
  ].filter(Boolean)

  return candidates[0] ?? ''
}

function getNumericTokens(tokens: string[]): string[] {
  return tokens.filter((token) => /^\d+$/.test(token))
}

function getAlphaNumericTokens(tokens: string[]): string[] {
  return tokens.filter((token) => /^[a-z]+\d+$/.test(token) || /^\d+[a-z]+$/.test(token))
}

function getImportantNonBrandTokens(tokens: string[]): string[] {
  return tokens.filter((token) => {
    if (BRAND_TOKENS.map(canonicalizeToken).includes(token)) return false
    if (/^\d+$/.test(token)) return false
    if (DANGEROUS_SUFFIXES.includes(token)) return true
    if (/^[a-z]+\d+$/.test(token) || /^\d+[a-z]+$/.test(token)) return true
    if (token === 'spark') return true
    if (token === 'camon') return true
    if (token === 'phantom') return true
    if (token === 'pova') return true
    if (token === 'hot') return true
    if (token === 'zero') return true
    if (token === 'note') return true
    if (token === 'nord') return true
    if (token === 'reno') return true
    if (token === 'galaxy') return true
    if (token === 'redmi') return true
    return false
  })
}

/**
 * Strong enough to reject:
 * - OnePlus 15 vs Redmi 15C
 * - Nord CE4 vs Nord CE4 Lite
 * - iPhone 15 vs iPhone 15 Pro Max
 *
 * Tolerant enough to accept:
 * - Tecno vs Teccno / TTecno
 * - Spark vs Sparkk
 * - Pro+ vs Pro Plus
 * - extra RAM/storage/color words
 */
function isStrongPhoneMatch(expectedName: string, pageName: string): boolean {
  const expected = normalizeText(expectedName)
  const actual = normalizeText(pageName)

  if (!expected || !actual) return false

  const expectedTokens = canonicalizeTokens(tokenize(expected))
  const actualTokens = canonicalizeTokens(tokenize(actual))

  if (expectedTokens.length === 0 || actualTokens.length === 0) return false

  const expectedBrand = extractBrand(expectedName)
  const actualBrand = extractBrand(pageName)

  if (!expectedBrand || !actualBrand || expectedBrand !== actualBrand) {
    return false
  }

  const actualTokenSet = new Set(actualTokens)

  const expectedNumbers = getNumericTokens(expectedTokens)
  for (const token of expectedNumbers) {
    if (!actualTokenSet.has(token)) {
      return false
    }
  }

  const expectedAlphaNumeric = getAlphaNumericTokens(expectedTokens)
  for (const token of expectedAlphaNumeric) {
    if (!actualTokenSet.has(token)) {
      return false
    }
  }

  for (const suffix of DANGEROUS_SUFFIXES) {
    const expectedHas = expectedTokens.includes(suffix)
    const actualHas = actualTokens.includes(suffix)

    if (expectedHas !== actualHas) {
      return false
    }
  }

  const importantTokens = getImportantNonBrandTokens(expectedTokens)
  for (const token of importantTokens) {
    if (!actualTokenSet.has(token)) {
      return false
    }
  }

  return true
}

function isAccessoryFirstListing(
  expectedPhoneName: string,
  pageName: string,
  finalUrl: string
): boolean {
  const normalizedPage = normalizeText(pageName)
  const normalizedExpected = normalizeText(expectedPhoneName)

  const hasAllowedBundleSignal = normalizedPage.includes('with charging case')

  if (hasAccessoryKeyword(pageName) || hasAccessoryKeyword(finalUrl)) {
    if (hasAllowedBundleSignal && normalizedPage.includes(normalizedExpected)) {
      return false
    }

    return true
  }

  return false
}

async function fetchPage(url: string) {
  return axios.get<string>(url, {
    headers: {
      'User-Agent': randomUA(),
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'en-NG,en;q=0.9',
      Referer: 'https://www.google.com/',
    },
    timeout: 15000,
    maxRedirects: 5,
    validateStatus: () => true,
    responseType: 'text',
  })
}

async function checkUrl(
  url: string,
  store: StoreName,
  expectedPhoneName: string
): Promise<CheckResult> {
  try {
    const response = await fetchPage(url)
    const finalUrl: string = response.request?.res?.responseUrl ?? url

    if (response.status === 404) {
      return { status: 'dead', reason: '404 page' }
    }

    if (response.status < 200 || response.status >= 300) {
      return { status: 'dead', reason: `HTTP ${response.status}` }
    }

    const html = String(response.data ?? '')

    if (!html || html.length < 500) {
      return { status: 'dead', reason: 'empty or suspicious HTML' }
    }

    if (isLikelyListingUrl(finalUrl, store)) {
      return {
        status: 'redirect',
        reason: 'redirected to listing/search page',
        finalUrl,
      }
    }

    if (store === 'slot') {
      const originalSlug = url.replace('https://slot.ng/', '').split('?')[0]
      if (!finalUrl.includes(originalSlug)) {
        return {
          status: 'redirect',
          reason: 'redirected away from expected product slug',
          finalUrl,
        }
      }
    }

    const pageName =
      store === 'jumia' ? extractJumiaPageName(html) : extractSlotPageName(html)

    if (!pageName) {
      return {
        status: 'mismatch',
        reason: 'could not extract product name from page',
        pageName: '',
        finalUrl,
      }
    }

    if (isAccessoryFirstListing(expectedPhoneName, pageName, finalUrl)) {
      return {
        status: 'accessory',
        reason: `page looks accessory-first: "${pageName}"`,
        pageName,
        finalUrl,
      }
    }

    if (!isStrongPhoneMatch(expectedPhoneName, pageName)) {
      return {
        status: 'mismatch',
        reason: `expected "${expectedPhoneName}" but page says "${pageName}"`,
        pageName,
        finalUrl,
      }
    }

    return {
      status: 'alive',
      pageName,
      finalUrl,
    }
  } catch (err) {
    const status = (err as { response?: { status?: number } })?.response?.status
    if (status === 404) {
      return { status: 'dead', reason: '404 page' }
    }

    return {
      status: 'dead',
      reason: (err as Error).message || 'network failure',
    }
  }
}

async function invalidatePrice(
  phoneId: number,
  store: StoreName,
  reason: string
): Promise<void> {
  await pool.query(
    `UPDATE prices
     SET is_valid = false,
         invalid_reason = $3,
         scraped_at = NOW()
     WHERE phone_id = $1
       AND store = $2`,
    [phoneId, store, reason]
  )
}

async function run() {
  console.log('Fetching all Jumia + Slot valid prices with URLs...\n')

  const { rows } = await pool.query<{
    phone_id: number
    phone_name: string
    store: StoreName
    url: string
  }>(`
    SELECT pr.phone_id, p.name AS phone_name, pr.store, pr.url
    FROM prices pr
    JOIN phones p ON p.id = pr.phone_id
    WHERE pr.store IN ('jumia', 'slot')
      AND pr.url IS NOT NULL
      AND pr.is_valid = true
    ORDER BY pr.store, p.name
  `)

  console.log(`Found ${rows.length} valid price URLs to check.\n`)

  let alive = 0
  let invalidated = 0

  for (const row of rows) {
    process.stdout.write(`[${row.store}] "${row.phone_name}" ... `)

    const result = await checkUrl(row.url, row.store, row.phone_name)

    if (result.status === 'alive') {
      console.log(`✅ alive (${result.pageName})`)
      alive++
    } else {
      const reason =
        result.status === 'dead'
          ? `dead_url:${result.reason}`
          : result.status === 'redirect'
            ? `redirected_url:${result.reason}`
            : result.status === 'accessory'
              ? `accessory_url:${result.reason}`
              : `mismatch_url:${result.reason}`

      await invalidatePrice(row.phone_id, row.store, reason)

      if (result.status === 'dead') {
        console.log(`❌ dead — invalidated (${result.reason})`)
      } else if (result.status === 'redirect') {
        console.log(`⚠️ redirect — invalidated (${result.finalUrl})`)
      } else if (result.status === 'accessory') {
        console.log(`🧰 accessory — invalidated (${result.reason})`)
      } else {
        console.log(`⚠️ mismatch — invalidated (${result.reason})`)
      }

      invalidated++
    }

    await sleep(900)
  }

  console.log(`\nDone. ✅ ${alive} alive  🚫 ${invalidated} invalidated`)
  await pool.end()
}

run().catch(async (err) => {
  console.error('Script failed:', err)
  try {
    await pool.end()
  } catch {}
  process.exit(1)
})
import 'dotenv/config'
import axios from 'axios'
import * as cheerio from 'cheerio'
import fs from 'node:fs/promises'
import path from 'node:path'
import pool from '../config/db'

type PhoneImageRow = {
  id: number
  name: string
  slug: string
  brand_name: string
  image_url: string | null
  manual_image_url: string | null
  image_status: string | null
  has_5g_sibling: boolean
}

type ImageCandidate = {
  title: string
  pageUrl: string
  imageUrl: string
  score: number
}

class CleanImageRateLimitError extends Error {
  constructor(public readonly url: string) {
    super(`Clean image source rate-limited the request: ${url}`)
  }
}

const PUBLIC_DIR = path.resolve(process.cwd(), '../decide-web/public')
const PHONE_IMAGE_DIR = path.join(PUBLIC_DIR, 'images', 'phones')
const FALLBACK_IMAGE_PATH = '/images/phones/placeholder.png'
const CLEAN_SOURCE_NAME = 'GSMArena'
const CLEAN_SOURCE_HOST = 'gsmarena.com'

const FORBIDDEN_SOURCE_HOSTS = [
  'jiji.ng',
  'jumia.com',
  'jumia.com.ng',
  'slot.ng',
]

const BLOCKED_LISTING_WORDS = [
  'case',
  'cover',
  'screen protector',
  'protector',
  'battery replacement',
  'replacement',
  'panel',
  'charger',
  'cable',
  'pouch',
]

const EXCLUSIVE_VARIANT_TOKENS = [
  'pro',
  'max',
  'plus',
  'ultra',
  'mini',
  'lite',
  'fe',
  'note',
  'fold',
  'flip',
]

const EXCLUSIVE_NETWORK_TOKENS = ['5g']

const BRAND_ALIASES: Record<string, string[]> = {
  apple: ['apple', 'iphone'],
  google: ['google', 'pixel'],
  samsung: ['samsung', 'galaxy'],
}

const brandAliasesFor = (phone: PhoneImageRow): string[] => {
  const brand = normalize(phone.brand_name)
  const name = normalize(phone.name)

  if (brand === 'xiaomi') {
    if (name.includes('redmi')) return ['xiaomi', 'redmi']
    if (name.includes('poco')) return ['xiaomi', 'poco']
    return ['xiaomi']
  }

  return BRAND_ALIASES[brand] ?? [brand]
}

const hasWrongXiaomiFamily = (
  phone: PhoneImageRow,
  titleTokens: Set<string>
): boolean => {
  if (normalize(phone.brand_name) !== 'xiaomi') return false

  const target = normalize(phone.name)
  const isRedmiTarget = target.includes('redmi')
  const isPocoTarget = target.includes('poco')

  if (!isRedmiTarget && titleTokens.has('redmi')) return true
  if (!isPocoTarget && titleTokens.has('poco')) return true
  if (isRedmiTarget && titleTokens.has('poco')) return true
  if (isPocoTarget && titleTokens.has('redmi')) return true

  return false
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

const getCliValue = (name: string): string | null => {
  const prefix = `--${name}=`
  const exact = `--${name}`
  const arg = process.argv.find((item) => item.startsWith(prefix))
  if (arg) return arg.slice(prefix.length)
  const index = process.argv.indexOf(exact)
  if (index >= 0) return process.argv[index + 1] ?? null
  return null
}

const shouldApply = process.argv.includes('--apply')
const localOnly = process.argv.includes('--local-only')
const limit = Number(getCliValue('limit') ?? process.env.CLEAN_IMAGE_LIMIT ?? 25)
const brandFilter = (getCliValue('brand') ?? process.env.CLEAN_IMAGE_BRAND ?? '')
  .trim()
  .toLowerCase()
const delayMs = Number(getCliValue('delay') ?? process.env.CLEAN_IMAGE_DELAY_MS ?? 1200)

const normalize = (value: string): string =>
  value
    .toLowerCase()
    .replace(/\+/g, ' plus ')
    .replace(/[^a-z0-9\s]+/g, ' ')
    .replace(/\b(\d)\s+g\b/g, '$1g')
    .replace(/\s+/g, ' ')
    .trim()

const tokenize = (value: string): string[] =>
  normalize(value)
    .split(' ')
    .filter(Boolean)

const unique = <T>(items: T[]): T[] => Array.from(new Set(items))

const meaningfulTokens = (phone: PhoneImageRow): string[] => {
  const brandTokens = new Set([
    normalize(phone.brand_name),
    ...brandAliasesFor(phone),
  ])

  return unique(
    tokenize(phone.name).filter((token) => {
      if (brandTokens.has(token)) return false
      if (token.length <= 1 && !/^\d+$/.test(token)) return false
      return true
    })
  )
}

const hasJoinedToken = (title: string, token: string, aliases: string[]): boolean =>
  aliases.some((alias) => {
    const joined = `${alias}${token}`
    const index = title.indexOf(joined)
    if (index < 0) return false
    const after = title[index + joined.length] ?? ''
    return !/[a-z0-9]/.test(after)
  })

const hasTokenInTitle = (
  title: string,
  titleTokens: Set<string>,
  token: string,
  aliases: string[]
): boolean => titleTokens.has(token) || hasJoinedToken(title, token, aliases)

const hasWrongNetworkVariant = (
  phone: PhoneImageRow,
  title: string,
  titleTokens: Set<string>,
  targetTokens: Set<string>
): boolean =>
  EXCLUSIVE_NETWORK_TOKENS.some(
    (token) =>
      phone.has_5g_sibling &&
      !targetTokens.has(token) &&
      (titleTokens.has(token) || title.includes(token))
  )


const sourceAllowed = (url: string): boolean => {
  try {
    const host = new URL(url).hostname.replace(/^www\./, '').toLowerCase()
    return !FORBIDDEN_SOURCE_HOSTS.some((forbidden) => host.endsWith(forbidden))
  } catch {
    return false
  }
}

const absoluteUrl = (url: string, baseUrl: string): string => {
  try {
    return new URL(url, baseUrl).toString()
  } catch {
    return url
  }
}

const hasLocalImage = async (imageUrl: string | null): Promise<boolean> => {
  if (!imageUrl || !imageUrl.startsWith('/images/phones/')) return false
  try {
    await fs.access(path.join(PHONE_IMAGE_DIR, path.basename(imageUrl)))
    return true
  } catch {
    return false
  }
}

const findExistingLocalAsset = async (slug: string): Promise<string | null> => {
  for (const ext of ['jpg', 'jpeg', 'png', 'webp']) {
    const filename = `${slug}.${ext}`
    try {
      await fs.access(path.join(PHONE_IMAGE_DIR, filename))
      return `/images/phones/${filename}`
    } catch {
      // Keep checking other safe image extensions.
    }
  }

  return null
}

const needsCleanImage = async (phone: PhoneImageRow): Promise<boolean> => {
  const effectiveImage = phone.manual_image_url?.trim() || phone.image_url?.trim() || ''
  if (!effectiveImage || effectiveImage === FALLBACK_IMAGE_PATH) return true
  if (effectiveImage.includes('placeholder')) return true
  if (/^https?:\/\//i.test(effectiveImage)) return true
  if (effectiveImage.startsWith('/images/phones/')) {
    return !(await hasLocalImage(effectiveImage))
  }
  return true
}

const buildSearchTerms = (phone: PhoneImageRow): string[] => {
  const name = phone.name.replace(/\+/g, ' plus ')
  const brand = phone.brand_name
  const withoutBrand = name.replace(new RegExp(`^${brand}\\s+`, 'i'), '').trim()
  return unique([name, `${brand} ${withoutBrand}`, withoutBrand].filter(Boolean))
}

const scoreCandidate = (
  phone: PhoneImageRow,
  candidateTitle: string,
  candidateUrl = ''
): number => {
  const title = normalize(candidateTitle)
  const candidateIdentity = normalize(`${candidateTitle} ${candidateUrl}`)
  const titleTokens = new Set(tokenize(candidateTitle))
  const identityTokens = new Set(tokenize(`${candidateTitle} ${candidateUrl}`))
  const brand = normalize(phone.brand_name)
  const aliases = brandAliasesFor(phone)
  const tokens = meaningfulTokens(phone)
  const targetTokens = new Set(tokens)
  const numericTokens = tokens.filter((token) => /\d/.test(token))
  const blocked = BLOCKED_LISTING_WORDS.some((word) => title.includes(word))

  if (blocked) return -100
  if (!aliases.some((alias) => title.includes(alias))) return -100
  if (hasWrongXiaomiFamily(phone, titleTokens)) return -100
  if (
    numericTokens.some(
      (token) =>
        !hasTokenInTitle(candidateIdentity, identityTokens, token, aliases)
    )
  ) {
    return -100
  }
  if (
    hasWrongNetworkVariant(
      phone,
      candidateIdentity,
      identityTokens,
      targetTokens
    )
  ) {
    return -100
  }
  if (
    EXCLUSIVE_VARIANT_TOKENS.some(
      (token) => title.split(' ').includes(token) && !targetTokens.has(token)
    )
  ) {
    return -100
  }

  let score = 20
  for (const alias of aliases) {
    if (title.includes(alias)) score += 12
  }
  for (const token of tokens) {
    if (title.includes(token)) score += /\d/.test(token) ? 18 : 8
  }
  if (title === normalize(phone.name)) score += 40
  if (title.includes(normalize(phone.name))) score += 25
  return score
}

const fetchHtml = async (url: string): Promise<string | null> => {
  const response = await axios.get<string>(url, {
    timeout: 16000,
    responseType: 'text',
    validateStatus: () => true,
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
      Accept: 'text/html,application/xhtml+xml',
    },
  })

  if (response.status === 429) {
    throw new CleanImageRateLimitError(url)
  }
  if (response.status < 200 || response.status >= 300) return null
  return response.data
}

const extractDetailImage = async (
  detailUrl: string,
  fallbackImageUrl: string
): Promise<string | null> => {
  const html = await fetchHtml(detailUrl)
  if (!html) return fallbackImageUrl || null
  const $ = cheerio.load(html)
  const image =
    $('.specs-photo-main img').attr('src') ||
    $('meta[property="og:image"]').attr('content') ||
    fallbackImageUrl
  return image ? absoluteUrl(image, detailUrl) : null
}

const findCleanImageCandidate = async (
  phone: PhoneImageRow
): Promise<ImageCandidate | null> => {
  const candidates: ImageCandidate[] = []

  for (const term of buildSearchTerms(phone)) {
    const searchUrl = `https://www.gsmarena.com/results.php3?sQuickSearch=yes&sName=${encodeURIComponent(term)}`
    const html = await fetchHtml(searchUrl)
    if (!html) continue

    const $ = cheerio.load(html)
    const cards = $('.makers li a').toArray()

    for (const card of cards) {
      const link = $(card).attr('href')
      const title = $(card).find('strong span').text().trim() || $(card).text().trim()
      const cardImage = $(card).find('img').attr('src') || ''
      if (!link || !title) continue

      const pageUrl = absoluteUrl(link, 'https://www.gsmarena.com/')
      const score = scoreCandidate(phone, title, pageUrl)
      if (score < 50) continue

      const detailImage = await extractDetailImage(
        pageUrl,
        absoluteUrl(cardImage, 'https://www.gsmarena.com/')
      )
      if (!detailImage || !sourceAllowed(detailImage)) continue

      candidates.push({ title, pageUrl, imageUrl: detailImage, score })
      await sleep(250)
    }

    if (candidates.length > 0) break
    await sleep(250)
  }

  return candidates.sort((a, b) => b.score - a.score)[0] ?? null
}

const extensionFromResponse = (
  contentType: string | undefined,
  imageUrl: string
): 'jpg' | 'png' | 'webp' => {
  if (contentType?.includes('png')) return 'png'
  if (contentType?.includes('webp')) return 'webp'
  if (contentType?.includes('jpeg') || contentType?.includes('jpg')) return 'jpg'
  const pathname = new URL(imageUrl).pathname.toLowerCase()
  if (pathname.endsWith('.png')) return 'png'
  if (pathname.endsWith('.webp')) return 'webp'
  return 'jpg'
}

const downloadImage = async (
  slug: string,
  imageUrl: string
): Promise<string | null> => {
  const response = await axios.get<ArrayBuffer>(imageUrl, {
    timeout: 20000,
    responseType: 'arraybuffer',
    validateStatus: () => true,
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
      Accept: 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8',
    },
  })

  const contentType = String(response.headers['content-type'] ?? '')
  if (
    response.status < 200 ||
    response.status >= 300 ||
    !contentType.startsWith('image/')
  ) {
    return null
  }

  await fs.mkdir(PHONE_IMAGE_DIR, { recursive: true })
  const ext = extensionFromResponse(contentType, imageUrl)
  const filename = `${slug}.${ext}`
  const targetPath = path.join(PHONE_IMAGE_DIR, filename)
  await fs.writeFile(targetPath, Buffer.from(response.data))
  return `/images/phones/${filename}`
}

const updatePhoneImage = async (
  phone: PhoneImageRow,
  publicPath: string,
  candidate: ImageCandidate | null
) => {
  const note = candidate
    ? `Clean catalog image sourced from ${CLEAN_SOURCE_NAME}; avoids Jiji, Jumia, and Slot.`
    : 'Clean catalog image adopted from the local catalog asset folder; avoids Jiji, Jumia, and Slot.'

  await pool.query(
    `UPDATE phones
     SET image_url = $1,
         manual_image_url = $1,
         manual_image_note = $2,
         image_status = 'resolved',
         image_source = 'manual',
         image_source_url = $3,
         updated_at = NOW()
     WHERE id = $4`,
    [
      publicPath,
      note,
      candidate?.pageUrl ?? null,
      phone.id,
    ]
  )
}

const getCandidatePhones = async (): Promise<PhoneImageRow[]> => {
  const result = await pool.query<PhoneImageRow>(
    `SELECT
       p.id,
       p.name,
       p.slug,
       b.name AS brand_name,
       p.image_url,
       p.manual_image_url,
       p.image_status,
       EXISTS (
         SELECT 1
         FROM phones sibling
         WHERE sibling.is_active = true
           AND sibling.brand_id = p.brand_id
           AND sibling.id <> p.id
           AND LOWER(sibling.name) = LOWER(p.name || ' 5G')
       ) AS has_5g_sibling
     FROM phones p
     JOIN brands b ON b.id = p.brand_id
     WHERE p.is_active = true
       AND ($1 = '' OR LOWER(b.name) = $1)
     ORDER BY b.name ASC, p.name ASC`,
    [brandFilter]
  )

  const missing: PhoneImageRow[] = []
  for (const phone of result.rows) {
    if (await needsCleanImage(phone)) missing.push(phone)
  }
  return missing
}

const main = async () => {
  console.log(
    `[clean-images] Source policy: ${CLEAN_SOURCE_HOST}; forbidden: ${FORBIDDEN_SOURCE_HOSTS.join(', ')}`
  )
  console.log(
    `[clean-images] Mode: ${shouldApply ? 'APPLY' : 'DRY RUN'}; limit=${limit}; brand=${brandFilter || 'all'}; localOnly=${localOnly}`
  )

  const phones = (await getCandidatePhones()).slice(0, limit)
  console.log(`[clean-images] Phones needing clean images in this run: ${phones.length}`)

  let saved = 0
  let skipped = 0
  let failed = 0
  let stoppedByRateLimit = false

  for (const phone of phones) {
    try {
      console.log(`\n[clean-images] ${phone.name}`)
      const localAsset = await findExistingLocalAsset(phone.slug)
      if (localAsset) {
        console.log(`  local asset: ${localAsset}`)
        if (shouldApply) {
          await updatePhoneImage(phone, localAsset, null)
          saved += 1
          console.log(`  linked: ${localAsset}`)
        } else {
          skipped += 1
        }
        continue
      }

      if (localOnly) {
        skipped += 1
        console.log('  skipped: no exact local asset')
        continue
      }

      const candidate = await findCleanImageCandidate(phone)
      if (!candidate) {
        skipped += 1
        console.log('  no safe candidate found')
        await sleep(delayMs)
        continue
      }

      console.log(
        `  candidate: ${candidate.title} (${candidate.score}) ${candidate.pageUrl}`
      )

      if (!shouldApply) {
        skipped += 1
        await sleep(delayMs)
        continue
      }

      const publicPath = await downloadImage(phone.slug, candidate.imageUrl)
      if (!publicPath) {
        failed += 1
        console.log('  failed to download image')
        await sleep(delayMs)
        continue
      }

      await updatePhoneImage(phone, publicPath, candidate)
      saved += 1
      console.log(`  saved: ${publicPath}`)
      await sleep(delayMs)
    } catch (error) {
      if (error instanceof CleanImageRateLimitError) {
        stoppedByRateLimit = true
        console.log(
          `  stopped: ${CLEAN_SOURCE_NAME} is rate-limiting requests. Wait and rerun this script later.`
        )
        break
      }

      failed += 1
      const message = error instanceof Error ? error.message : String(error)
      console.log(`  failed: ${message}`)
      await sleep(delayMs)
    }
  }

  console.log(
    `\n[clean-images] complete saved=${saved} skipped=${skipped} failed=${failed}`
  )
  if (stoppedByRateLimit) {
    console.log(
      '[clean-images] stopped early to avoid unsafe guessing while the clean source is rate-limiting.'
    )
  }
}

main()
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(async () => {
    await pool.end()
  })

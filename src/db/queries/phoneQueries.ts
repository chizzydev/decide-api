// decide-api/src/db/queries/phoneQueries.ts

import pool from '../../config/db'
import { Phone, PhoneWithBrand, PhoneDetail, PhoneFilters } from '../../types'

const PHONE_PLACEHOLDER_IMAGE = '/images/phones/placeholder.png'

const LOWEST_VALID_PRICE_SQL = `
  (
    SELECT MIN(pr.price_ngn)
    FROM prices pr
    WHERE pr.phone_id = p.id
      AND pr.price_ngn > 0
      AND pr.is_valid = true
      AND pr.store IN ('jumia', 'slot')
  )
`

export interface PhoneListRow extends PhoneWithBrand {
  prices: Array<{
    store: 'jumia' | 'slot'
    price_ngn: number
    url: string | null
    in_stock: boolean
    scraped_at: Date
  }>
  tags: string[]
  average_rating: number
  review_count: number
}

export interface PhoneSlugMatch {
  id: number
  name: string
  slug: string
  brand_name: string
}

export interface PhoneSlugCandidate extends PhoneSlugMatch {
  score: number
}

export type PhoneResolutionResult =
  | {
      status: 'resolved'
      match: PhoneSlugMatch
      candidates: PhoneSlugCandidate[]
    }
  | {
      status: 'ambiguous'
      query: string
      candidates: PhoneSlugCandidate[]
    }
  | {
      status: 'not_found'
      query: string
      candidates: []
    }

const normalizePhoneSearch = (value: string): string =>
  value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s+]+/g, ' ')
    .replace(/\+/g, ' plus ')
    .replace(/\b(\d)\s+g\b/g, '$1g')
    .replace(/\bpro max\b/g, 'promax')
    .replace(/\s+/g, ' ')
    .trim()

const TYPO_MAP: Record<string, string> = {
  samung: 'samsung',
  samsng: 'samsung',
  iphne: 'iphone',
  iphon: 'iphone',
  appl: 'apple',
  redmii: 'redmi',
  xiomi: 'xiaomi',
  googl: 'google',
  pixl: 'pixel',
  onepluss: 'oneplus',
  tecnoo: 'tecno',
  infinixx: 'infinix',
  iteel: 'itel',
  relme: 'realme',
}

const VARIANT_TOKENS = new Set([
  'note',
  'pro',
  'promax',
  'plus',
  'ultra',
  'max',
  'mini',
  'fe',
  'lite',
  'turbo',
  'play',
  'power',
  'prime',
  'core',
  '5g',
  '4g',
  'c',
])

const BRAND_ALIAS_GROUPS: string[][] = [
  ['apple', 'iphone'],
  ['samsung', 'galaxy'],
  ['xiaomi', 'redmi'],
  ['google', 'pixel'],
]

const normalizeResolverInput = (value: string): string => {
  let normalized = normalizePhoneSearch(value)

  Object.entries(TYPO_MAP).forEach(([wrong, correct]) => {
    normalized = normalized.replace(new RegExp(`\\b${wrong}\\b`, 'g'), correct)
  })

  return normalized.replace(/\s+/g, ' ').trim()
}

const tokenizePhoneSearch = (value: string): string[] =>
  normalizeResolverInput(value)
    .split(/\s+/)
    .filter(Boolean)

const expandAliasTokens = (tokens: string[]): string[] => {
  const expanded = new Set(tokens)

  for (const group of BRAND_ALIAS_GROUPS) {
    const hasAny = group.some((token) => expanded.has(token))
    if (hasAny) {
      group.forEach((token) => expanded.add(token))
    }
  }

  return Array.from(expanded)
}

const isImportantToken = (token: string): boolean =>
  /\d/.test(token) || VARIANT_TOKENS.has(token)

const buildCandidateSearchText = (phone: PhoneSlugMatch): string => {
  const brand = normalizeResolverInput(phone.brand_name)
  const name = normalizeResolverInput(phone.name)
  const slug = normalizeResolverInput(phone.slug.replace(/-/g, ' '))

  return `${brand} ${name} ${slug}`.replace(/\s+/g, ' ').trim()
}

const scorePhoneSlugCandidate = (
  phone: PhoneSlugMatch,
  queryNormalized: string,
  queryTokens: string[]
): number => {
  const queryCompact = queryNormalized.replace(/\s+/g, '')
  const queryExpanded = expandAliasTokens(queryTokens)

  const candidateText = buildCandidateSearchText(phone)
  const candidateCompact = candidateText.replace(/\s+/g, '')
  const candidateTokens = expandAliasTokens(candidateText.split(/\s+/).filter(Boolean))
  const candidateTokenSet = new Set(candidateTokens)

  let score = 0

  if (candidateText === queryNormalized) score += 220
  if (normalizeResolverInput(phone.slug.replace(/-/g, ' ')) === queryNormalized) score += 210
  if (candidateCompact === queryCompact) score += 190

  if (candidateText.includes(queryNormalized)) score += 50
  if (queryNormalized.includes(normalizeResolverInput(phone.name))) score += 30

  for (const token of queryExpanded) {
    if (candidateTokenSet.has(token)) {
      score += isImportantToken(token) ? 35 : 18
    } else {
      score -= isImportantToken(token) ? 55 : 10
    }
  }

  for (const token of candidateTokenSet) {
    if (isImportantToken(token) && !queryExpanded.includes(token)) {
      score -= 14
    }
  }

  score -= Math.max(0, candidateTokens.length - queryExpanded.length) * 2

  return score
}

const rankPhoneSlugCandidates = (
  phones: PhoneSlugMatch[],
  queryNormalized: string,
  queryTokens: string[]
): PhoneSlugCandidate[] => {
  return phones
    .map((row) => ({
      ...row,
      score: scorePhoneSlugCandidate(row, queryNormalized, queryTokens),
    }))
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score
      if (a.name.length !== b.name.length) {
        return a.name.length - b.name.length
      }
      return a.id - b.id
    })
}

const buildPhoneResolutionResult = (
  rawName: string,
  ranked: PhoneSlugCandidate[]
): PhoneResolutionResult => {
  const best = ranked[0]
  const second = ranked[1]

  if (!best || best.score < 40) {
    return {
      status: 'not_found',
      query: rawName,
      candidates: [],
    }
  }

  if (!second) {
    return {
      status: 'resolved',
      match: best,
      candidates: ranked.slice(0, 5),
    }
  }

  const scoreGap = best.score - second.score

  if (best.score >= 90 && scoreGap >= 5) {
    return {
      status: 'resolved',
      match: best,
      candidates: ranked.slice(0, 5),
    }
  }

  if (best.score >= 70 && scoreGap >= 10) {
    return {
      status: 'resolved',
      match: best,
      candidates: ranked.slice(0, 5),
    }
  }

  return {
    status: 'ambiguous',
    query: rawName,
    candidates: ranked.slice(0, 5),
  }
}

export const phoneQueries = {
  findAll: async (filters: PhoneFilters): Promise<PhoneListRow[]> => {
    const conditions: string[] = ['p.is_active = true']
    const values: (string | number | boolean)[] = []
    let paramIndex = 1

    if (filters.os_type) {
      conditions.push(`p.os_type = $${paramIndex++}`)
      values.push(filters.os_type)
    }

    if (filters.brand_slug) {
      conditions.push(`b.slug = $${paramIndex++}`)
      values.push(filters.brand_slug)
    }

    if (filters.min_price !== undefined) {
      conditions.push(`${LOWEST_VALID_PRICE_SQL} >= $${paramIndex++}`)
      values.push(filters.min_price)
    }

    if (filters.max_price !== undefined) {
      conditions.push(`${LOWEST_VALID_PRICE_SQL} <= $${paramIndex++}`)
      values.push(filters.max_price)
    }

    if (filters.search) {
      conditions.push(`(p.name ILIKE $${paramIndex} OR b.name ILIKE $${paramIndex})`)
      values.push(`%${filters.search}%`)
      paramIndex += 1
    }

    if (filters.is_featured !== undefined) {
      conditions.push(`p.is_featured = $${paramIndex++}`)
      values.push(filters.is_featured)

      if (filters.is_featured === true) {
        conditions.push(`EXISTS (
          SELECT 1
          FROM prices pr
          WHERE pr.phone_id = p.id
            AND pr.price_ngn > 0
            AND pr.is_valid = true
            AND pr.in_stock = true
            AND pr.store IN ('jumia', 'slot')
        )`)
      }
    }

    const limit = filters.limit ?? 20
    const offset = filters.offset ?? 0
    values.push(limit)
    values.push(offset)

    const result = await pool.query<PhoneListRow>(
  `SELECT
     p.*,
     p.updated_at,
     CASE
       WHEN p.image_status = 'resolved' AND p.image_url IS NOT NULL AND p.image_url <> '' THEN p.image_url
       WHEN p.image_status = 'fallback'  AND p.image_url IS NOT NULL AND p.image_url <> '' THEN p.image_url
       ELSE '${PHONE_PLACEHOLDER_IMAGE}'
     END AS image_url,
     b.name AS brand_name,
     b.logo_url AS brand_logo_url,
     COALESCE((
       SELECT json_agg(latest_prices)
       FROM (
         SELECT DISTINCT ON (pr.store) pr.store, pr.price_ngn, pr.url, pr.in_stock, pr.scraped_at
         FROM prices pr
         WHERE pr.phone_id = p.id
           AND pr.price_ngn > 0
           AND pr.is_valid = true
           AND pr.store IN ('jumia', 'slot')
         ORDER BY pr.store, pr.scraped_at DESC
       ) AS latest_prices
     ), '[]'::json) AS prices,
     COALESCE((
       SELECT json_agg(pt.tag ORDER BY pt.tag ASC)
       FROM phone_tags pt
       WHERE pt.phone_id = p.id
     ), '[]'::json) AS tags,
     COALESCE((
       SELECT ROUND(AVG(r.rating)::numeric, 1)
       FROM reviews r
       WHERE r.phone_id = p.id AND r.status = 'approved' AND r.is_flagged = false
     ), 0)::float AS average_rating,
     COALESCE((
       SELECT COUNT(*)
       FROM reviews r
       WHERE r.phone_id = p.id AND r.status = 'approved' AND r.is_flagged = false
     ), 0)::int AS review_count
   FROM phones p
   JOIN brands b ON b.id = p.brand_id
   WHERE ${conditions.join(' AND ')}
   ORDER BY p.is_featured DESC, p.name ASC
   LIMIT $${paramIndex++} OFFSET $${paramIndex}`,
  values
)
    return result.rows
  },

  findById: async (id: number): Promise<Phone | null> => {
    const result = await pool.query<Phone>(
      `SELECT * FROM phones WHERE id = $1 AND is_active = true`,
      [id]
    )
    return result.rows[0] ?? null
  },

  findBySlug: async (slug: string): Promise<PhoneDetail | null> => {
    const phoneResult = await pool.query<PhoneWithBrand>(
  `SELECT
     p.*,
     p.updated_at,
     CASE
       WHEN p.image_status = 'resolved' AND p.image_url IS NOT NULL AND p.image_url <> '' THEN p.image_url
       WHEN p.image_status = 'fallback'  AND p.image_url IS NOT NULL AND p.image_url <> '' THEN p.image_url
       ELSE '${PHONE_PLACEHOLDER_IMAGE}'
     END AS image_url,
     b.name AS brand_name,
     b.logo_url AS brand_logo_url
   FROM phones p
   JOIN brands b ON b.id = p.brand_id
   WHERE p.slug = $1 AND p.is_active = true`,
  [slug]
)

    const phone = phoneResult.rows[0]
    if (!phone) return null

    const pricesResult = await pool.query(
      `SELECT DISTINCT ON (store) id, phone_id, store, price_ngn, url, in_stock, scraped_at
       FROM prices
       WHERE phone_id = $1
         AND price_ngn > 0
         AND is_valid = true
         AND store IN ('jumia', 'slot')
       ORDER BY store, scraped_at DESC`,
      [phone.id]
    )

    const tagsResult = await pool.query<{ tag: string }>(
      `SELECT tag
       FROM phone_tags
       WHERE phone_id = $1
       ORDER BY tag ASC`,
      [phone.id]
    )

    return {
      ...phone,
      prices: pricesResult.rows,
      tags: tagsResult.rows.map((r) => r.tag),
    }
  },

  resolvePhoneMatch: async (rawName: string): Promise<PhoneResolutionResult> => {
    const queryNormalized = normalizeResolverInput(rawName)
    if (!queryNormalized) {
      return {
        status: 'not_found',
        query: rawName,
        candidates: [],
      }
    }

    const queryTokens = tokenizePhoneSearch(queryNormalized)
    if (queryTokens.length === 0) {
      return {
        status: 'not_found',
        query: rawName,
        candidates: [],
      }
    }

    const result = await pool.query<PhoneSlugMatch>(
      `SELECT
         p.id,
         p.name,
         p.slug,
         b.name AS brand_name
       FROM phones p
       JOIN brands b ON b.id = p.brand_id
       WHERE p.is_active = true`
    )

    if (result.rows.length === 0) {
      return {
        status: 'not_found',
        query: rawName,
        candidates: [],
      }
    }

    const ranked = rankPhoneSlugCandidates(
      result.rows,
      queryNormalized,
      queryTokens
    )

    return buildPhoneResolutionResult(rawName, ranked)
  },

  findBestSlugMatch: async (rawName: string): Promise<PhoneSlugMatch | null> => {
    const resolution = await phoneQueries.resolvePhoneMatch(rawName)

    if (resolution.status !== 'resolved') {
      return null
    }

    return resolution.match
  },

  findForRecommendation: async (
    os_type: 'android' | 'ios' | 'any',
    budget_max: number,
    brand_slug?: string,
    budget_min?: number
  ): Promise<PhoneWithBrand[]> => {
    const conditions = [
      'p.is_active = true',
      `EXISTS (
        SELECT 1
        FROM prices pr
        WHERE pr.phone_id = p.id
          AND pr.price_ngn > 0
          AND pr.is_valid = true
          AND pr.store IN ('jumia', 'slot')
      )`,
      `${LOWEST_VALID_PRICE_SQL} <= $1`,
    ]

    const values: (string | number)[] = [budget_max]
    let paramIndex = 2

    if (os_type !== 'any') {
      conditions.push(`p.os_type = $${paramIndex++}`)
      values.push(os_type)
    }

    if (brand_slug && brand_slug !== 'any') {
      conditions.push(`b.slug = $${paramIndex++}`)
      values.push(brand_slug)
    }

    if (budget_min !== undefined && budget_min > 0) {
      conditions.push(`${LOWEST_VALID_PRICE_SQL} >= $${paramIndex++}`)
      values.push(budget_min)
    }

    const result = await pool.query<PhoneWithBrand>(
      `SELECT
         p.*,
         CASE
           WHEN p.image_status = 'resolved' AND p.image_url IS NOT NULL AND p.image_url <> '' THEN p.image_url
           WHEN p.image_status = 'fallback'  AND p.image_url IS NOT NULL AND p.image_url <> '' THEN p.image_url
           ELSE '${PHONE_PLACEHOLDER_IMAGE}'
         END AS image_url,
         b.name AS brand_name,
         b.logo_url AS brand_logo_url
       FROM phones p
       JOIN brands b ON b.id = p.brand_id
       WHERE ${conditions.join(' AND ')}`,
      values
    )

    return result.rows
  },

  findClosestForRecommendation: async (
    os_type: 'android' | 'ios' | 'any',
    budget_floor: number,
    brand_slug?: string,
    limit = 5
  ): Promise<PhoneWithBrand[]> => {
    const conditions = [
      'p.is_active = true',
      `EXISTS (
        SELECT 1
        FROM prices pr
        WHERE pr.phone_id = p.id
          AND pr.price_ngn > 0
          AND pr.is_valid = true
          AND pr.store IN ('jumia', 'slot')
      )`,
      `${LOWEST_VALID_PRICE_SQL} > $1`,
    ]

    const values: (string | number)[] = [Math.max(0, budget_floor)]
    let paramIndex = 2

    if (os_type !== 'any') {
      conditions.push(`p.os_type = $${paramIndex++}`)
      values.push(os_type)
    }

    if (brand_slug && brand_slug !== 'any') {
      conditions.push(`b.slug = $${paramIndex++}`)
      values.push(brand_slug)
    }

    values.push(limit)

    const result = await pool.query<PhoneWithBrand>(
      `SELECT
         p.*,
         CASE
           WHEN p.image_status = 'resolved' AND p.image_url IS NOT NULL AND p.image_url <> '' THEN p.image_url
           WHEN p.image_status = 'fallback'  AND p.image_url IS NOT NULL AND p.image_url <> '' THEN p.image_url
           ELSE '${PHONE_PLACEHOLDER_IMAGE}'
         END AS image_url,
         b.name AS brand_name,
         b.logo_url AS brand_logo_url
       FROM phones p
       JOIN brands b ON b.id = p.brand_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY ${LOWEST_VALID_PRICE_SQL} ASC, p.name ASC
       LIMIT $${paramIndex}`,
      values
    )

    return result.rows
  },

  getLowestValidPrice: async (phoneId: number): Promise<number | null> => {
    const result = await pool.query<{ lowest_price: string | null }>(
      `SELECT MIN(price_ngn)::text AS lowest_price
       FROM prices
       WHERE phone_id = $1
         AND price_ngn > 0
         AND is_valid = true
         AND store IN ('jumia', 'slot')`,
      [phoneId]
    )

    const raw = result.rows[0]?.lowest_price
    return raw != null ? Number(raw) : null
  },

  findBySourceId: async (source_id: string): Promise<Phone | null> => {
    const result = await pool.query<Phone>(
      `SELECT * FROM phones WHERE source_id = $1`,
      [source_id]
    )
    return result.rows[0] ?? null
  },

  setFeatured: async (id: number, is_featured: boolean): Promise<boolean> => {
    const result = await pool.query(
      `UPDATE phones SET is_featured = $1 WHERE id = $2`,
      [is_featured, id]
    )
    return (result.rowCount ?? 0) > 0
  },

  updatePhone: async (id: number, fields: Record<string, unknown>): Promise<boolean> => {
    const keys = Object.keys(fields)
    const values = Object.values(fields)
    if (keys.length === 0) return false

    const setClauses = keys.map((k, i) => `${k} = $${i + 1}`).join(', ')
    const result = await pool.query(
      `UPDATE phones SET ${setClauses}, updated_at = NOW() WHERE id = $${keys.length + 1}`,
      [...values, id]
    )
    return (result.rowCount ?? 0) > 0
  },

  getAllForAdmin: async (): Promise<Array<{
    id: number
    name: string
    slug: string
    brand_name: string
    is_featured: boolean
    is_active: boolean
  }>> => {
    const result = await pool.query(
      `SELECT p.id, p.name, p.slug, b.name AS brand_name, p.is_featured, p.is_active
       FROM phones p
       JOIN brands b ON b.id = p.brand_id
       ORDER BY p.name ASC`
    )
    return result.rows
  },
}
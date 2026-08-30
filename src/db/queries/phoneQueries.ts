// decide-api/src/db/queries/phoneQueries.ts

import pool from '../../config/db'
import { publicReadConfig } from '../../config/publicRead'
import { Phone, PhoneWithBrand, PhoneDetail, PhoneFilters } from '../../types'
import { normalizeMojibake } from '../../utils/textEncoding'
import { coalesceInFlight } from '../../utils/coalesceInFlight'

const PHONE_PLACEHOLDER_IMAGE = '/images/phones/placeholder.png'

const EFFECTIVE_IMAGE_SQL = `
  CASE
    WHEN p.manual_image_url IS NOT NULL AND BTRIM(p.manual_image_url) <> '' THEN p.manual_image_url
    WHEN p.image_status = 'resolved' AND p.image_url IS NOT NULL AND p.image_url <> '' THEN p.image_url
    WHEN p.image_status = 'fallback'  AND p.image_url IS NOT NULL AND p.image_url <> '' THEN p.image_url
    ELSE '${PHONE_PLACEHOLDER_IMAGE}'
  END
`

const buildCurrentStoreOffersSql = (phoneIdExpression: string): string => `
  SELECT DISTINCT ON (latest_variant_prices.store)
    latest_variant_prices.store,
    latest_variant_prices.price_ngn,
    latest_variant_prices.url,
    latest_variant_prices.in_stock,
    latest_variant_prices.scraped_at,
    latest_variant_prices.variant_id,
    latest_variant_prices.variant_label,
    latest_variant_prices.variant_ram_gb,
    latest_variant_prices.variant_storage_gb
  FROM (
    SELECT DISTINCT ON (pr.store, COALESCE(pr.variant_id, -1))
      pr.store,
      pr.price_ngn,
      pr.url,
      pr.in_stock,
      pr.scraped_at,
      pr.variant_id,
      pv.label AS variant_label,
      pv.ram_gb AS variant_ram_gb,
      pv.storage_gb AS variant_storage_gb
    FROM prices pr
    LEFT JOIN phone_variants pv ON pv.id = pr.variant_id
    WHERE pr.phone_id = ${phoneIdExpression}
      AND pr.price_ngn > 0
      AND pr.is_valid = true
      AND pr.store IN ('jumia', 'slot')
    ORDER BY
      pr.store,
      COALESCE(pr.variant_id, -1),
      pr.scraped_at DESC,
      pr.price_ngn ASC
  ) AS latest_variant_prices
  ORDER BY
    latest_variant_prices.store,
    latest_variant_prices.in_stock DESC,
    latest_variant_prices.price_ngn ASC,
    latest_variant_prices.scraped_at DESC
`

const LOWEST_VALID_PRICE_SQL = `
  (
    SELECT MIN(current_store_offers.price_ngn)
    FROM (
      ${buildCurrentStoreOffersSql('p.id')}
    ) AS current_store_offers
  )
`

export interface PhoneListRow extends PhoneWithBrand {
  prices: Array<{
    store: 'jumia' | 'slot'
    price_ngn: number
    url: string | null
    in_stock: boolean
    scraped_at: Date
    variant_id: number | null
    variant_label: string | null
    variant_ram_gb: number | null
    variant_storage_gb: number | null
  }>
  tags: string[]
  average_rating: number
  review_count: number
  marketplace_signal_count: number
}

export interface CurrentStoreOfferRow {
  phone_id: number
  store: 'jumia' | 'slot'
  price_ngn: number
  url: string | null
  in_stock: boolean
  scraped_at: Date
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

export interface AdminPhoneConflictRow {
  id: number
  name: string
  slug: string | null
  brand_id: number
  brand_name: string
  is_active: boolean
}

export interface AdminMarketplaceCandidateRow {
  id: number
  name: string
  slug: string
  brand_name: string
  brand_slug: string
  trusted_store_count: number
  has_jumia: boolean
  has_slot: boolean
  lowest_trusted_price: number | null
  marketplace_signal_count: number
  last_marketplace_sync_at: string | null
  last_marketplace_sync_status: 'success' | 'error' | null
  last_marketplace_sync_saved_count: number | null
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

const normalizePhoneAdminIdentity = (value: string): string =>
  value.trim().replace(/\s+/g, ' ')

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

const UPSCALE_VARIANT_TOKENS = new Set([
  'pro',
  'promax',
  'plus',
  'ultra',
  'max',
  'fe',
  'lite',
  'turbo',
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

const isModelNumberToken = (token: string): boolean => /\d/.test(token)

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

  const candidateName = normalizeResolverInput(phone.name)
  const candidateSlug = normalizeResolverInput(phone.slug.replace(/-/g, ' '))
  const candidateNameCompact = candidateName.replace(/\s+/g, '')
  const candidateSlugCompact = candidateSlug.replace(/\s+/g, '')
  const candidateText = buildCandidateSearchText(phone)
  const candidateCompact = candidateText.replace(/\s+/g, '')
  const candidateTokens = expandAliasTokens(candidateText.split(/\s+/).filter(Boolean))
  const candidateTokenSet = new Set(candidateTokens)

  let score = 0

  if (candidateText === queryNormalized) score += 220
  if (candidateName === queryNormalized) score += 230
  if (candidateSlug === queryNormalized) score += 220
  if (candidateNameCompact === queryCompact) score += 205
  if (candidateSlugCompact === queryCompact) score += 200
  if (candidateCompact === queryCompact) score += 190

  if (candidateNameCompact.startsWith(queryCompact)) score += 70
  if (candidateSlugCompact.startsWith(queryCompact)) score += 65
  if (candidateCompact.includes(queryCompact)) score += 45
  if (candidateText.includes(queryNormalized)) score += 50
  if (queryNormalized.includes(candidateName)) score += 30

  for (const token of queryExpanded) {
    if (candidateTokenSet.has(token)) {
      score += isModelNumberToken(token) ? 85 : isImportantToken(token) ? 35 : 18
    } else {
      score -= isModelNumberToken(token) ? 75 : isImportantToken(token) ? 55 : 10
    }
  }

  for (const token of candidateTokenSet) {
    if (isImportantToken(token) && !queryExpanded.includes(token)) {
      score -= UPSCALE_VARIANT_TOKENS.has(token) ? 30 : 14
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
    const conditions: string[] = ['p.is_active = true', 'b.is_active = true']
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
     ${EFFECTIVE_IMAGE_SQL} AS image_url,
     b.name AS brand_name,
     b.logo_url AS brand_logo_url,
     COALESCE(marketplace_summary.marketplace_signal_count, 0)::int AS marketplace_signal_count,
     COALESCE((
       SELECT json_agg(
         current_store_offers
         ORDER BY
           current_store_offers.in_stock DESC,
           current_store_offers.price_ngn ASC,
           current_store_offers.store ASC
       )
       FROM (
         ${buildCurrentStoreOffersSql('p.id')}
       ) AS current_store_offers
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
   LEFT JOIN LATERAL (
     SELECT COUNT(*)::int AS marketplace_signal_count
     FROM marketplace_offers mo
     WHERE mo.phone_id = p.id
       AND mo.source = 'jiji'
       AND mo.is_active = true
   ) AS marketplace_summary ON TRUE
   WHERE ${conditions.join(' AND ')}
   ORDER BY
     p.is_featured DESC,
     CASE WHEN p.is_featured THEN p.showcase_priority ELSE 0 END DESC,
     p.name ASC
   LIMIT $${paramIndex++} OFFSET $${paramIndex}`,
  values
)
    return normalizeMojibake(result.rows)
  },

  findById: async (id: number): Promise<Phone | null> => {
    const result = await pool.query<Phone>(
      `SELECT p.*
       FROM phones p
       JOIN brands b ON b.id = p.brand_id
       WHERE p.id = $1
         AND p.is_active = true
         AND b.is_active = true`,
      [id]
    )
    return normalizeMojibake(result.rows[0] ?? null)
  },

  findBySlug: coalesceInFlight((slug: string) => slug, async (
    slug: string
  ): Promise<PhoneDetail | null> => {
    const phoneResult = await pool.query<PhoneWithBrand>(publicReadConfig({
      text: `SELECT
         p.*,
         p.updated_at,
         ${EFFECTIVE_IMAGE_SQL} AS image_url,
         b.name AS brand_name,
         b.logo_url AS brand_logo_url
       FROM phones p
       JOIN brands b ON b.id = p.brand_id
       WHERE p.slug = $1
         AND p.is_active = true
         AND b.is_active = true`,
      values: [slug],
    }))

    const phone = phoneResult.rows[0]
    if (!phone) return null

    const pricesResult = await pool.query(publicReadConfig({
      text: `SELECT *
       FROM (
         ${buildCurrentStoreOffersSql('$1')}
       ) AS current_store_offers
       ORDER BY
         current_store_offers.in_stock DESC,
         current_store_offers.price_ngn ASC,
         current_store_offers.store ASC`,
      values: [phone.id],
    }))

    const variantsResult = await pool.query(publicReadConfig({
      text: `SELECT
         pv.id,
         pv.phone_id,
         pv.label,
         pv.ram_gb,
         pv.storage_gb,
         pv.is_default,
         pv.is_active,
         COALESCE((
           SELECT json_agg(variant_prices)
           FROM (
             SELECT DISTINCT ON (pr.store)
               pr.store,
               pr.price_ngn,
               pr.url,
               pr.in_stock,
               pr.scraped_at,
               pr.variant_id,
               pv.label AS variant_label,
               pv.ram_gb AS variant_ram_gb,
               pv.storage_gb AS variant_storage_gb
             FROM prices pr
             WHERE pr.phone_id = pv.phone_id
               AND pr.variant_id = pv.id
               AND pr.price_ngn > 0
               AND pr.is_valid = true
               AND pr.store IN ('jumia', 'slot')
             ORDER BY pr.store, pr.scraped_at DESC
           ) AS variant_prices
         ), '[]'::json) AS prices
       FROM phone_variants pv
       WHERE pv.phone_id = $1
         AND pv.is_active = true
       ORDER BY
         pv.is_default DESC,
         pv.storage_gb NULLS LAST,
         pv.ram_gb NULLS LAST,
         pv.id ASC`,
      values: [phone.id],
    }))

    const tagsResult = await pool.query<{ tag: string }>(publicReadConfig({
      text: `SELECT tag
       FROM phone_tags
       WHERE phone_id = $1
       ORDER BY tag ASC`,
      values: [phone.id],
    }))

    return normalizeMojibake({
      ...phone,
      prices: pricesResult.rows,
      variants: variantsResult.rows,
      tags: tagsResult.rows.map((r) => r.tag),
    })
  }),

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
       WHERE p.is_active = true
         AND b.is_active = true`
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
      'b.is_active = true',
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
         ${EFFECTIVE_IMAGE_SQL} AS image_url,
         b.name AS brand_name,
         b.logo_url AS brand_logo_url
       FROM phones p
       JOIN brands b ON b.id = p.brand_id
       WHERE ${conditions.join(' AND ')}`,
      values
    )

    return normalizeMojibake(result.rows)
  },

  findClosestForRecommendation: async (
    os_type: 'android' | 'ios' | 'any',
    budget_floor: number,
    brand_slug?: string,
    limit = 5
  ): Promise<PhoneWithBrand[]> => {
    const conditions = [
      'p.is_active = true',
      'b.is_active = true',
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
         ${EFFECTIVE_IMAGE_SQL} AS image_url,
         b.name AS brand_name,
         b.logo_url AS brand_logo_url
       FROM phones p
       JOIN brands b ON b.id = p.brand_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY ${LOWEST_VALID_PRICE_SQL} ASC, p.name ASC
       LIMIT $${paramIndex}`,
      values
    )

    return normalizeMojibake(result.rows)
  },

  getLowestValidPrice: async (phoneId: number): Promise<number | null> => {
    const result = await pool.query<{ lowest_price: string | null }>(
      `SELECT MIN(current_store_offers.price_ngn)::text AS lowest_price
       FROM (
         ${buildCurrentStoreOffersSql('$1')}
       ) AS current_store_offers`,
      [phoneId]
    )

    const raw = result.rows[0]?.lowest_price
    return raw != null ? Number(raw) : null
  },

  getLowestValidPriceMap: async (
    phoneIds: number[]
  ): Promise<Map<number, number>> => {
    if (phoneIds.length === 0) return new Map()

    const result = await pool.query<{
      phone_id: number
      lowest_price: string | null
    }>(
      `SELECT
         p.id AS phone_id,
         MIN(current_store_offers.price_ngn)::text AS lowest_price
       FROM phones p
       JOIN LATERAL (
         ${buildCurrentStoreOffersSql('p.id')}
       ) AS current_store_offers ON TRUE
       WHERE p.id = ANY($1::int[])
       GROUP BY p.id`,
      [phoneIds]
    )

    const map = new Map<number, number>()
    for (const row of result.rows) {
      if (row.lowest_price != null) {
        map.set(row.phone_id, Number(row.lowest_price))
      }
    }

    return map
  },

  getCurrentStoreOffersMap: async (
    phoneIds: number[]
  ): Promise<Map<number, CurrentStoreOfferRow[]>> => {
    if (phoneIds.length === 0) return new Map()

    const result = await pool.query<CurrentStoreOfferRow>(
      `SELECT
         p.id AS phone_id,
         current_store_offers.store,
         current_store_offers.price_ngn,
         current_store_offers.url,
         current_store_offers.in_stock,
         current_store_offers.scraped_at
       FROM phones p
       JOIN LATERAL (
         ${buildCurrentStoreOffersSql('p.id')}
       ) AS current_store_offers ON TRUE
       WHERE p.id = ANY($1::int[])
       ORDER BY
         p.id ASC,
         current_store_offers.in_stock DESC,
         current_store_offers.price_ngn ASC,
         current_store_offers.store ASC`,
      [phoneIds]
    )

    const map = new Map<number, CurrentStoreOfferRow[]>()
    for (const row of result.rows) {
      const existing = map.get(row.phone_id) ?? []
      existing.push(row)
      map.set(row.phone_id, existing)
    }

    return map
  },

  findBySourceId: async (source_id: string): Promise<Phone | null> => {
    const result = await pool.query<Phone>(
      `SELECT * FROM phones WHERE source_id = $1`,
      [source_id]
    )
    return normalizeMojibake(result.rows[0] ?? null)
  },

  findAdminPhoneBySlugExact: async (
    slug: string,
    options?: { excludeId?: number | null }
  ): Promise<AdminPhoneConflictRow | null> => {
    const normalizedSlug = normalizePhoneAdminIdentity(slug).toLowerCase()
    if (!normalizedSlug) return null

    const excludeId = options?.excludeId ?? null

    const result = await pool.query<AdminPhoneConflictRow>(
      `SELECT
         p.id,
         p.name,
         p.slug,
         p.brand_id,
         b.name AS brand_name,
         p.is_active
       FROM phones p
       JOIN brands b ON b.id = p.brand_id
       WHERE LOWER(BTRIM(p.slug)) = $1
         AND ($2::bigint IS NULL OR p.id <> $2)
       ORDER BY p.is_active DESC, p.id ASC
       LIMIT 1`,
      [normalizedSlug, excludeId]
    )

    const row = result.rows[0]
    return row
      ? {
          ...row,
          id: Number(row.id),
          brand_id: Number(row.brand_id),
        }
      : null
  },

  findActiveAdminPhoneByBrandName: async ({
    brandId,
    name,
    excludeId,
  }: {
    brandId: number
    name: string
    excludeId?: number | null
  }): Promise<AdminPhoneConflictRow | null> => {
    const normalizedName = normalizePhoneAdminIdentity(name)
    if (!normalizedName) return null

    const result = await pool.query<AdminPhoneConflictRow>(
      `SELECT
         p.id,
         p.name,
         p.slug,
         p.brand_id,
         b.name AS brand_name,
         p.is_active
       FROM phones p
       JOIN brands b ON b.id = p.brand_id
       WHERE p.brand_id = $1
         AND p.is_active = true
         AND LOWER(REGEXP_REPLACE(BTRIM(p.name), '\s+', ' ', 'g')) =
             LOWER(REGEXP_REPLACE(BTRIM($2), '\s+', ' ', 'g'))
         AND ($3::bigint IS NULL OR p.id <> $3)
       ORDER BY p.id ASC
       LIMIT 1`,
      [brandId, normalizedName, excludeId ?? null]
    )

    const row = result.rows[0]
    return row
      ? {
          ...row,
          id: Number(row.id),
          brand_id: Number(row.brand_id),
        }
      : null
  },

  setFeatured: async (id: number, is_featured: boolean): Promise<boolean> => {
    const result = await pool.query(
      `UPDATE phones SET is_featured = $1, updated_at = NOW() WHERE id = $2`,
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
    showcase_priority: number
    exclude_from_price_attention: boolean
    price_attention_note: string | null
    manual_image_url: string | null
    manual_image_note: string | null
    search_aliases: Array<{
      alias: string
      usage: 'all' | 'price' | 'image'
    }>
    is_active: boolean
  }>> => {
    const result = await pool.query(
      `SELECT
         p.id,
         p.name,
         p.slug,
         b.name AS brand_name,
         p.is_featured,
         p.showcase_priority,
         p.exclude_from_price_attention,
         p.price_attention_note,
         p.manual_image_url,
         p.manual_image_note,
         COALESCE((
           SELECT json_agg(
             json_build_object(
               'alias', psa.alias,
               'usage', psa.usage
             )
             ORDER BY
               CASE psa.usage
                 WHEN 'all' THEN 0
                 WHEN 'price' THEN 1
                 ELSE 2
               END,
               psa.alias ASC
           )
           FROM phone_search_aliases psa
           WHERE psa.phone_id = p.id
         ), '[]'::json) AS search_aliases,
         p.is_active
       FROM phones p
       JOIN brands b ON b.id = p.brand_id
       ORDER BY p.is_featured DESC, p.showcase_priority DESC, p.name ASC`
    )
    return normalizeMojibake(result.rows)
  },

  getMarketplaceOfferCandidates: async ({
    scope = 'missing_trusted_prices',
    limit = 40,
    brandSlug,
    search,
  }: {
    scope?: 'missing_trusted_prices' | 'all'
    limit?: number
    brandSlug?: string
    search?: string
  }): Promise<AdminMarketplaceCandidateRow[]> => {
    const conditions: string[] = ['p.is_active = true', 'b.is_active = true']
    const values: Array<string | number> = []
    let paramIndex = 1

    if (brandSlug) {
      conditions.push(`b.slug = $${paramIndex++}`)
      values.push(brandSlug)
    }

    if (search) {
      conditions.push(`(
        p.name ILIKE $${paramIndex}
        OR p.slug ILIKE $${paramIndex}
        OR b.name ILIKE $${paramIndex}
      )`)
      values.push(`%${search}%`)
      paramIndex += 1
    }

    if (scope === 'missing_trusted_prices' && !search) {
      conditions.push(`COALESCE(trusted_summary.trusted_store_count, 0) = 0`)
      conditions.push(`COALESCE(marketplace_summary.marketplace_signal_count, 0) = 0`)
    }

    values.push(Math.max(1, Math.min(limit, 100)))

    const result = await pool.query<AdminMarketplaceCandidateRow>(
      `SELECT
         p.id,
         p.name,
         p.slug,
         b.name AS brand_name,
         b.slug AS brand_slug,
         COALESCE(trusted_summary.trusted_store_count, 0)::int AS trusted_store_count,
         COALESCE(trusted_summary.has_jumia, false) AS has_jumia,
         COALESCE(trusted_summary.has_slot, false) AS has_slot,
         trusted_summary.lowest_trusted_price::int AS lowest_trusted_price,
         COALESCE(marketplace_summary.marketplace_signal_count, 0)::int AS marketplace_signal_count,
         latest_marketplace_attempt.last_attempted_at AS last_marketplace_sync_at,
         latest_marketplace_attempt.status AS last_marketplace_sync_status,
         latest_marketplace_attempt.saved_count::int AS last_marketplace_sync_saved_count
       FROM phones p
       JOIN brands b ON b.id = p.brand_id
       LEFT JOIN LATERAL (
         SELECT
           COUNT(*)::int AS trusted_store_count,
           BOOL_OR(current_store_offers.store = 'jumia') AS has_jumia,
           BOOL_OR(current_store_offers.store = 'slot') AS has_slot,
           MIN(current_store_offers.price_ngn)::int AS lowest_trusted_price
         FROM (
           ${buildCurrentStoreOffersSql('p.id')}
         ) AS current_store_offers
       ) AS trusted_summary ON TRUE
       LEFT JOIN LATERAL (
         SELECT COUNT(*)::int AS marketplace_signal_count
         FROM marketplace_offers mo
         WHERE mo.phone_id = p.id
           AND mo.source = 'jiji'
           AND mo.is_active = true
       ) AS marketplace_summary ON TRUE
       LEFT JOIN (
         SELECT DISTINCT ON ((ae.metadata->>'phone_id'))
           (ae.metadata->>'phone_id')::bigint AS phone_id,
           ae.created_at AS last_attempted_at,
           COALESCE(
             NULLIF(ae.metadata->>'sync_status', ''),
             CASE WHEN ae.level = 'error' THEN 'error' ELSE 'success' END
           ) AS status,
           COALESCE(NULLIF(ae.metadata->>'saved_count', '')::int, 0) AS saved_count
         FROM audit_events ae
         WHERE ae.event IN (
           'marketplace.jiji_sync_completed',
           'marketplace.jiji_sync_failed',
           'marketplace.jiji_browser_sync_completed',
           'marketplace.jiji_browser_sync_failed'
         )
           AND ae.metadata->>'source' = 'jiji'
           AND NULLIF(ae.metadata->>'phone_id', '') IS NOT NULL
         ORDER BY
           (ae.metadata->>'phone_id'),
           ae.created_at DESC
       ) AS latest_marketplace_attempt ON latest_marketplace_attempt.phone_id = p.id
       WHERE ${conditions.join(' AND ')}
       ORDER BY
         COALESCE(trusted_summary.trusted_store_count, 0) ASC,
         COALESCE(marketplace_summary.marketplace_signal_count, 0) ASC,
         CASE
           WHEN latest_marketplace_attempt.last_attempted_at IS NULL THEN 0
           WHEN latest_marketplace_attempt.status = 'error' THEN 1
           ELSE 2
         END ASC,
         latest_marketplace_attempt.last_attempted_at ASC NULLS FIRST,
         b.name ASC,
         p.name ASC
       LIMIT $${paramIndex}`,
      values
    )

    return normalizeMojibake(result.rows.map((row) => ({
      ...row,
      id: Number(row.id),
      trusted_store_count: Number(row.trusted_store_count),
      lowest_trusted_price:
        row.lowest_trusted_price != null ? Number(row.lowest_trusted_price) : null,
      marketplace_signal_count: Number(row.marketplace_signal_count),
      last_marketplace_sync_at: row.last_marketplace_sync_at
        ? new Date(row.last_marketplace_sync_at).toISOString()
        : null,
      last_marketplace_sync_status:
        row.last_marketplace_sync_status === 'success' ||
        row.last_marketplace_sync_status === 'error'
          ? row.last_marketplace_sync_status
          : null,
      last_marketplace_sync_saved_count:
        row.last_marketplace_sync_saved_count != null
          ? Number(row.last_marketplace_sync_saved_count)
          : null,
    })))
  },
}

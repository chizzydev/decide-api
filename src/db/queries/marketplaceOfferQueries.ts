import pool from '../../config/db'

export type MarketplaceSource = 'jiji'

export interface MarketplaceOfferRow {
  id: number
  phone_id: number
  variant_id: number | null
  source: MarketplaceSource
  listing_title: string
  price_ngn: number
  url: string
  location: string | null
  condition_label: string | null
  seller_type: string | null
  confidence_score: number
  trust_label: string
  is_active: boolean
  scraped_at: Date
  previous_price_ngn: number | null
  previous_scraped_at: Date | null
}

export interface MarketplaceOfferLeadRow extends MarketplaceOfferRow {
  phone_name: string
  phone_slug: string
  brand_name: string
  os_type: 'android' | 'ios'
  image_url: string | null
  variant_label: string | null
  variant_ram_gb: number | null
  variant_storage_gb: number | null
  trusted_price_ngn: number | null
}

export interface MarketplaceOfferInput {
  phone_id: number
  variant_id?: number | null
  source: MarketplaceSource
  listing_title: string
  price_ngn: number
  url: string
  location?: string | null
  condition_label?: string | null
  seller_type?: string | null
  confidence_score: number
}

const PUBLIC_MARKETPLACE_MAX_AGE_HOURS = 24

const normalizeOfferRow = (row: MarketplaceOfferRow): MarketplaceOfferRow => ({
  ...row,
  id: Number(row.id),
  phone_id: Number(row.phone_id),
  variant_id: row.variant_id == null ? null : Number(row.variant_id),
  price_ngn: Number(row.price_ngn),
  previous_price_ngn:
    row.previous_price_ngn == null ? null : Number(row.previous_price_ngn),
  confidence_score: Number(row.confidence_score),
  is_active: Boolean(row.is_active),
})

const normalizeOfferLeadRow = (
  row: MarketplaceOfferLeadRow
): MarketplaceOfferLeadRow => ({
  ...normalizeOfferRow(row),
  phone_name: row.phone_name,
  phone_slug: row.phone_slug,
  brand_name: row.brand_name,
  os_type: row.os_type,
  image_url: row.image_url,
  variant_label: row.variant_label,
  variant_ram_gb:
    row.variant_ram_gb == null ? null : Number(row.variant_ram_gb),
  variant_storage_gb:
    row.variant_storage_gb == null ? null : Number(row.variant_storage_gb),
  trusted_price_ngn:
    row.trusted_price_ngn == null ? null : Number(row.trusted_price_ngn),
})

export const marketplaceOfferQueries = {
  replaceForPhoneSource: async (
    phoneId: number,
    source: MarketplaceSource,
    offers: MarketplaceOfferInput[]
  ): Promise<MarketplaceOfferRow[]> => {
    if (offers.length === 0) {
      return []
    }

    const client = await pool.connect()

    try {
      await client.query('BEGIN')

      await client.query(
        `UPDATE marketplace_offers
         SET is_active = false
         WHERE phone_id = $1
           AND source = $2`,
        [phoneId, source]
      )

      const saved: MarketplaceOfferRow[] = []

      for (const offer of offers) {
        const result = await client.query<MarketplaceOfferRow>(
          `INSERT INTO marketplace_offers (
             phone_id,
             variant_id,
             source,
             listing_title,
             price_ngn,
             url,
             location,
             condition_label,
             seller_type,
             confidence_score,
             trust_label,
             is_active,
             scraped_at,
             previous_price_ngn,
             previous_scraped_at
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'marketplace', true, NOW(), NULL, NULL)
           ON CONFLICT (source, url)
           DO UPDATE SET
             phone_id = EXCLUDED.phone_id,
             variant_id = EXCLUDED.variant_id,
             listing_title = EXCLUDED.listing_title,
             previous_price_ngn = CASE
               WHEN marketplace_offers.price_ngn IS DISTINCT FROM EXCLUDED.price_ngn
                 THEN marketplace_offers.price_ngn
               ELSE marketplace_offers.previous_price_ngn
             END,
             previous_scraped_at = CASE
               WHEN marketplace_offers.price_ngn IS DISTINCT FROM EXCLUDED.price_ngn
                 THEN marketplace_offers.scraped_at
               ELSE marketplace_offers.previous_scraped_at
             END,
             price_ngn = EXCLUDED.price_ngn,
             location = EXCLUDED.location,
             condition_label = EXCLUDED.condition_label,
             seller_type = EXCLUDED.seller_type,
             confidence_score = EXCLUDED.confidence_score,
             trust_label = 'marketplace',
             is_active = true,
             scraped_at = NOW()
           RETURNING
             id,
             phone_id,
             variant_id,
             source,
             listing_title,
             price_ngn,
             url,
             location,
             condition_label,
             seller_type,
             confidence_score,
             trust_label,
             is_active,
             scraped_at,
             previous_price_ngn,
             previous_scraped_at`,
          [
            phoneId,
            offer.variant_id ?? null,
            source,
            offer.listing_title,
            offer.price_ngn,
            offer.url,
            offer.location ?? null,
            offer.condition_label ?? null,
            offer.seller_type ?? null,
            offer.confidence_score,
          ]
        )

        saved.push(normalizeOfferRow(result.rows[0]))
      }

      await client.query('COMMIT')
      return saved
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }
  },

  findActiveByPhoneId: async (
    phoneId: number,
    source: MarketplaceSource = 'jiji',
    limit = 12
  ): Promise<MarketplaceOfferRow[]> => {
    const result = await pool.query<MarketplaceOfferRow>(
      `SELECT
         id,
         phone_id,
         variant_id,
         source,
         listing_title,
         price_ngn,
         url,
         location,
         condition_label,
         seller_type,
         confidence_score,
         trust_label,
         is_active,
         scraped_at,
         previous_price_ngn,
         previous_scraped_at
       FROM marketplace_offers
       WHERE phone_id = $1
         AND source = $2
         AND is_active = true
       ORDER BY
         confidence_score DESC,
         price_ngn ASC,
         scraped_at DESC
       LIMIT $3`,
      [phoneId, source, Math.max(1, Math.min(limit, 50))]
    )

    return result.rows.map(normalizeOfferRow)
  },

  findActiveLeads: async (
    source: MarketplaceSource = 'jiji',
    limit = 12,
    maxAgeHours = PUBLIC_MARKETPLACE_MAX_AGE_HOURS
  ): Promise<MarketplaceOfferLeadRow[]> => {
    const safeMaxAgeHours = Math.max(1, Math.min(maxAgeHours, 168))
    const result = await pool.query<MarketplaceOfferLeadRow>(
      `WITH ranked_offers AS (
         SELECT
           mo.*,
           ROW_NUMBER() OVER (
             PARTITION BY mo.source, regexp_replace(mo.url, '\\?.*$', '')
             ORDER BY
               mo.scraped_at DESC,
               mo.confidence_score DESC,
               mo.price_ngn ASC,
               mo.id DESC
           ) AS url_rank
         FROM marketplace_offers mo
         WHERE mo.source = $1
           AND mo.is_active = true
           AND mo.scraped_at >= NOW() - ($3::int * INTERVAL '1 hour')
       )
       SELECT
         mo.id,
         mo.phone_id,
         mo.variant_id,
         mo.source,
         mo.listing_title,
         mo.price_ngn,
         mo.url,
         mo.location,
         mo.condition_label,
         mo.seller_type,
         mo.confidence_score,
         mo.trust_label,
         mo.is_active,
         mo.scraped_at,
         mo.previous_price_ngn,
         mo.previous_scraped_at,
         p.name AS phone_name,
         p.slug AS phone_slug,
         b.name AS brand_name,
         p.os_type,
         p.image_url,
         pv.label AS variant_label,
         pv.ram_gb AS variant_ram_gb,
         pv.storage_gb AS variant_storage_gb,
         trusted.lowest_price_ngn AS trusted_price_ngn
       FROM ranked_offers mo
       JOIN phones p ON p.id = mo.phone_id
       JOIN brands b ON b.id = p.brand_id
       LEFT JOIN phone_variants pv ON pv.id = mo.variant_id
       LEFT JOIN LATERAL (
         SELECT MIN(latest_prices.price_ngn)::int AS lowest_price_ngn
         FROM (
           SELECT DISTINCT ON (pr.store)
             pr.store,
             pr.price_ngn,
             pr.in_stock,
             pr.scraped_at
           FROM prices pr
           WHERE pr.phone_id = p.id
             AND (mo.variant_id IS NULL OR pr.variant_id = mo.variant_id)
             AND pr.store IN ('jumia', 'slot')
             AND pr.price_ngn > 0
           ORDER BY pr.store, pr.scraped_at DESC, pr.id DESC
         ) latest_prices
         WHERE latest_prices.in_stock = true
       ) trusted ON TRUE
       WHERE mo.url_rank = 1
         AND p.is_active = true
         AND b.is_active = true
       ORDER BY
         (mo.previous_price_ngn IS NOT NULL AND mo.price_ngn < mo.previous_price_ngn) DESC,
         CASE
           WHEN mo.previous_price_ngn IS NULL OR mo.previous_price_ngn <= 0 THEN 0
           ELSE ((mo.previous_price_ngn - mo.price_ngn)::numeric / mo.previous_price_ngn::numeric)
         END DESC,
         mo.confidence_score DESC,
         mo.scraped_at DESC,
         mo.price_ngn ASC
       LIMIT $2`,
      [source, Math.max(1, Math.min(limit, 50)), safeMaxAgeHours]
    )

    return result.rows.map(normalizeOfferLeadRow)
  },
}

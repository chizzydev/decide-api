// decide-api/src/db/queries/priceQueries.ts

import pool from '../../config/db'
import { publicReadConfig } from '../../config/publicRead'
import { coalesceInFlight } from '../../utils/coalesceInFlight'
import {
  CurrentPrice,
  MarketStore,
  PriceDropRadarFilters,
  PriceDropRadarItem,
  PriceRecord,
} from '../../types'

interface PriceHistoryRow extends PriceRecord {
  store: MarketStore
}

const MAX_PUBLIC_DROP_PERCENT = 35
const MAX_DEAL_CURRENT_AGE_HOURS = 48
const MAX_DEAL_BASELINE_AGE_DAYS = 45

const normalizePriceDropRadarItem = (
  row: PriceDropRadarItem
): PriceDropRadarItem => ({
  ...row,
  phone_id: Number(row.phone_id),
  variant_id: row.variant_id == null ? null : Number(row.variant_id),
  variant_ram_gb:
    row.variant_ram_gb == null ? null : Number(row.variant_ram_gb),
  variant_storage_gb:
    row.variant_storage_gb == null ? null : Number(row.variant_storage_gb),
  current_price_ngn: Number(row.current_price_ngn),
  previous_price_ngn: Number(row.previous_price_ngn),
  change_amount_ngn: Number(row.change_amount_ngn),
  change_percent: Number(row.change_percent),
  in_stock: Boolean(row.in_stock),
})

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

export const priceQueries = {

  // Inserts a new price record — prices table is append-only
  insert: async (
    phone_id: number,
    store: 'jumia' | 'konga' | 'slot',
    price_ngn: number,
    url: string | null,
    in_stock: boolean
  ): Promise<void> => {
    await pool.query(
      `INSERT INTO prices (phone_id, store, price_ngn, url, in_stock)
       VALUES ($1, $2, $3, $4, $5)`,
      [phone_id, store, price_ngn, url, in_stock]
    )
  },

  // Returns the latest price per store for a single phone
  findCurrentByPhoneId: async (phone_id: number): Promise<CurrentPrice[]> => {
    const result = await pool.query<CurrentPrice>(
      `SELECT *
       FROM (
         ${buildCurrentStoreOffersSql('$1')}
       ) AS current_store_offers
       ORDER BY
         current_store_offers.in_stock DESC,
         current_store_offers.price_ngn ASC,
         current_store_offers.store ASC`,
      [phone_id]
    )
    return result.rows
  },

  // Returns the single lowest current price across all stores for a phone.
  // Used by the recommendation engine to determine budget eligibility.
  findLowestCurrentPrice: async (phone_id: number): Promise<number | null> => {
    const result = await pool.query<{ min_price: number }>(
      `SELECT MIN(current_store_offers.price_ngn) AS min_price
       FROM (
         ${buildCurrentStoreOffersSql('$1')}
       ) AS current_store_offers`,
      [phone_id]
    )

    return result.rows[0]?.min_price ?? null
  },

  // Returns all active phone IDs that have at least one price record.
  // Used by the priceSync cron job to know which phones to scrape.
  findAllTrackedPhoneIds: async (): Promise<number[]> => {
    const result = await pool.query<{ id: number }>(
      `SELECT p.id
       FROM phones p
       JOIN brands b ON b.id = p.brand_id
       WHERE p.is_active = true
         AND b.is_active = true
       ORDER BY p.id ASC`
    )
    return result.rows.map((row) => row.id)
  },

  // Returns the full price history for a phone on a specific store.
  // Used for the price history graph in Decide Pro.
  findHistoryByPhoneAndStore: coalesceInFlight(
    (phone_id: number, store: MarketStore, days?: number, variant_id?: number | null) =>
      JSON.stringify([phone_id, store, days ?? null, variant_id ?? null]),
    async (
      phone_id: number,
      store: MarketStore,
      days?: number,
      variant_id?: number | null
    ): Promise<PriceRecord[]> => {
      const values: Array<number | string> = [phone_id, store]
      let paramIndex = 3
      const clauses: string[] = []

      if (variant_id !== undefined && variant_id !== null) {
        clauses.push(`AND variant_id = $${paramIndex++}`)
        values.push(variant_id)
      }

      if (days !== undefined) {
        clauses.push(`AND scraped_at >= NOW() - make_interval(days => $${paramIndex++}::int)`)
        values.push(days)
      }

      const result = await pool.query<PriceHistoryRow>(publicReadConfig({
        text: `SELECT *
         FROM prices
         WHERE phone_id = $1
           AND store = $2
           AND price_ngn > 0
           AND is_valid = true
           ${clauses.join('\n           ')}
         ORDER BY scraped_at ASC`,
        values,
      }))
      return result.rows
    }
  ),

  findPriceDropRadar: async (
    filters: PriceDropRadarFilters
  ): Promise<PriceDropRadarItem[]> => {
    const conditions: string[] = [
      'p.is_active = true',
      'b.is_active = true',
      "pr.store IN ('jumia', 'slot')",
      'pr.price_ngn > 0',
      'pr.is_valid = true',
      'pr.in_stock = true',
    ]
    const values: Array<string | number> = []
    let paramIndex = 1

    if (filters.os_type) {
      conditions.push(`p.os_type = $${paramIndex++}`)
      values.push(filters.os_type)
    }

    if (filters.brand_slug) {
      conditions.push(`b.slug = $${paramIndex++}`)
      values.push(filters.brand_slug)
    }

    const maxPriceClause =
      filters.max_price !== undefined
        ? `AND ranked.current_price_ngn <= $${paramIndex++}`
        : ''
    if (filters.max_price !== undefined) {
      values.push(filters.max_price)
    }

    const minDropClause = `AND ranked.change_amount_ngn >= $${paramIndex++}`
    values.push(filters.min_drop_ngn ?? 5000)

    const maxPublicDropPercentClause = `AND ranked.change_percent <= $${paramIndex++}`
    values.push(MAX_PUBLIC_DROP_PERCENT)

    values.push(filters.limit)

    const result = await pool.query<PriceDropRadarItem>(
      `WITH latest_with_previous AS (
         SELECT
           p.id AS phone_id,
           p.name AS phone_name,
           p.slug AS phone_slug,
           b.name AS brand_name,
           CASE
             WHEN p.image_status = 'resolved' AND p.image_url IS NOT NULL AND p.image_url <> '' THEN p.image_url
             WHEN p.image_status = 'fallback' AND p.image_url IS NOT NULL AND p.image_url <> '' THEN p.image_url
             ELSE NULL
           END AS image_url,
           pr.variant_id,
           pv.label AS variant_label,
           pv.ram_gb AS variant_ram_gb,
           pv.storage_gb AS variant_storage_gb,
           pr.store,
           pr.price_ngn AS current_price_ngn,
           pr.url,
           pr.in_stock,
           pr.scraped_at,
           LEAD(pr.price_ngn) OVER (
             PARTITION BY pr.phone_id, pr.store, COALESCE(pr.variant_id, -1)
             ORDER BY pr.scraped_at DESC
           ) AS previous_price_ngn,
           LEAD(pr.scraped_at) OVER (
             PARTITION BY pr.phone_id, pr.store, COALESCE(pr.variant_id, -1)
             ORDER BY pr.scraped_at DESC
           ) AS previous_scraped_at,
           ROW_NUMBER() OVER (
             PARTITION BY pr.phone_id, pr.store, COALESCE(pr.variant_id, -1)
             ORDER BY pr.scraped_at DESC
           ) AS latest_rank
         FROM prices pr
         JOIN phones p ON p.id = pr.phone_id
         JOIN brands b ON b.id = p.brand_id
         LEFT JOIN phone_variants pv ON pv.id = pr.variant_id
         WHERE ${conditions.join(' AND ')}
       ),
       latest_store_rows AS (
         SELECT
           phone_id,
           phone_name,
           phone_slug,
           brand_name,
           image_url,
           variant_id,
           variant_label,
           variant_ram_gb,
           variant_storage_gb,
           store,
           current_price_ngn,
           previous_price_ngn,
           (previous_price_ngn - current_price_ngn) AS change_amount_ngn,
           CASE
             WHEN previous_price_ngn IS NULL OR previous_price_ngn <= 0 THEN NULL
             ELSE ROUND((((previous_price_ngn - current_price_ngn)::numeric / previous_price_ngn::numeric) * 100), 1)
           END AS change_percent,
           url,
           in_stock,
           scraped_at,
           previous_scraped_at
         FROM latest_with_previous
         WHERE latest_rank = 1
           AND previous_price_ngn IS NOT NULL
           AND previous_scraped_at IS NOT NULL
           AND current_price_ngn < previous_price_ngn
           AND scraped_at >= NOW() - INTERVAL '${MAX_DEAL_CURRENT_AGE_HOURS} hours'
           AND previous_scraped_at >= NOW() - INTERVAL '${MAX_DEAL_BASELINE_AGE_DAYS} days'
       ),
       ranked AS (
         SELECT
           *,
           ROW_NUMBER() OVER (
             PARTITION BY phone_id
             ORDER BY change_amount_ngn DESC, change_percent DESC NULLS LAST, scraped_at DESC
           ) AS phone_rank
         FROM latest_store_rows
       )
       SELECT
         phone_id,
         phone_name,
         phone_slug,
         brand_name,
         image_url,
         variant_id,
         variant_label,
         variant_ram_gb,
         variant_storage_gb,
         store,
         current_price_ngn,
         previous_price_ngn,
         change_amount_ngn,
         change_percent,
         url,
         in_stock,
         scraped_at,
         previous_scraped_at
       FROM ranked
       WHERE phone_rank = 1
         ${maxPriceClause}
         ${minDropClause}
         ${maxPublicDropPercentClause}
       ORDER BY change_amount_ngn DESC, change_percent DESC NULLS LAST, scraped_at DESC
       LIMIT $${paramIndex}`,
      values
    )

    return result.rows.map(normalizePriceDropRadarItem)
  },
}

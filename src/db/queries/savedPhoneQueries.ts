// decide-api/src/db/queries/savedPhoneQueries.ts

import pool from '../../config/db'

export interface SavedPhone {
  id:         string
  user_id:    string
  phone_id:   number
  created_at: Date
  // joined
  name?:       string
  slug?:       string
  brand_name?: string
  image_url?:  string | null
  price_ngn?:  number | null
}

export interface WatchlistPhoneRow {
  saved_entry_id: string
  user_id: string
  phone_id: number
  saved_at: Date
  phone_name: string
  phone_slug: string
  brand_name: string
  image_url: string | null
  current_best_price_ngn: number | null
  freshest_price_at: Date | null
  recent_drop_store: 'jumia' | 'slot' | null
  recent_drop_amount_ngn: number | null
  recent_drop_percent: number | null
  active_alert_count: number
  nearest_target_price: number | null
  nearest_alert_store: 'jumia' | 'slot' | 'konga' | null
}

export const savedPhoneQueries = {

  getByUserId: async (user_id: string): Promise<SavedPhone[]> => {
    const result = await pool.query<SavedPhone>(
      `SELECT
         sp.id,
         sp.user_id,
         sp.phone_id,
         sp.created_at,
         p.name,
         p.slug,
         b.name        AS brand_name,
         p.image_url,
         (
           SELECT MIN(pr.price_ngn)
           FROM prices pr
           WHERE pr.phone_id = p.id
             AND pr.is_valid  = true
             AND pr.price_ngn > 0
         ) AS price_ngn
       FROM saved_phones sp
       JOIN phones p ON p.id = sp.phone_id
       JOIN brands b ON b.id = p.brand_id
       WHERE sp.user_id = $1
         AND p.is_active = true
         AND b.is_active = true
       ORDER BY sp.created_at DESC`,
      [user_id]
    )
    return result.rows
  },

  getSavedPhoneIds: async (user_id: string): Promise<number[]> => {
    const result = await pool.query<{ phone_id: number }>(
      `SELECT phone_id FROM saved_phones WHERE user_id = $1`,
      [user_id]
    )
    return result.rows.map((r) => r.phone_id)
  },

  getWatchlistByUserId: async (user_id: string): Promise<WatchlistPhoneRow[]> => {
    const result = await pool.query<WatchlistPhoneRow>(
      `WITH base_saved AS (
         SELECT
           sp.id AS saved_entry_id,
           sp.user_id,
           sp.phone_id,
           sp.created_at AS saved_at,
           p.name AS phone_name,
           p.slug AS phone_slug,
           b.name AS brand_name,
           CASE
             WHEN p.image_status IN ('resolved', 'fallback')
               AND p.image_url IS NOT NULL
               AND p.image_url <> ''
             THEN p.image_url
             ELSE NULL
           END AS image_url
        FROM saved_phones sp
        JOIN phones p ON p.id = sp.phone_id
        JOIN brands b ON b.id = p.brand_id
        WHERE sp.user_id = $1
          AND p.is_active = true
          AND b.is_active = true
       ),
       latest_store_prices AS (
         SELECT DISTINCT ON (pr.phone_id, pr.store)
           pr.phone_id,
           pr.store,
           pr.price_ngn,
           pr.in_stock,
           pr.scraped_at
         FROM prices pr
         JOIN base_saved bs ON bs.phone_id = pr.phone_id
         WHERE pr.price_ngn > 0
           AND pr.is_valid = true
           AND pr.store IN ('jumia', 'slot')
         ORDER BY pr.phone_id, pr.store, pr.scraped_at DESC
       ),
       current_prices AS (
         SELECT
           lsp.phone_id,
           COALESCE(
             MIN(lsp.price_ngn) FILTER (WHERE lsp.in_stock = true),
             MIN(lsp.price_ngn)
           ) AS current_best_price_ngn,
           MAX(lsp.scraped_at) AS freshest_price_at
         FROM latest_store_prices lsp
         GROUP BY lsp.phone_id
       ),
       latest_with_previous AS (
         SELECT
           pr.phone_id,
           pr.variant_id,
           pr.store,
           pr.price_ngn AS current_price_ngn,
           pr.scraped_at,
           LEAD(pr.price_ngn) OVER (
             PARTITION BY pr.phone_id, pr.store, COALESCE(pr.variant_id, -1)
             ORDER BY pr.scraped_at DESC
           ) AS previous_price_ngn,
           ROW_NUMBER() OVER (
             PARTITION BY pr.phone_id, pr.store, COALESCE(pr.variant_id, -1)
             ORDER BY pr.scraped_at DESC
           ) AS latest_rank
         FROM prices pr
         JOIN base_saved bs ON bs.phone_id = pr.phone_id
         WHERE pr.price_ngn > 0
           AND pr.is_valid = true
           AND pr.in_stock = true
           AND pr.store IN ('jumia', 'slot')
       ),
       latest_store_drops AS (
         SELECT
           phone_id,
           store,
           scraped_at,
           (previous_price_ngn - current_price_ngn) AS recent_drop_amount_ngn,
           CASE
             WHEN previous_price_ngn <= 0 THEN NULL
             ELSE ROUND((((previous_price_ngn - current_price_ngn)::numeric / previous_price_ngn::numeric) * 100), 1)
           END AS recent_drop_percent
         FROM latest_with_previous
         WHERE latest_rank = 1
           AND previous_price_ngn IS NOT NULL
           AND current_price_ngn < previous_price_ngn
       ),
       best_drop AS (
         SELECT DISTINCT ON (phone_id)
           phone_id,
           store AS recent_drop_store,
           recent_drop_amount_ngn,
           recent_drop_percent
         FROM latest_store_drops
         ORDER BY phone_id, recent_drop_amount_ngn DESC, recent_drop_percent DESC NULLS LAST, scraped_at DESC
       ),
       alert_counts AS (
         SELECT
           phone_id,
           COUNT(*)::int AS active_alert_count
         FROM price_alerts
         WHERE user_id = $1
           AND is_active = true
         GROUP BY phone_id
       ),
       nearest_alert AS (
         SELECT DISTINCT ON (phone_id)
           phone_id,
           target_price AS nearest_target_price,
           store AS nearest_alert_store
         FROM price_alerts
         WHERE user_id = $1
           AND is_active = true
         ORDER BY phone_id, target_price DESC, created_at DESC
       )
       SELECT
         bs.saved_entry_id,
         bs.user_id,
         bs.phone_id,
         bs.saved_at,
         bs.phone_name,
         bs.phone_slug,
         bs.brand_name,
         bs.image_url,
         cp.current_best_price_ngn,
         cp.freshest_price_at,
         bd.recent_drop_store,
         bd.recent_drop_amount_ngn,
         bd.recent_drop_percent,
         COALESCE(ac.active_alert_count, 0) AS active_alert_count,
         na.nearest_target_price,
         na.nearest_alert_store
       FROM base_saved bs
       LEFT JOIN current_prices cp ON cp.phone_id = bs.phone_id
       LEFT JOIN best_drop bd ON bd.phone_id = bs.phone_id
       LEFT JOIN alert_counts ac ON ac.phone_id = bs.phone_id
       LEFT JOIN nearest_alert na ON na.phone_id = bs.phone_id
       ORDER BY bs.saved_at DESC`,
      [user_id]
    )

    return result.rows
  },

  save: async (user_id: string, phone_id: number): Promise<void> => {
    await pool.query(
      `INSERT INTO saved_phones (user_id, phone_id)
       VALUES ($1, $2)
       ON CONFLICT (user_id, phone_id) DO NOTHING`,
      [user_id, phone_id]
    )
  },

  unsave: async (user_id: string, phone_id: number): Promise<void> => {
    await pool.query(
      `DELETE FROM saved_phones WHERE user_id = $1 AND phone_id = $2`,
      [user_id, phone_id]
    )
  },

  isSaved: async (user_id: string, phone_id: number): Promise<boolean> => {
    const result = await pool.query<{ exists: boolean }>(
      `SELECT EXISTS(
         SELECT 1 FROM saved_phones
         WHERE user_id = $1 AND phone_id = $2
       ) AS exists`,
      [user_id, phone_id]
    )
    return result.rows[0]?.exists ?? false
  },
}

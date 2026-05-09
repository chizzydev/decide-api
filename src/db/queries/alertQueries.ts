// decide-api/src/db/queries/alertQueries.ts

import pool from '../../config/db'
import {
  CreateOwnedAlertInput,
  PriceAlert,
  TriggeredAlert,
} from '../../types'

const SMART_NEARBY_LIMIT = 100

const getWeekKey = (date = new Date()): string => {
  const utcDate = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
  )
  const day = utcDate.getUTCDay() || 7
  utcDate.setUTCDate(utcDate.getUTCDate() + 1 - day)

  return utcDate.toISOString().slice(0, 10)
}

export const alertQueries = {
  insertOwned: async (input: CreateOwnedAlertInput): Promise<PriceAlert> => {
    const result = await pool.query<PriceAlert>(
      `WITH inserted AS (
         INSERT INTO price_alerts (
           phone_id,
           variant_id,
           user_id,
           email,
           target_price,
           store,
           nearby_deals_enabled,
           marketplace_alerts_enabled,
           max_above_target_percent
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING *
       )
       SELECT
         inserted.id,
         inserted.phone_id,
         inserted.variant_id,
         inserted.user_id,
         inserted.email,
         inserted.target_price,
         inserted.store,
         inserted.nearby_deals_enabled,
         inserted.marketplace_alerts_enabled,
         inserted.max_above_target_percent,
         inserted.is_active,
         inserted.triggered_at,
         inserted.created_at,
         p.name AS phone_name,
         p.slug AS phone_slug,
         pv.label AS variant_label,
         pv.ram_gb AS variant_ram_gb,
         pv.storage_gb AS variant_storage_gb,
         current_offer.price_ngn AS current_price_ngn,
         current_offer.scraped_at AS current_price_fresh_at
       FROM inserted
       JOIN phones p ON p.id = inserted.phone_id
       LEFT JOIN phone_variants pv ON pv.id = inserted.variant_id
       LEFT JOIN LATERAL (
         SELECT
           latest_store_offer.price_ngn,
           latest_store_offer.scraped_at
         FROM (
           SELECT
             trusted_store_offer.store,
             trusted_store_offer.price_ngn,
             trusted_store_offer.scraped_at,
             trusted_store_offer.in_stock
           FROM (
             SELECT DISTINCT ON (pr.store)
               pr.store,
               pr.price_ngn,
               pr.scraped_at,
               pr.in_stock
             FROM prices pr
             WHERE pr.phone_id = inserted.phone_id
               AND pr.price_ngn > 0
               AND pr.is_valid = true
               AND pr.store IN ('jumia', 'slot')
               AND (inserted.variant_id IS NULL OR pr.variant_id = inserted.variant_id)
               AND inserted.store IS DISTINCT FROM 'jiji'
               AND (inserted.store IS NULL OR pr.store = inserted.store)
             ORDER BY pr.store, pr.scraped_at DESC
           ) AS trusted_store_offer
          UNION ALL
          SELECT
            mo.source AS store,
            mo.price_ngn,
            mo.scraped_at,
            true AS in_stock
          FROM marketplace_offers mo
          WHERE inserted.store = 'jiji'
            AND mo.phone_id = inserted.phone_id
            AND mo.source = 'jiji'
            AND mo.is_active = true
            AND mo.price_ngn > 0
            AND (inserted.variant_id IS NULL OR mo.variant_id = inserted.variant_id)
         ) AS latest_store_offer
         ORDER BY
           latest_store_offer.in_stock DESC,
           latest_store_offer.price_ngn ASC,
           latest_store_offer.scraped_at DESC
         LIMIT 1
       ) AS current_offer ON true`,
      [
        input.phone_id,
        input.variant_id ?? null,
        input.user_id,
        input.email,
        input.target_price,
        input.store ?? null,
        input.nearby_deals_enabled ?? false,
        input.marketplace_alerts_enabled ?? false,
        input.max_above_target_percent ?? 0,
      ]
    )
    return result.rows[0]
  },

  findActiveByUserId: async (userId: string): Promise<PriceAlert[]> => {
    const result = await pool.query<PriceAlert>(
      `SELECT
         a.id,
         a.phone_id,
         a.variant_id,
         a.user_id,
         a.email,
         a.target_price,
         a.store,
         a.nearby_deals_enabled,
         a.marketplace_alerts_enabled,
         a.max_above_target_percent,
         a.is_active,
         a.triggered_at,
         a.created_at,
         p.name AS phone_name,
         p.slug AS phone_slug,
         pv.label AS variant_label,
         pv.ram_gb AS variant_ram_gb,
         pv.storage_gb AS variant_storage_gb,
         current_offer.price_ngn AS current_price_ngn,
         current_offer.scraped_at AS current_price_fresh_at
       FROM price_alerts a
       JOIN phones p ON p.id = a.phone_id
       JOIN brands b ON b.id = p.brand_id
       LEFT JOIN phone_variants pv ON pv.id = a.variant_id
       LEFT JOIN LATERAL (
         SELECT
           latest_store_offer.price_ngn,
           latest_store_offer.scraped_at
         FROM (
           SELECT
             trusted_store_offer.store,
             trusted_store_offer.price_ngn,
             trusted_store_offer.scraped_at,
             trusted_store_offer.in_stock
           FROM (
             SELECT DISTINCT ON (pr.store)
               pr.store,
               pr.price_ngn,
               pr.scraped_at,
               pr.in_stock
             FROM prices pr
             WHERE pr.phone_id = a.phone_id
               AND pr.price_ngn > 0
               AND pr.is_valid = true
               AND pr.store IN ('jumia', 'slot')
               AND (a.variant_id IS NULL OR pr.variant_id = a.variant_id)
               AND a.store IS DISTINCT FROM 'jiji'
               AND (a.store IS NULL OR pr.store = a.store)
             ORDER BY pr.store, pr.scraped_at DESC
           ) AS trusted_store_offer
          UNION ALL
          SELECT
            mo.source AS store,
            mo.price_ngn,
            mo.scraped_at,
            true AS in_stock
          FROM marketplace_offers mo
          WHERE a.store = 'jiji'
            AND mo.phone_id = a.phone_id
            AND mo.source = 'jiji'
            AND mo.is_active = true
            AND mo.price_ngn > 0
            AND (a.variant_id IS NULL OR mo.variant_id = a.variant_id)
         ) AS latest_store_offer
         ORDER BY
           latest_store_offer.in_stock DESC,
           latest_store_offer.price_ngn ASC,
           latest_store_offer.scraped_at DESC
         LIMIT 1
       ) AS current_offer ON true
       WHERE a.user_id = $1
         AND a.is_active = true
         AND p.is_active = true
         AND b.is_active = true
       ORDER BY a.created_at DESC`,
      [userId]
    )
    return result.rows
  },

  countActiveByUserId: async (userId: string): Promise<number> => {
    const result = await pool.query<{ count: string }>(
      `SELECT COUNT(*)::text AS count
       FROM price_alerts
       WHERE user_id = $1
         AND is_active = true`,
      [userId]
    )

    return Number.parseInt(result.rows[0]?.count ?? '0', 10)
  },

  countCreatedByUserIdSince: async (userId: string, since: Date): Promise<number> => {
    const result = await pool.query<{ count: string }>(
      `SELECT COUNT(*)::text AS count
       FROM price_alerts
       WHERE user_id = $1
         AND created_at >= $2`,
      [userId, since]
    )

    return Number.parseInt(result.rows[0]?.count ?? '0', 10)
  },

  findLatestCreatedByUserId: async (userId: string): Promise<Date | null> => {
    const result = await pool.query<{ created_at: Date }>(
      `SELECT created_at
       FROM price_alerts
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 1`,
      [userId]
    )

    return result.rows[0]?.created_at ?? null
  },

  deactivateByUserId: async (id: number, userId: string): Promise<boolean> => {
    const result = await pool.query(
      `UPDATE price_alerts
       SET is_active = false
       WHERE id = $1
         AND user_id = $2`,
      [id, userId]
    )
    return (result.rowCount ?? 0) > 0
  },

  // Returns all active alerts whose target price is >= the current
  // lowest price for their phone. Called by alertChecker cron job.
  findTriggerable: async (): Promise<TriggeredAlert[]> => {
    const result = await pool.query<TriggeredAlert>(
      `SELECT
         a.id          AS alert_id,
         a.email,
         p.name        AS phone_name,
         p.slug        AS phone_slug,
         a.variant_id  AS variant_id,
         pv.label      AS variant_label,
         a.target_price,
         pr.price_ngn  AS current_price,
         pr.store,
         pr.url        AS store_url,
         pr.phone_id   AS matched_phone_id,
         p.name        AS matched_phone_name,
         p.slug        AS matched_phone_slug,
         CASE WHEN pr.store = 'jiji' THEN true ELSE false END AS is_marketplace,
         CASE WHEN pr.store = 'jiji' THEN 'exact_marketplace' ELSE 'exact_trusted' END AS alert_kind,
         CASE WHEN pr.store = 'jiji' THEN 'marketplace_lead' ELSE 'buy_now' END AS verdict,
         CASE WHEN pr.store = 'jiji' THEN 'Marketplace lead' ELSE 'Buy now' END AS verdict_label,
         CASE
           WHEN pr.store = 'jiji'
             THEN 'Jiji has a lead for your exact alert. Inspect the seller and phone before paying.'
           ELSE 'Trusted store price is at or below your target.'
         END AS verdict_note
       FROM price_alerts a
       JOIN phones p ON p.id = a.phone_id
       JOIN brands b ON b.id = p.brand_id
       LEFT JOIN phone_variants pv ON pv.id = a.variant_id
       JOIN LATERAL (
         SELECT
            latest_store_offer.store,
            latest_store_offer.price_ngn,
            latest_store_offer.url,
            latest_store_offer.phone_id
         FROM (
           SELECT
             a.phone_id,
             trusted_store_offer.store,
             trusted_store_offer.price_ngn,
             trusted_store_offer.url,
             trusted_store_offer.scraped_at,
             trusted_store_offer.in_stock
           FROM (
             SELECT DISTINCT ON (pr.store)
               pr.store,
               pr.price_ngn,
               pr.url,
               pr.scraped_at,
               pr.in_stock
             FROM prices pr
             WHERE pr.phone_id = a.phone_id
               AND pr.price_ngn <= a.target_price
             AND pr.price_ngn > 0
             AND pr.is_valid = true
             AND pr.in_stock = true
             AND pr.store IN ('jumia', 'slot')
               AND (a.variant_id IS NULL OR pr.variant_id = a.variant_id)
               AND a.store IS DISTINCT FROM 'jiji'
               AND (a.store IS NULL OR pr.store = a.store)
             ORDER BY pr.store, pr.scraped_at DESC
           ) AS trusted_store_offer
          UNION ALL
          SELECT
            a.phone_id,
            mo.source AS store,
            mo.price_ngn,
            mo.url,
            mo.scraped_at,
            true AS in_stock
          FROM marketplace_offers mo
          WHERE a.store = 'jiji'
            AND mo.phone_id = a.phone_id
            AND mo.source = 'jiji'
            AND mo.is_active = true
            AND mo.price_ngn <= a.target_price
            AND mo.price_ngn > 0
            AND (a.variant_id IS NULL OR mo.variant_id = a.variant_id)
         ) AS latest_store_offer
         ORDER BY
           latest_store_offer.in_stock DESC,
           latest_store_offer.price_ngn ASC,
           latest_store_offer.scraped_at DESC
         LIMIT 1
       ) pr ON true
       WHERE a.is_active = true
         AND a.triggered_at IS NULL
         AND a.store IS DISTINCT FROM 'jiji'
         AND p.is_active = true
         AND b.is_active = true`,
    )
    return result.rows
  },

  findSmartTriggerable: async (): Promise<TriggeredAlert[]> => {
    const result = await pool.query<TriggeredAlert>(
      `WITH premium_alerts AS (
         SELECT
           a.*,
           p.name AS base_phone_name,
           p.slug AS base_phone_slug,
           p.os_type AS base_os_type,
           p.released_year AS base_released_year,
           p.score_value AS base_score_value,
           p.score_performance AS base_score_performance,
           p.score_camera AS base_score_camera,
           p.score_battery AS base_score_battery
         FROM price_alerts a
         JOIN phones p ON p.id = a.phone_id
         JOIN brands b ON b.id = p.brand_id
         JOIN alert_entitlements ent ON ent.user_id = a.user_id
         WHERE a.is_active = true
           AND a.user_id IS NOT NULL
           AND p.is_active = true
           AND b.is_active = true
           AND ent.plan = 'premium'
           AND ent.status = 'active'
           AND (ent.expires_at IS NULL OR ent.expires_at > NOW())
           AND (a.nearby_deals_enabled = true OR a.marketplace_alerts_enabled = true)
           AND (
             SELECT COUNT(*)
             FROM alert_notifications an
             WHERE an.alert_id = a.id
               AND an.alert_kind IN ('exact_marketplace', 'nearby_trusted', 'nearby_marketplace')
               AND an.created_at >= NOW() - INTERVAL '7 days'
           ) < 3
       ),
       trusted_candidates AS (
         SELECT DISTINCT ON (a.id, candidate.id)
           a.id AS alert_id,
           a.email,
           a.base_phone_name AS phone_name,
           a.base_phone_slug AS phone_slug,
           candidate.id AS matched_phone_id,
           candidate.name AS matched_phone_name,
           candidate.slug AS matched_phone_slug,
           NULL::bigint AS variant_id,
           NULL::text AS variant_label,
           a.target_price,
           pr.price_ngn AS current_price,
           pr.store,
           pr.url AS store_url,
           false AS is_marketplace,
           'nearby_trusted' AS alert_kind,
           'better_alternative' AS verdict,
           'Worth checking nearby' AS verdict_label,
           CASE
             WHEN pr.price_ngn <= a.target_price
               THEN candidate.name || ' is within your target and may be a better fit than waiting on ' || a.base_phone_name || '.'
             ELSE candidate.name || ' is slightly above your target, but close enough to consider if the upgrade is meaningful for you.'
           END AS verdict_note,
           pr.scraped_at,
           pr.price_ngn - a.target_price AS price_delta
         FROM premium_alerts a
         JOIN phones candidate ON candidate.id <> a.phone_id
          AND candidate.os_type = a.base_os_type
          AND candidate.is_active = true
          AND a.nearby_deals_enabled = true
          AND (
            candidate.released_year IS NULL
            OR a.base_released_year IS NULL
            OR candidate.released_year >= a.base_released_year - 1
          )
          AND (
            candidate.score_value + candidate.score_performance + candidate.score_camera + candidate.score_battery
          ) >= (
            a.base_score_value + a.base_score_performance + a.base_score_camera + a.base_score_battery - 2
          )
         JOIN brands candidate_brand ON candidate_brand.id = candidate.brand_id
          AND candidate_brand.is_active = true
         JOIN LATERAL (
           SELECT DISTINCT ON (latest.store)
             latest.store,
             latest.price_ngn,
             latest.url,
             latest.scraped_at
           FROM (
             SELECT
               latest_price.store,
               latest_price.price_ngn,
               latest_price.url,
               latest_price.scraped_at,
               previous_price.price_ngn AS previous_price_ngn
             FROM (
               SELECT DISTINCT ON (pr.store, COALESCE(pr.variant_id, -1))
                 pr.store,
                 pr.variant_id,
                 pr.price_ngn,
                 pr.url,
                 pr.scraped_at
               FROM prices pr
               WHERE pr.phone_id = candidate.id
                 AND pr.price_ngn > 0
                 AND pr.is_valid = true
                 AND pr.in_stock = true
                 AND pr.store IN ('jumia', 'slot')
                 AND pr.price_ngn <= FLOOR(
                   a.target_price * (1 + LEAST(GREATEST(a.max_above_target_percent, 0), 25)::numeric / 100)
                 )
               ORDER BY pr.store, COALESCE(pr.variant_id, -1), pr.scraped_at DESC, pr.price_ngn ASC
             ) latest_price
             LEFT JOIN LATERAL (
               SELECT prev.price_ngn
               FROM prices prev
               WHERE prev.phone_id = candidate.id
                 AND prev.store = latest_price.store
                 AND COALESCE(prev.variant_id, -1) = COALESCE(latest_price.variant_id, -1)
                 AND prev.price_ngn > 0
                 AND prev.is_valid = true
                 AND prev.in_stock = true
                 AND prev.scraped_at < latest_price.scraped_at
               ORDER BY prev.scraped_at DESC
               LIMIT 1
             ) previous_price ON true
             WHERE latest_price.scraped_at > a.created_at
               AND (
                 previous_price.price_ngn IS NULL
                 OR latest_price.price_ngn < previous_price.price_ngn
               )
           ) latest
           ORDER BY latest.store, latest.price_ngn ASC, latest.scraped_at DESC
           LIMIT 1
         ) pr ON true
         WHERE NOT EXISTS (
           SELECT 1
           FROM alert_notifications an
           WHERE an.alert_id = a.id
             AND an.matched_phone_id = candidate.id
             AND an.source = pr.store
             AND an.alert_kind = 'nearby_trusted'
             AND an.created_at >= NOW() - INTERVAL '7 days'
         )
         ORDER BY
           a.id,
           candidate.id,
           CASE WHEN pr.price_ngn <= a.target_price THEN 0 ELSE 1 END,
           candidate.released_year DESC NULLS LAST,
           (candidate.score_value + candidate.score_performance + candidate.score_camera + candidate.score_battery) DESC,
           pr.price_ngn ASC
       ),
       marketplace_candidates AS (
         SELECT DISTINCT ON (a.id, candidate.id)
           a.id AS alert_id,
           a.email,
           a.base_phone_name AS phone_name,
           a.base_phone_slug AS phone_slug,
           candidate.id AS matched_phone_id,
           candidate.name AS matched_phone_name,
           candidate.slug AS matched_phone_slug,
           mo.variant_id,
           pv.label AS variant_label,
           a.target_price,
           mo.price_ngn AS current_price,
           mo.source AS store,
           mo.url AS store_url,
           true AS is_marketplace,
           CASE WHEN candidate.id = a.phone_id THEN 'exact_marketplace' ELSE 'nearby_marketplace' END AS alert_kind,
           'marketplace_lead' AS verdict,
           CASE WHEN candidate.id = a.phone_id THEN 'Jiji lead for your alert' ELSE 'Jiji lead nearby' END AS verdict_label,
           CASE
             WHEN candidate.id = a.phone_id
               THEN 'Jiji has a lead for your exact alert. Inspect the seller and phone before paying.'
             ELSE candidate.name || ' has a Jiji lead near your target. Treat it as a shortlist item to inspect, not a safe-to-pay signal.'
           END AS verdict_note,
           mo.scraped_at,
           mo.price_ngn - a.target_price AS price_delta
         FROM premium_alerts a
         JOIN phones candidate ON candidate.os_type = a.base_os_type
          AND candidate.is_active = true
          AND a.marketplace_alerts_enabled = true
          AND (
            candidate.id = a.phone_id
            OR (
              a.nearby_deals_enabled = true
              AND (
                candidate.released_year IS NULL
                OR a.base_released_year IS NULL
                OR candidate.released_year >= a.base_released_year - 1
              )
              AND (
                candidate.score_value + candidate.score_performance + candidate.score_camera + candidate.score_battery
              ) >= (
                a.base_score_value + a.base_score_performance + a.base_score_camera + a.base_score_battery - 2
              )
            )
          )
         JOIN brands candidate_brand ON candidate_brand.id = candidate.brand_id
          AND candidate_brand.is_active = true
         JOIN marketplace_offers mo ON mo.phone_id = candidate.id
          AND mo.source = 'jiji'
          AND mo.is_active = true
          AND mo.price_ngn > 0
          AND mo.confidence_score >= 60
          AND mo.price_ngn <= FLOOR(
            a.target_price * (1 + LEAST(GREATEST(a.max_above_target_percent, 0), 25)::numeric / 100)
          )
         LEFT JOIN phone_variants pv ON pv.id = mo.variant_id
         WHERE mo.scraped_at > a.created_at
           AND (
             mo.created_at >= a.created_at
             OR mo.previous_price_ngn IS NULL
             OR mo.price_ngn < mo.previous_price_ngn
           )
           AND NOT EXISTS (
           SELECT 1
           FROM alert_notifications an
           WHERE an.alert_id = a.id
             AND an.matched_phone_id = candidate.id
             AND COALESCE(an.matched_variant_id, -1) = COALESCE(mo.variant_id, -1)
             AND an.source = 'jiji'
             AND an.alert_kind = CASE WHEN candidate.id = a.phone_id THEN 'exact_marketplace' ELSE 'nearby_marketplace' END
             AND an.created_at >= NOW() - INTERVAL '7 days'
         )
         ORDER BY
           a.id,
           candidate.id,
           CASE WHEN candidate.id = a.phone_id THEN 0 ELSE 1 END,
           mo.confidence_score DESC,
           mo.price_ngn ASC,
           mo.scraped_at DESC
       )
       SELECT
         alert_id,
         email,
         phone_name,
         phone_slug,
         matched_phone_id,
         matched_phone_name,
         matched_phone_slug,
         variant_id,
         variant_label,
         target_price,
         current_price,
         store,
         store_url,
         is_marketplace,
         alert_kind,
         verdict,
         verdict_label,
         verdict_note
       FROM (
         SELECT
           candidates.*,
           ROW_NUMBER() OVER (
             PARTITION BY alert_id
             ORDER BY
               CASE alert_kind
                 WHEN 'exact_marketplace' THEN 0
                 WHEN 'nearby_trusted' THEN 1
                 ELSE 2
               END,
               CASE WHEN current_price <= target_price THEN 0 ELSE 1 END,
               ABS(price_delta) ASC,
               scraped_at DESC
           ) AS alert_rank
         FROM (
           SELECT * FROM marketplace_candidates
           UNION ALL
           SELECT * FROM trusted_candidates
         ) candidates
       ) ranked_candidates
       WHERE alert_rank = 1
       ORDER BY
         CASE alert_kind
           WHEN 'exact_marketplace' THEN 0
           WHEN 'nearby_trusted' THEN 1
           ELSE 2
         END,
         CASE WHEN current_price <= target_price THEN 0 ELSE 1 END,
         ABS(price_delta) ASC,
         scraped_at DESC
       LIMIT $1`,
      [SMART_NEARBY_LIMIT]
    )

    return result.rows
  },

  reserveNotification: async (alert: TriggeredAlert): Promise<number | null> => {
    const notificationKey = [
      getWeekKey(),
      alert.alert_id,
      alert.matched_phone_id ?? 0,
      alert.variant_id ?? 'base',
      alert.store,
      alert.alert_kind,
    ].join(':')

    const result = await pool.query<{ id: number }>(
      `INSERT INTO alert_notifications (
         alert_id,
         user_id,
         matched_phone_id,
         matched_variant_id,
         source,
         alert_kind,
         verdict,
         current_price,
         target_price,
         store_url,
         notification_key
       )
       SELECT
         $1,
         a.user_id,
         $2,
         $3,
         $4,
         $5,
         $6,
         $7,
         $8,
         $9,
         $10
       FROM price_alerts a
       WHERE a.id = $1
       ON CONFLICT (notification_key) DO NOTHING
       RETURNING id`,
      [
        alert.alert_id,
        alert.matched_phone_id ?? alert.alert_id,
        alert.variant_id,
        alert.store,
        alert.alert_kind,
        alert.verdict,
        alert.current_price,
        alert.target_price,
        alert.store_url,
        notificationKey,
      ]
    )

    return result.rows[0]?.id ?? null
  },

  markNotificationSent: async (id: number): Promise<void> => {
    await pool.query(
      `UPDATE alert_notifications
       SET sent_at = NOW()
       WHERE id = $1`,
      [id]
    )
  },

  // Marks an alert as triggered after the email is sent.
  markTriggered: async (id: number): Promise<void> => {
    await pool.query(
      `UPDATE price_alerts
       SET triggered_at = NOW(),
           is_active = false
       WHERE id = $1`,
      [id]
    )
  },
}

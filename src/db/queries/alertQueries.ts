// decide-api/src/db/queries/alertQueries.ts

import pool from '../../config/db'
import {
  CreateOwnedAlertInput,
  PriceAlert,
  TriggeredAlert,
} from '../../types'

export const alertQueries = {
  insertOwned: async (input: CreateOwnedAlertInput): Promise<PriceAlert> => {
    const result = await pool.query<PriceAlert>(
      `INSERT INTO price_alerts (phone_id, user_id, email, target_price, store)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [
        input.phone_id,
        input.user_id,
        input.email,
        input.target_price,
        input.store ?? null,
      ]
    )
    return result.rows[0]
  },

  findActiveByUserId: async (userId: string): Promise<PriceAlert[]> => {
    const result = await pool.query<PriceAlert>(
      `SELECT
         a.id,
         a.phone_id,
         a.user_id,
         a.email,
         a.target_price,
         a.store,
         a.is_active,
         a.triggered_at,
         a.created_at,
         p.name AS phone_name
       FROM price_alerts a
       JOIN phones p ON p.id = a.phone_id
       WHERE a.user_id = $1
         AND a.is_active = true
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
         a.target_price,
         pr.price_ngn  AS current_price,
         pr.store,
         pr.url        AS store_url
       FROM price_alerts a
       JOIN phones p ON p.id = a.phone_id
       JOIN LATERAL (
         SELECT DISTINCT ON (store)
           store,
           price_ngn,
           url
         FROM prices
         WHERE phone_id = a.phone_id
           AND price_ngn <= a.target_price
           AND (a.store IS NULL OR store = a.store)
         ORDER BY store, scraped_at DESC
       ) pr ON true
       WHERE a.is_active = true
         AND a.triggered_at IS NULL`,
    )
    return result.rows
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

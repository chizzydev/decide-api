// decide-api/src/db/queries/priceQueries.ts

import pool from '../../config/db'
import { PriceRecord, CurrentPrice } from '../../types'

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
      `SELECT DISTINCT ON (store)
         store,
         price_ngn,
         url,
         in_stock,
         scraped_at
       FROM prices
       WHERE phone_id = $1
       ORDER BY store, scraped_at DESC`,
      [phone_id]
    )
    return result.rows
  },

  // Returns the single lowest current price across all stores for a phone.
  // Used by the recommendation engine to determine budget eligibility.
  findLowestCurrentPrice: async (phone_id: number): Promise<number | null> => {
    const result = await pool.query<{ min_price: number }>(
      `SELECT MIN(latest.price_ngn) AS min_price
       FROM (
         SELECT DISTINCT ON (store)
           store,
           price_ngn
         FROM prices
         WHERE phone_id = $1
         ORDER BY store, scraped_at DESC
       ) AS latest`,
      [phone_id]
    )

    return result.rows[0]?.min_price ?? null
  },

  // Returns all active phone IDs that have at least one price record.
  // Used by the priceSync cron job to know which phones to scrape.
  findAllTrackedPhoneIds: async (): Promise<number[]> => {
    const result = await pool.query<{ id: number }>(
      `SELECT id
       FROM phones
       WHERE is_active = true
       ORDER BY id ASC`
    )
    return result.rows.map((row) => row.id)
  },

  // Returns the full price history for a phone on a specific store.
  // Used for the price history graph in Decide Pro.
  findHistoryByPhoneAndStore: async (
    phone_id: number,
    store: 'jumia' | 'konga' | 'slot'
  ): Promise<PriceRecord[]> => {
    const result = await pool.query<PriceRecord>(
      `SELECT *
       FROM prices
       WHERE phone_id = $1
         AND store = $2
       ORDER BY scraped_at ASC`,
      [phone_id, store]
    )
    return result.rows
  },
}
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
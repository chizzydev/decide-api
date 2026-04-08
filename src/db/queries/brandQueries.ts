// decide-api/src/db/queries/brandQueries.ts

import pool from '../../config/db'
import { Brand } from '../../types'

export const brandQueries = {

  findAll: async (): Promise<Brand[]> => {
    const result = await pool.query<Brand>(
      `SELECT *
       FROM brands
       WHERE is_active = true
       ORDER BY name ASC`
    )
    return result.rows
  },

  findBySlug: async (slug: string): Promise<Brand | null> => {
    const result = await pool.query<Brand>(
      `SELECT *
       FROM brands
       WHERE slug = $1
         AND is_active = true`,
      [slug]
    )
    return result.rows[0] ?? null
  },

  findByOsType: async (os_type: 'android' | 'ios'): Promise<Brand[]> => {
    const result = await pool.query<Brand>(
      `SELECT *
       FROM brands
       WHERE os_type = $1
         AND is_active = true
       ORDER BY name ASC`,
      [os_type]
    )
    return result.rows
  },
}
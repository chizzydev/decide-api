// decide-api/src/db/queries/reviewQueries.ts

import pool from '../../config/db'
import type { Review, CreateReviewInput } from '../../types'

export const reviewQueries = {

  getByPhoneId: async (phone_id: number): Promise<Review[]> => {
    const result = await pool.query<Review>(
      `SELECT
         r.id,
         r.phone_id,
         r.user_id,
         r.rating,
         r.title,
         r.comment,
         r.pros,
         r.cons,
         r.status,
         r.is_flagged,
         r.created_at,
         u.display_name  AS user_display_name,
         u.avatar_url    AS user_avatar_url
       FROM reviews r
       JOIN users u ON u.id = r.user_id
       WHERE r.phone_id = $1
         AND r.status    = 'approved'
         AND r.is_flagged = false
       ORDER BY r.created_at DESC`,
      [phone_id]
    )
    return result.rows
  },

  getAverageRating: async (phone_id: number): Promise<{ average: number; count: number }> => {
    const result = await pool.query<{ average: string; count: string }>(
      `SELECT
         ROUND(AVG(rating)::numeric, 1) AS average,
         COUNT(*)                        AS count
       FROM reviews
       WHERE phone_id  = $1
         AND status     = 'approved'
         AND is_flagged = false`,
      [phone_id]
    )
    return {
      average: parseFloat(result.rows[0]?.average ?? '0'),
      count:   parseInt(result.rows[0]?.count   ?? '0', 10),
    }
  },

  create: async (
    user_id: string,
    input:   CreateReviewInput
  ): Promise<Review> => {
    const result = await pool.query<Review>(
      `INSERT INTO reviews
         (phone_id, user_id, rating, title, comment, pros, cons)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [
        input.phone_id,
        user_id,
        input.rating,
        input.title   ?? null,
        input.comment,
        input.pros    ?? null,
        input.cons    ?? null,
      ]
    )
    return result.rows[0]
  },

  findByUserAndPhone: async (
    user_id:  string,
    phone_id: number
  ): Promise<Review | null> => {
    const result = await pool.query<Review>(
      `SELECT * FROM reviews WHERE user_id = $1 AND phone_id = $2`,
      [user_id, phone_id]
    )
    return result.rows[0] ?? null
  },

  flag: async (review_id: string): Promise<boolean> => {
    const result = await pool.query(
      `UPDATE reviews SET is_flagged = true WHERE id = $1`,
      [review_id]
    )
    return (result.rowCount ?? 0) > 0
  },

  getByUserId: async (user_id: string): Promise<Review[]> => {
    const result = await pool.query<Review>(
      `SELECT
         r.*,
         p.name AS phone_name,
         p.slug AS phone_slug
       FROM reviews r
       JOIN phones p ON p.id = r.phone_id
       WHERE r.user_id = $1
       ORDER BY r.created_at DESC`,
      [user_id]
    )
    return result.rows
  },

  deleteByIdAndUser: async (review_id: string, user_id: string): Promise<boolean> => {
    const result = await pool.query(
      `DELETE FROM reviews WHERE id = $1 AND user_id = $2`,
      [review_id, user_id]
    )
    return (result.rowCount ?? 0) > 0
  },

  // Admin only
  getAll: async (): Promise<Review[]> => {
    const result = await pool.query<Review>(
      `SELECT
         r.*,
         u.display_name AS user_display_name,
         u.avatar_url   AS user_avatar_url
       FROM reviews r
       JOIN users u ON u.id = r.user_id
       ORDER BY r.created_at DESC`
    )
    return result.rows
  },

  getFlagged: async (): Promise<Review[]> => {
    const result = await pool.query<Review>(
      `SELECT
         r.*,
         u.display_name AS user_display_name,
         u.avatar_url   AS user_avatar_url
       FROM reviews r
       JOIN users u ON u.id = r.user_id
       WHERE r.is_flagged = true
       ORDER BY r.created_at DESC`
    )
    return result.rows
  },

  setStatus: async (review_id: string, status: 'approved' | 'pending' | 'rejected'): Promise<boolean> => {
    const result = await pool.query(
      `UPDATE reviews SET status = $1 WHERE id = $2`,
      [status, review_id]
    )
    return (result.rowCount ?? 0) > 0
  },

  deleteById: async (review_id: string): Promise<boolean> => {
    const result = await pool.query(
      `DELETE FROM reviews WHERE id = $1`,
      [review_id]
    )
    return (result.rowCount ?? 0) > 0
  },

  unflag: async (review_id: string): Promise<boolean> => {
    const result = await pool.query(
      `UPDATE reviews SET is_flagged = false WHERE id = $1`,
      [review_id]
    )
    return (result.rowCount ?? 0) > 0
  },
}
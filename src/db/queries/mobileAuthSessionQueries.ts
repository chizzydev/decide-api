import crypto from 'crypto'
import pool from '../../config/db'
import type { MobileAuthSession } from '../../types'

const ensureSessionId = (session?: Partial<MobileAuthSession>): MobileAuthSession | null => {
  if (!session?.id) return null

  return {
    id: session.id,
    user_id: session.user_id ?? '',
    refresh_token_hash: session.refresh_token_hash ?? '',
    expires_at: session.expires_at ?? new Date(),
    created_at: session.created_at ?? new Date(),
    updated_at: session.updated_at ?? new Date(),
    revoked_at: session.revoked_at ?? null,
    last_used_at: session.last_used_at ?? null,
  }
}

export const mobileAuthSessionQueries = {
  create: async (
    userId: string,
    refreshTokenHash: string,
    expiresAt: Date
  ): Promise<MobileAuthSession> => {
    const id = crypto.randomUUID()

    const result = await pool.query<MobileAuthSession>(
      `INSERT INTO mobile_auth_sessions (id, user_id, refresh_token_hash, expires_at)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [id, userId, refreshTokenHash, expiresAt]
    )

    return ensureSessionId(result.rows[0])!
  },

  findActiveByRefreshTokenHash: async (
    refreshTokenHash: string
  ): Promise<MobileAuthSession | null> => {
    const result = await pool.query<MobileAuthSession>(
      `SELECT *
       FROM mobile_auth_sessions
       WHERE refresh_token_hash = $1
         AND revoked_at IS NULL
         AND expires_at > NOW()
       LIMIT 1`,
      [refreshTokenHash]
    )

    return ensureSessionId(result.rows[0] ?? null)
  },

  findActiveById: async (id: string): Promise<MobileAuthSession | null> => {
    const result = await pool.query<MobileAuthSession>(
      `SELECT *
       FROM mobile_auth_sessions
       WHERE id = $1
         AND revoked_at IS NULL
         AND expires_at > NOW()
       LIMIT 1`,
      [id]
    )

    return ensureSessionId(result.rows[0] ?? null)
  },

  listActiveByUserId: async (userId: string): Promise<MobileAuthSession[]> => {
    const result = await pool.query<MobileAuthSession>(
      `SELECT *
       FROM mobile_auth_sessions
       WHERE user_id = $1
         AND revoked_at IS NULL
         AND expires_at > NOW()
       ORDER BY created_at DESC`,
      [userId]
    )

    return result.rows
      .map((row) => ensureSessionId(row))
      .filter((row): row is MobileAuthSession => row !== null)
  },

  rotate: async (
    id: string,
    refreshTokenHash: string,
    expiresAt: Date
  ): Promise<MobileAuthSession | null> => {
    const result = await pool.query<MobileAuthSession>(
      `UPDATE mobile_auth_sessions
       SET refresh_token_hash = $2,
           expires_at = $3,
           last_used_at = NOW(),
           updated_at = NOW()
       WHERE id = $1
         AND revoked_at IS NULL
       RETURNING *`,
      [id, refreshTokenHash, expiresAt]
    )

    return ensureSessionId(result.rows[0] ?? null)
  },

  revokeByRefreshTokenHash: async (refreshTokenHash: string): Promise<void> => {
    await pool.query(
      `UPDATE mobile_auth_sessions
       SET revoked_at = NOW(),
           updated_at = NOW()
       WHERE refresh_token_hash = $1
        AND revoked_at IS NULL`,
      [refreshTokenHash]
    )
  },

  revokeByIdAndUserId: async (id: string, userId: string): Promise<boolean> => {
    const result = await pool.query(
      `UPDATE mobile_auth_sessions
       SET revoked_at = NOW(),
           updated_at = NOW()
       WHERE id = $1
         AND user_id = $2
         AND revoked_at IS NULL`,
      [id, userId]
    )

    return (result.rowCount ?? 0) > 0
  },

  revokeAllByUserId: async (
    userId: string,
    exceptSessionId?: string
  ): Promise<number> => {
    const params: Array<string> = [userId]
    const exceptClause = exceptSessionId
      ? (() => {
          params.push(exceptSessionId)
          return ' AND id <> $2'
        })()
      : ''

    const result = await pool.query(
      `UPDATE mobile_auth_sessions
       SET revoked_at = NOW(),
           updated_at = NOW()
       WHERE user_id = $1
         AND revoked_at IS NULL${exceptClause}`,
      params
    )

    return result.rowCount ?? 0
  },

  touchLastUsedById: async (id: string): Promise<void> => {
    await pool.query(
      `UPDATE mobile_auth_sessions
       SET last_used_at = NOW(),
           updated_at = NOW()
       WHERE id = $1
         AND revoked_at IS NULL
         AND (
           last_used_at IS NULL
           OR last_used_at < NOW() - INTERVAL '5 minutes'
         )`,
      [id]
    )
  },
}

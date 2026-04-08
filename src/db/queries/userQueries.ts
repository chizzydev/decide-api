// decide-api/src/db/queries/userQueries.ts

import pool from '../../config/db'
import { User, PublicUser } from '../../types'
import { AppError } from '../../utils/AppError'

const toPublic = (user: User): PublicUser => ({
  id:           user.id,
  email:        user.email,
  display_name: user.display_name,
  avatar_url:   user.avatar_url,
  provider:     user.provider,
  role:         user.role,
  created_at:   user.created_at.toISOString(),
})

export const userQueries = {

  findByEmail: async (email: string): Promise<User | null> => {
    const result = await pool.query<User>(
      `SELECT * FROM users WHERE email = $1`,
      [email.toLowerCase().trim()]
    )
    return result.rows[0] ?? null
  },

  findById: async (id: string): Promise<User | null> => {
    const result = await pool.query<User>(
      `SELECT * FROM users WHERE id = $1`,
      [id]
    )
    return result.rows[0] ?? null
  },

  findByGoogleSub: async (googleSub: string): Promise<User | null> => {
    const result = await pool.query<User>(
      `SELECT * FROM users WHERE google_sub = $1`,
      [googleSub]
    )
    return result.rows[0] ?? null
  },

  create: async (
    email:        string,
    passwordHash: string | null,
    displayName:  string | null,
    avatarUrl:    string | null,
    provider:     'credentials' | 'google'
  ): Promise<PublicUser> => {
    const result = await pool.query<User>(
      `INSERT INTO users (email, password_hash, display_name, avatar_url, provider)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [email.toLowerCase().trim(), passwordHash, displayName, avatarUrl, provider]
    )
    return toPublic(result.rows[0])
  },

  // Used by Google OAuth — upserts the user on every login
  upsertGoogleUser: async (
    googleSub:    string,
    email:       string,
    displayName: string | null,
    avatarUrl:   string | null
  ): Promise<PublicUser> => {
    const normalizedEmail = email.toLowerCase().trim()
    const existingByGoogleSub = await userQueries.findByGoogleSub(googleSub)

    if (existingByGoogleSub) {
      const result = await pool.query<User>(
        `UPDATE users
         SET email = $1,
             display_name = COALESCE($2, display_name),
             avatar_url = COALESCE($3, avatar_url),
             provider = 'google',
             google_sub = $4
         WHERE id = $5
         RETURNING *`,
        [normalizedEmail, displayName, avatarUrl, googleSub, existingByGoogleSub.id]
      )
      return toPublic(result.rows[0])
    }

    const existingByEmail = await userQueries.findByEmail(normalizedEmail)

    if (existingByEmail) {
      if (existingByEmail.provider !== 'google') {
        throw new AppError(
          'This email is already registered with Decide password sign-in. Use email and password for this account.',
          409
        )
      }

      if (existingByEmail.google_sub && existingByEmail.google_sub !== googleSub) {
        throw new AppError(
          'This Google account does not match the Decide account already linked to this email.',
          409
        )
      }

      const result = await pool.query<User>(
        `UPDATE users
         SET google_sub = $1,
             display_name = COALESCE($2, display_name),
             avatar_url = COALESCE($3, avatar_url),
             provider = 'google'
         WHERE id = $4
         RETURNING *`,
        [googleSub, displayName, avatarUrl, existingByEmail.id]
      )
      return toPublic(result.rows[0])
    }

    const result = await pool.query<User>(
      `INSERT INTO users (email, google_sub, display_name, avatar_url, provider)
       VALUES ($1, $2, $3, $4, 'google')
       RETURNING *`,
      [normalizedEmail, googleSub, displayName, avatarUrl]
    )
    return toPublic(result.rows[0])
  },

  setResetToken: async (
    email:   string,
    token:   string,
    expires: Date
  ): Promise<boolean> => {
    const result = await pool.query(
      `UPDATE users
       SET reset_token = $1, reset_expires = $2
       WHERE email = $3`,
      [token, expires, email.toLowerCase().trim()]
    )
    return (result.rowCount ?? 0) > 0
  },

  resetPassword: async (
    token:        string,
    passwordHash: string
  ): Promise<boolean> => {
    const result = await pool.query(
      `UPDATE users
       SET password_hash = $1,
           reset_token   = NULL,
           reset_expires = NULL
       WHERE reset_token   = $2
         AND reset_expires > NOW()`,
      [passwordHash, token]
    )
    return (result.rowCount ?? 0) > 0
  },

  findByResetToken: async (token: string): Promise<User | null> => {
    const result = await pool.query<User>(
      `SELECT * FROM users
       WHERE reset_token   = $1
         AND reset_expires > NOW()`,
      [token]
    )
    return result.rows[0] ?? null
  },

  updateDisplayName: async (id: string, displayName: string): Promise<PublicUser | null> => {
    const result = await pool.query<User>(
      `UPDATE users SET display_name = $1 WHERE id = $2 RETURNING *`,
      [displayName, id]
    )
    return result.rows[0] ? toPublic(result.rows[0]) : null
  },

  updatePasswordHashById: async (id: string, passwordHash: string): Promise<boolean> => {
    const result = await pool.query(
      `UPDATE users SET password_hash = $1 WHERE id = $2`,
      [passwordHash, id]
    )
    return (result.rowCount ?? 0) > 0
  },

  deleteById: async (id: string): Promise<boolean> => {
    const result = await pool.query(
      `DELETE FROM users WHERE id = $1`,
      [id]
    )
    return (result.rowCount ?? 0) > 0
  },

  toPublic,
}

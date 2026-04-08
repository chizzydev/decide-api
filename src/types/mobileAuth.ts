import type { PublicUser, UserProvider, UserRole } from './user'

export interface MobileAccessTokenPayload {
  sub: string
  sid?: string
  email: string
  role: UserRole
  provider: UserProvider
  type: 'access'
  iat: number
  exp: number
}

export interface MobileAuthSession {
  id: string
  user_id: string
  refresh_token_hash: string
  expires_at: Date
  created_at: Date
  updated_at: Date
  revoked_at: Date | null
  last_used_at: Date | null
}

export interface MobileAuthResponse {
  user: PublicUser
  access_token: string
  refresh_token: string
  access_token_expires_at: string
  refresh_token_expires_at: string
}

export interface MobileAuthenticatedUser {
  id: string
  email: string
  role: UserRole
  provider: UserProvider
}

export interface MobileSessionSummary {
  id: string
  created_at: string
  updated_at: string
  expires_at: string
  last_used_at: string | null
  current: boolean
}

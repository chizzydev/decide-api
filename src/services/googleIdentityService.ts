import { OAuth2Client } from 'google-auth-library'

import { env } from '../config/env'
import { AppError } from '../utils/AppError'
import {
  auditLogger,
  type AuditRequestContext,
} from '../utils/auditLogger'

const GOOGLE_REAUTH_MAX_AGE_SECONDS =
  env.GOOGLE_REAUTH_MAX_AGE_MINUTES * 60

const allowedGoogleAudiences = Array.from(
  new Set(
    [env.GOOGLE_CLIENT_ID, ...env.GOOGLE_CLIENT_IDS].filter(
      (value): value is string => Boolean(value)
    )
  )
)

const googleClient = allowedGoogleAudiences.length > 0
  ? new OAuth2Client(allowedGoogleAudiences[0])
  : null

export interface VerifiedGoogleIdentity {
  sub: string
  email: string
  display_name: string | null
  avatar_url: string | null
  issued_at: number
}

const requireGoogleClient = () => {
  if (allowedGoogleAudiences.length === 0 || !googleClient) {
    auditLogger.error('google_auth.backend_not_configured')
    throw new AppError('Google auth is not configured on the backend.', 503)
  }

  return {
    client: googleClient,
    audiences: allowedGoogleAudiences,
  }
}

export const googleIdentityService = {
  verifyIdToken: async (
    idToken: string,
    options?: {
      expectedSub?: string
      expectedEmail?: string
      requireRecentAuth?: boolean
      requestContext?: AuditRequestContext
    }
  ): Promise<VerifiedGoogleIdentity> => {
    const { client, audiences } = requireGoogleClient()

    const ticket = await client.verifyIdToken({
      idToken,
      audience: audiences,
    })

    const payload = ticket.getPayload()

    if (!payload?.sub || !payload.email || payload.email_verified !== true) {
      auditLogger.warn('google_auth.identity_unverified', {
        ...options?.requestContext,
      })
      throw new AppError('Google identity could not be verified.', 401)
    }

    if (options?.expectedSub && payload.sub !== options.expectedSub) {
      auditLogger.warn('google_auth.sub_mismatch', {
        ...options.requestContext,
        expected_sub: options.expectedSub,
        received_sub: payload.sub,
      })
      throw new AppError('Google account did not match this Decide account.', 403)
    }

    if (
      options?.expectedEmail &&
      payload.email.toLowerCase() !== options.expectedEmail.toLowerCase()
    ) {
      auditLogger.warn('google_auth.email_mismatch', {
        ...options.requestContext,
        expected_email: options.expectedEmail,
        email: payload.email,
      })
      throw new AppError('Google account did not match this Decide account.', 403)
    }

    if (options?.requireRecentAuth) {
      const issuedAt = payload.iat
      if (!issuedAt) {
        auditLogger.warn('google_auth.reauth_missing_iat', {
          ...options.requestContext,
          email: payload.email,
          sub: payload.sub,
        })
        throw new AppError('Google re-auth token is missing issued-at data.', 401)
      }

      const ageSeconds = Math.floor(Date.now() / 1000) - issuedAt
      if (ageSeconds > GOOGLE_REAUTH_MAX_AGE_SECONDS) {
        auditLogger.warn('google_auth.reauth_expired', {
          ...options.requestContext,
          email: payload.email,
          sub: payload.sub,
          age_seconds: ageSeconds,
        })
        throw new AppError('Google re-auth expired. Please confirm with Google again.', 401)
      }
    }

    return {
      sub: payload.sub,
      email: payload.email.toLowerCase(),
      display_name: payload.name ?? null,
      avatar_url: payload.picture ?? null,
      issued_at: payload.iat ?? Math.floor(Date.now() / 1000),
    }
  },
}

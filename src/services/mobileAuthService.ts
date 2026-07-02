import bcrypt from 'bcrypt'
import crypto from 'crypto'
import { env } from '../config/env'
import { mobileAuthSessionQueries } from '../db/queries/mobileAuthSessionQueries'
import { userQueries } from '../db/queries/userQueries'
import {
  googleIdentityService,
  type VerifiedGoogleIdentity,
} from './googleIdentityService'
import type {
  MobileAccessTokenPayload,
  MobileAuthResponse,
  MobileSessionSummary,
  PublicUser,
} from '../types'
import type {
  GoogleAuthInput,
  LoginInput,
  RegisterInput,
} from '../validators/authValidator'
import { AppError } from '../utils/AppError'
import {
  auditLogger,
  type AuditRequestContext,
} from '../utils/auditLogger'
import { authService } from './authService'
import { authSecurityService } from './authSecurityService'

const ACCESS_TOKEN_PREFIX = 'decide-mobile'
const ACCESS_TOKEN_TYPE = 'access'
const ACCESS_TOKEN_TTL_MS = env.MOBILE_ACCESS_TOKEN_TTL_MINUTES * 60 * 1000
const REFRESH_TOKEN_TTL_MS = env.MOBILE_REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000
const REFRESH_TOKEN_BYTES = 48

const toBase64Url = (value: string) =>
  Buffer.from(value, 'utf8').toString('base64url')

const fromBase64Url = (value: string) =>
  Buffer.from(value, 'base64url').toString('utf8')

const signValue = (value: string, secret: string) =>
  crypto.createHmac('sha256', secret).update(value).digest('base64url')

const isValidSignature = (providedSignature: string, expectedSignature: string) => {
  const providedBuffer = Buffer.from(providedSignature)
  const expectedBuffer = Buffer.from(expectedSignature)

  if (providedBuffer.length !== expectedBuffer.length) return false

  return crypto.timingSafeEqual(providedBuffer, expectedBuffer)
}

const createAccessTokenPayload = (
  user: PublicUser,
  sessionId: string
): MobileAccessTokenPayload => {
  const issuedAt = Date.now()

  return {
    sub: user.id,
    sid: sessionId,
    email: user.email,
    role: user.role,
    provider: user.provider,
    type: ACCESS_TOKEN_TYPE,
    iat: Math.floor(issuedAt / 1000),
    exp: Math.floor((issuedAt + ACCESS_TOKEN_TTL_MS) / 1000),
  }
}

const createAccessToken = (user: PublicUser, sessionId: string) => {
  const payload = createAccessTokenPayload(user, sessionId)
  const payloadJson = JSON.stringify(payload)
  const encodedPayload = toBase64Url(payloadJson)
  const signature = signValue(encodedPayload, env.MOBILE_ACCESS_TOKEN_SECRET)

  return {
    token: `${ACCESS_TOKEN_PREFIX}.${encodedPayload}.${signature}`,
    expiresAt: new Date(payload.exp * 1000),
  }
}

const createRefreshToken = () => crypto.randomBytes(REFRESH_TOKEN_BYTES).toString('base64url')

const hashRefreshToken = (token: string) =>
  crypto.createHash('sha256').update(token).digest('hex')

const buildAuthResponse = async (
  user: PublicUser
): Promise<MobileAuthResponse> => {
  const refreshToken = createRefreshToken()
  const refreshTokenExpiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_MS)

  const session = await mobileAuthSessionQueries.create(
    user.id,
    hashRefreshToken(refreshToken),
    refreshTokenExpiresAt
  )

  const {
    token: accessToken,
    expiresAt: accessTokenExpiresAt,
  } = createAccessToken(user, session.id)

  return {
    user,
    access_token: accessToken,
    refresh_token: refreshToken,
    access_token_expires_at: accessTokenExpiresAt.toISOString(),
    refresh_token_expires_at: refreshTokenExpiresAt.toISOString(),
  }
}

type AuthAttemptContext = AuditRequestContext & {
  email?: string
}

export const mobileAuthService = {
  issueSessionForUser: async (user: PublicUser): Promise<MobileAuthResponse> =>
    buildAuthResponse(user),

  register: async (
    input: RegisterInput,
    context: AuthAttemptContext = {}
  ): Promise<PublicUser> => {
    const existing = await userQueries.findByEmail(input.email)
    if (existing) {
      auditLogger.warn('mobile_auth.register_rejected', {
        ...context,
        email: input.email,
        reason: 'email_already_exists',
      })
      throw new AppError('An account with this email already exists.', 409)
    }

    const user = await authService.register(input, context)

    auditLogger.info('mobile_auth.registered', {
      ...context,
      user_id: user.id,
      email: user.email,
      provider: user.provider,
    })

    return user
  },

  login: async (
    { email, password }: LoginInput,
    context: AuthAttemptContext = {}
  ): Promise<MobileAuthResponse> => {
    await authSecurityService.assertLoginAttemptAllowed({
      ...context,
      email,
    })

    const user = await userQueries.findByEmail(email)
    if (!user || !user.password_hash) {
      auditLogger.warn('mobile_auth.login_rejected', {
        ...context,
        email,
        reason: 'invalid_credentials',
      })
      throw new AppError('Invalid email or password.', 401)
    }

    if (user.provider === 'credentials' && !user.email_verified_at) {
      auditLogger.warn('mobile_auth.login_rejected', {
        ...context,
        email,
        user_id: user.id,
        provider: user.provider,
        reason: 'email_not_verified',
      })
      throw new AppError('Please verify your email before signing in.', 403)
    }

    const isValid = await bcrypt.compare(password, user.password_hash)
    if (!isValid) {
      auditLogger.warn('mobile_auth.login_rejected', {
        ...context,
        email,
        reason: 'invalid_credentials',
      })
      throw new AppError('Invalid email or password.', 401)
    }

    auditLogger.info('mobile_auth.logged_in', {
      ...context,
      user_id: user.id,
      email: user.email,
      provider: user.provider,
    })

    return buildAuthResponse(userQueries.toPublic(user))
  },

  google: async (
    { id_token }: GoogleAuthInput,
    context: AuditRequestContext = {}
  ): Promise<MobileAuthResponse> => {
    await authSecurityService.assertGoogleAttemptAllowed(context)

    let identity: VerifiedGoogleIdentity

    try {
      identity = await googleIdentityService.verifyIdToken(id_token, {
        requestContext: context,
      })
    } catch (error) {
      auditLogger.warn('mobile_auth.google_rejected', {
        ...context,
        reason: error instanceof Error ? error.message : 'google_auth_failed',
      })
      throw error
    }

    const user = await userQueries.upsertGoogleUser(
      identity.sub,
      identity.email,
      identity.display_name,
      identity.avatar_url
    )

    auditLogger.info('mobile_auth.google_session_issued', {
      ...context,
      user_id: user.id,
      email: user.email,
      provider: user.provider,
      google_sub: identity.sub,
    })

    return buildAuthResponse(user)
  },

  refresh: async (
    refreshToken: string,
    context: AuditRequestContext = {}
  ): Promise<MobileAuthResponse> => {
    await authSecurityService.assertRefreshAttemptAllowed(context)

    const refreshTokenHash = hashRefreshToken(refreshToken)
    const session = await mobileAuthSessionQueries.findActiveByRefreshTokenHash(refreshTokenHash)

    if (!session) {
      auditLogger.warn('mobile_auth.refresh_rejected', {
        ...context,
        reason: 'invalid_or_expired_refresh_token',
      })
      throw new AppError('Refresh token is invalid or has expired.', 401)
    }

    const user = await userQueries.findById(session.user_id)
    if (!user) {
      auditLogger.warn('mobile_auth.refresh_rejected', {
        ...context,
        session_id: session.id,
        user_id: session.user_id,
        reason: 'user_not_found',
      })
      throw new AppError('Account not found.', 401)
    }

    const publicUser = userQueries.toPublic(user)
    const refreshTokenExpiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_MS)

    const extendedSession = await mobileAuthSessionQueries.extend(
      session.id,
      refreshTokenExpiresAt
    )

    if (!extendedSession) {
      auditLogger.warn('mobile_auth.refresh_rejected', {
        ...context,
        session_id: session.id,
        user_id: publicUser.id,
        reason: 'invalid_or_expired_refresh_token',
      })
      throw new AppError('Refresh token is invalid or has expired.', 401)
    }

    auditLogger.info('mobile_auth.session_refreshed', {
      ...context,
      session_id: session.id,
      user_id: publicUser.id,
      email: publicUser.email,
      provider: publicUser.provider,
    })

    const {
      token: accessToken,
      expiresAt: accessTokenExpiresAt,
    } = createAccessToken(publicUser, session.id)

    return {
      user: publicUser,
      access_token: accessToken,
      refresh_token: refreshToken,
      access_token_expires_at: accessTokenExpiresAt.toISOString(),
      refresh_token_expires_at: refreshTokenExpiresAt.toISOString(),
    }
  },

  logout: async (
    refreshToken: string,
    context: AuditRequestContext = {}
  ): Promise<void> => {
    const refreshTokenHash = hashRefreshToken(refreshToken)
    const session =
      await mobileAuthSessionQueries.findActiveByRefreshTokenHash(refreshTokenHash)

    if (!session) {
      auditLogger.warn('mobile_auth.logout_rejected', {
        ...context,
        reason: 'invalid_or_expired_refresh_token',
      })
      return
    }

    await mobileAuthSessionQueries.revokeByRefreshTokenHash(refreshTokenHash)
    auditLogger.info('mobile_auth.logged_out', {
      ...context,
      session_id: session.id,
      user_id: session.user_id,
    })
  },

  getCurrentUser: async (userId: string): Promise<PublicUser> => {
    const user = await userQueries.findById(userId)
    if (!user) {
      throw new AppError('Account not found.', 404)
    }

    return userQueries.toPublic(user)
  },

  getActiveSessions: async (
    userId: string,
    currentSessionId?: string
  ): Promise<MobileSessionSummary[]> => {
    const sessions = await mobileAuthSessionQueries.listActiveByUserId(userId)

    return sessions.map((session) => ({
      id: session.id,
      created_at: session.created_at.toISOString(),
      updated_at: session.updated_at.toISOString(),
      expires_at: session.expires_at.toISOString(),
      last_used_at: session.last_used_at ? session.last_used_at.toISOString() : null,
      current: session.id === currentSessionId,
    }))
  },

  revokeSession: async (
    userId: string,
    sessionId: string,
    currentSessionId?: string
  ): Promise<{ revoked_current_session: boolean }> => {
    const revoked = await mobileAuthSessionQueries.revokeByIdAndUserId(
      sessionId,
      userId
    )

    if (!revoked) {
      auditLogger.warn('mobile_auth.session_revoke_rejected', {
        user_id: userId,
        session_id: sessionId,
        reason: 'not_found_or_not_owned',
      })
      throw new AppError('Session not found or does not belong to this account.', 404)
    }

    auditLogger.warn('mobile_auth.session_revoked', {
      user_id: userId,
      session_id: sessionId,
      revoked_current_session: sessionId === currentSessionId,
    })

    return {
      revoked_current_session: sessionId === currentSessionId,
    }
  },

  revokeOtherSessions: async (
    userId: string,
    currentSessionId?: string
  ): Promise<{ revoked_count: number }> => {
    const revokedCount = await mobileAuthSessionQueries.revokeAllByUserId(
      userId,
      currentSessionId
    )

    auditLogger.warn('mobile_auth.other_sessions_revoked', {
      user_id: userId,
      session_id: currentSessionId,
      revoked_count: revokedCount,
    })

    return { revoked_count: revokedCount }
  },

  verifyAccessToken: (token: string): MobileAccessTokenPayload => {
    const [prefix, encodedPayload, providedSignature] = token.split('.')

    if (!prefix || !encodedPayload || !providedSignature || prefix !== ACCESS_TOKEN_PREFIX) {
      throw new AppError('Access token is invalid.', 401)
    }

    const expectedSignature = signValue(encodedPayload, env.MOBILE_ACCESS_TOKEN_SECRET)
    if (!isValidSignature(providedSignature, expectedSignature)) {
      throw new AppError('Access token is invalid.', 401)
    }

    const payload = JSON.parse(fromBase64Url(encodedPayload)) as MobileAccessTokenPayload

    if (payload.type !== ACCESS_TOKEN_TYPE || payload.exp * 1000 <= Date.now()) {
      throw new AppError('Access token has expired.', 401)
    }

    return payload
  },
}

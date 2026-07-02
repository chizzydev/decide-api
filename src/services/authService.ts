import bcrypt from 'bcrypt'
import crypto from 'crypto'

import { mobileAuthSessionQueries } from '../db/queries/mobileAuthSessionQueries'
import { userQueries } from '../db/queries/userQueries'
import type { PublicUser, RegisterInput } from '../types'
import { AppError } from '../utils/AppError'
import {
  auditLogger,
  type AuditRequestContext,
} from '../utils/auditLogger'
import { emailService } from './emailService'
import { googleIdentityService } from './googleIdentityService'

const SALT_ROUNDS = 12
const EMAIL_VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000

const createEmailVerificationToken = () => crypto.randomBytes(32).toString('hex')

const createEmailVerificationExpiry = () =>
  new Date(Date.now() + EMAIL_VERIFICATION_TTL_MS)

const sendVerificationEmail = async (
  user: PublicUser,
  token: string,
  requestContext: AuditRequestContext = {}
) => {
  try {
    await emailService.sendEmailVerification({
      to: user.email,
      name: user.display_name ?? user.email,
      token,
    })
  } catch (error) {
    auditLogger.error('email_verification.email_failed', {
      ...requestContext,
      user_id: user.id,
      email: user.email,
      provider: user.provider,
      reason: error instanceof Error ? error.message : 'email_delivery_failed',
    })
    throw new AppError(
      'We created your account, but could not send the verification email right now. Please request a new verification email shortly.',
      503
    )
  }

  auditLogger.info('email_verification.email_sent', {
    ...requestContext,
    user_id: user.id,
    email: user.email,
    provider: user.provider,
  })
}

export const authService = {
  register: async (
    input: RegisterInput,
    requestContext: AuditRequestContext = {}
  ): Promise<PublicUser> => {
    const existing = await userQueries.findByEmail(input.email)
    if (existing) {
      throw new AppError('An account with this email already exists.', 409)
    }

    const passwordHash = await bcrypt.hash(input.password, SALT_ROUNDS)
    const verificationToken = createEmailVerificationToken()
    const verificationExpires = createEmailVerificationExpiry()

    const user = await userQueries.create(
      input.email,
      passwordHash,
      input.display_name ?? null,
      null,
      'credentials',
      {
        emailVerificationToken: verificationToken,
        emailVerificationExpires: verificationExpires,
      }
    )

    await sendVerificationEmail(user, verificationToken, requestContext)

    return user
  },

  validateCredentials: async (
    email: string,
    password: string
  ): Promise<PublicUser | null> => {
    const user = await userQueries.findByEmail(email)
    if (!user || !user.password_hash) return null

    if (user.provider === 'credentials' && !user.email_verified_at) {
      auditLogger.warn('auth.login_rejected', {
        email,
        user_id: user.id,
        provider: user.provider,
        reason: 'email_not_verified',
      })
      throw new AppError('Please verify your email before signing in.', 403)
    }

    const valid = await bcrypt.compare(password, user.password_hash)
    if (!valid) return null

    return userQueries.toPublic(user)
  },

  verifyEmail: async (
    token: string,
    requestContext: AuditRequestContext = {}
  ): Promise<PublicUser> => {
    const user = await userQueries.findByEmailVerificationToken(token)

    if (!user) {
      auditLogger.warn('email_verification.rejected', {
        ...requestContext,
        reason: 'invalid_or_expired_token',
      })
      throw new AppError('This verification link is invalid or has expired.', 400)
    }

    const verified = await userQueries.verifyEmailByToken(token)

    if (!verified) {
      auditLogger.warn('email_verification.rejected', {
        ...requestContext,
        user_id: user.id,
        email: user.email,
        provider: user.provider,
        reason: 'invalid_or_expired_token',
      })
      throw new AppError('This verification link is invalid or has expired.', 400)
    }

    auditLogger.info('email_verification.completed', {
      ...requestContext,
      user_id: verified.id,
      email: verified.email,
      provider: verified.provider,
    })

    return userQueries.toPublic(verified)
  },

  resendVerification: async (
    email: string,
    requestContext: AuditRequestContext = {}
  ): Promise<void> => {
    const user = await userQueries.findByEmail(email)

    if (!user || user.provider !== 'credentials' || user.email_verified_at) {
      auditLogger.info('email_verification.resend_ignored', {
        ...requestContext,
        email,
        reason: !user
          ? 'email_not_found'
          : user.provider !== 'credentials'
            ? 'non_credentials_account'
            : 'already_verified',
      })
      return
    }

    const verificationToken = createEmailVerificationToken()
    const verificationExpires = createEmailVerificationExpiry()

    const tokenSaved = await userQueries.setEmailVerificationToken(
      user.email,
      verificationToken,
      verificationExpires
    )

    if (!tokenSaved) {
      auditLogger.info('email_verification.resend_ignored', {
        ...requestContext,
        user_id: user.id,
        email: user.email,
        provider: user.provider,
        reason: 'token_not_saved',
      })
      return
    }

    await sendVerificationEmail(
      userQueries.toPublic(user),
      verificationToken,
      requestContext
    )
  },

  forgotPassword: async (
    email: string,
    requestContext: AuditRequestContext = {}
  ): Promise<void> => {
    auditLogger.info('password_reset.requested', {
      ...requestContext,
      email,
    })

    const user = await userQueries.findByEmail(email)

    if (!user) {
      auditLogger.info('password_reset.request_ignored', {
        ...requestContext,
        email,
        reason: 'email_not_found',
      })
      return
    }

    if (user.provider !== 'credentials') {
      auditLogger.info('password_reset.request_ignored', {
        ...requestContext,
        user_id: user.id,
        email: user.email,
        provider: user.provider,
        reason: 'non_credentials_account',
      })
      return
    }

    const token = crypto.randomBytes(32).toString('hex')
    const expires = new Date(Date.now() + 60 * 60 * 1000)

    await userQueries.setResetToken(email, token, expires)

    try {
      await emailService.sendPasswordReset({
        to: user.email,
        name: user.display_name ?? user.email,
        token,
      })
    } catch (error) {
      auditLogger.error('password_reset.email_failed', {
        ...requestContext,
        user_id: user.id,
        email: user.email,
        provider: user.provider,
        reason: error instanceof Error ? error.message : 'email_delivery_failed',
      })
      throw new AppError(
        'We could not send the password reset email right now. Please try again shortly.',
        503
      )
    }

    auditLogger.info('password_reset.email_sent', {
      ...requestContext,
      user_id: user.id,
      email: user.email,
      provider: user.provider,
    })
  },

  resetPassword: async (
    token: string,
    newPassword: string,
    requestContext: AuditRequestContext = {}
  ): Promise<void> => {
    const user = await userQueries.findByResetToken(token)
    if (!user) {
      auditLogger.warn('password_reset.reset_rejected', {
        ...requestContext,
        reason: 'invalid_or_expired_token',
      })
      throw new AppError('This reset link is invalid or has expired.', 400)
    }

    const passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS)
    const updated = await userQueries.resetPassword(token, passwordHash)

    if (!updated) {
      auditLogger.warn('password_reset.reset_rejected', {
        ...requestContext,
        user_id: user.id,
        email: user.email,
        provider: user.provider,
        reason: 'invalid_or_expired_token',
      })
      throw new AppError('This reset link is invalid or has expired.', 400)
    }

    const revokedSessions = await mobileAuthSessionQueries.revokeAllByUserId(
      user.id
    )

    auditLogger.info('password_reset.completed', {
      ...requestContext,
      user_id: user.id,
      email: user.email,
      provider: user.provider,
      revoked_sessions: revokedSessions,
    })
  },

  updateProfile: async (
    id: string,
    displayName: string
  ): Promise<PublicUser | null> => userQueries.updateDisplayName(id, displayName),

  changePassword: async (
    id: string,
    currentPassword: string,
    newPassword: string
  ): Promise<void> => {
    const user = await userQueries.findById(id)
    if (!user || !user.password_hash) {
      auditLogger.warn('account.password_change_rejected', {
        user_id: id,
        reason: 'account_not_found_or_social_login',
      })
      throw new AppError('Account not found or uses social login.', 400)
    }

    const valid = await bcrypt.compare(currentPassword, user.password_hash)
    if (!valid) {
      auditLogger.warn('account.password_change_rejected', {
        user_id: id,
        provider: user.provider,
        reason: 'invalid_current_password',
      })
      throw new AppError('Current password is incorrect.', 400)
    }

    const newHash = await bcrypt.hash(newPassword, SALT_ROUNDS)
    await userQueries.updatePasswordHashById(id, newHash)

    auditLogger.info('account.password_changed', {
      user_id: id,
      provider: user.provider,
      email: user.email,
    })
  },

  deleteAccount: async (
    id: string,
    options: {
      confirmation_text: string
      current_password?: string
      google_id_token?: string
      provider?: 'credentials' | 'google'
      requestContext?: AuditRequestContext
    }
  ): Promise<void> => {
    const user = await userQueries.findById(id)
    if (!user) {
      auditLogger.warn('account.delete_rejected', {
        user_id: id,
        reason: 'account_not_found',
      })
      throw new AppError('Account not found.', 404)
    }

    if (options.confirmation_text.trim().toUpperCase() !== 'DELETE') {
      auditLogger.warn('account.delete_rejected', {
        user_id: id,
        provider: user.provider,
        email: user.email,
        reason: 'invalid_confirmation_text',
      })
      throw new AppError('Type DELETE to confirm account deletion.', 400)
    }

    const provider = options.provider ?? user.provider

    if (provider === 'credentials') {
      if (!user.password_hash) {
        auditLogger.warn('account.delete_rejected', {
          user_id: id,
          provider,
          email: user.email,
          reason: 'credentials_password_hash_missing',
        })
        throw new AppError('Current password confirmation is required.', 400)
      }

      if (!options.current_password) {
        auditLogger.warn('account.delete_rejected', {
          user_id: id,
          provider,
          email: user.email,
          reason: 'current_password_missing',
        })
        throw new AppError(
          'Current password is required to delete this account.',
          400
        )
      }

      const valid = await bcrypt.compare(
        options.current_password,
        user.password_hash
      )
      if (!valid) {
        auditLogger.warn('account.delete_rejected', {
          user_id: id,
          provider,
          email: user.email,
          reason: 'invalid_current_password',
        })
        throw new AppError('Current password is incorrect.', 400)
      }
    } else if (provider === 'google') {
      if (!options.google_id_token) {
        auditLogger.warn('account.delete_rejected', {
          user_id: id,
          provider,
          email: user.email,
          reason: 'google_reauth_token_missing',
        })
        throw new AppError(
          'Fresh Google confirmation is required to delete this account.',
          400
        )
      }

      await googleIdentityService.verifyIdToken(options.google_id_token, {
        expectedSub: user.google_sub ?? undefined,
        expectedEmail: user.google_sub ? undefined : user.email,
        requireRecentAuth: true,
        requestContext: options.requestContext,
      })
    }

    await userQueries.deleteById(id)
    auditLogger.warn('account.deleted', {
      user_id: id,
      provider,
      email: user.email,
    })
  },
}

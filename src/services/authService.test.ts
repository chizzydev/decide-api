import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { User } from '../types'
import { mobileAuthSessionQueries } from '../db/queries/mobileAuthSessionQueries'
import { userQueries } from '../db/queries/userQueries'
import { emailService } from './emailService'
import { auditLogger } from '../utils/auditLogger'
import { authService } from './authService'

vi.mock('../db/queries/userQueries', () => ({
  userQueries: {
    findByEmail: vi.fn(),
    setResetToken: vi.fn(),
    findByResetToken: vi.fn(),
    findByEmailVerificationToken: vi.fn(),
    resetPassword: vi.fn(),
    verifyEmailByToken: vi.fn(),
    setEmailVerificationToken: vi.fn(),
    updateDisplayName: vi.fn(),
    updatePasswordHashById: vi.fn(),
    findById: vi.fn(),
    deleteById: vi.fn(),
    create: vi.fn(),
    toPublic: vi.fn(),
  },
}))

vi.mock('../db/queries/mobileAuthSessionQueries', () => ({
  mobileAuthSessionQueries: {
    revokeAllByUserId: vi.fn(),
  },
}))

vi.mock('./emailService', () => ({
  emailService: {
    sendPasswordReset: vi.fn(),
    sendEmailVerification: vi.fn(),
  },
}))

vi.mock('../utils/auditLogger', () => ({
  auditLogger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}))

const makeUser = (overrides: Partial<User> = {}): User => ({
  id: 'user-1',
  email: 'user@example.com',
  google_sub: null,
  password_hash: 'hashed-password',
  display_name: 'User Example',
  avatar_url: null,
  provider: 'credentials',
  role: 'user',
  reset_token: null,
  reset_expires: null,
  email_verified_at: new Date('2026-01-01T00:00:00.000Z'),
  email_verification_token: null,
  email_verification_expires: null,
  created_at: new Date('2026-01-01T00:00:00.000Z'),
  ...overrides,
})

describe('authService password reset hardening', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('ignores unknown emails without sending a reset email', async () => {
    vi.mocked(userQueries.findByEmail).mockResolvedValue(null)

    await expect(
      authService.forgotPassword('missing@example.com', {
        ip: '127.0.0.1',
        method: 'POST',
        path: '/api/v1/auth/forgot-password',
      })
    ).resolves.toBeUndefined()

    expect(emailService.sendPasswordReset).not.toHaveBeenCalled()
    expect(auditLogger.info).toHaveBeenCalledWith(
      'password_reset.request_ignored',
      expect.objectContaining({
        email: 'missing@example.com',
        reason: 'email_not_found',
      })
    )
  })

  it('sends password reset email for credentials users', async () => {
    const user = makeUser()
    vi.mocked(userQueries.findByEmail).mockResolvedValue(user)
    vi.mocked(userQueries.setResetToken).mockResolvedValue(true)
    vi.mocked(emailService.sendPasswordReset).mockResolvedValue()

    await authService.forgotPassword('user@example.com', {
      ip: '127.0.0.1',
      method: 'POST',
      path: '/api/v1/auth/forgot-password',
    })

    expect(userQueries.setResetToken).toHaveBeenCalledWith(
      'user@example.com',
      expect.any(String),
      expect.any(Date)
    )
    expect(emailService.sendPasswordReset).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'user@example.com',
        name: 'User Example',
      })
    )
    expect(auditLogger.info).toHaveBeenCalledWith(
      'password_reset.email_sent',
      expect.objectContaining({
        user_id: user.id,
        email: user.email,
      })
    )
  })

  it('rejects invalid reset tokens and audits the failure', async () => {
    vi.mocked(userQueries.findByResetToken).mockResolvedValue(null)

    await expect(
      authService.resetPassword('bad-token', 'new-password', {
        ip: '127.0.0.1',
        method: 'POST',
        path: '/api/v1/auth/reset-password',
      })
    ).rejects.toMatchObject({
      statusCode: 400,
      message: 'This reset link is invalid or has expired.',
    })

    expect(auditLogger.warn).toHaveBeenCalledWith(
      'password_reset.reset_rejected',
      expect.objectContaining({
        reason: 'invalid_or_expired_token',
      })
    )
  })

  it('revokes existing mobile sessions after a successful password reset', async () => {
    const user = makeUser({
      reset_token: 'reset-token',
      reset_expires: new Date('2026-02-01T00:00:00.000Z'),
    })

    vi.mocked(userQueries.findByResetToken).mockResolvedValue(user)
    vi.mocked(userQueries.resetPassword).mockResolvedValue(true)
    vi.mocked(mobileAuthSessionQueries.revokeAllByUserId).mockResolvedValue(3)

    await expect(
      authService.resetPassword('reset-token', 'new-password', {
        ip: '127.0.0.1',
        method: 'POST',
        path: '/api/v1/auth/reset-password',
      })
    ).resolves.toBeUndefined()

    expect(mobileAuthSessionQueries.revokeAllByUserId).toHaveBeenCalledWith(
      user.id
    )
    expect(auditLogger.info).toHaveBeenCalledWith(
      'password_reset.completed',
      expect.objectContaining({
        user_id: user.id,
        email: user.email,
        revoked_sessions: 3,
      })
    )
  })
})

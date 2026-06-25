import { beforeEach, describe, expect, it, vi } from 'vitest'

import { auditEventQueries } from '../db/queries/auditEventQueries'
import { auditLogger } from '../utils/auditLogger'
import { authSecurityService } from './authSecurityService'

vi.mock('../db/queries/auditEventQueries', () => ({
  auditEventQueries: {
    getSecuritySignalCounts: vi.fn(),
  },
}))

vi.mock('../utils/auditLogger', () => ({
  auditLogger: {
    warn: vi.fn(),
    info: vi.fn(),
    error: vi.fn(),
    buildEmailFingerprint: vi.fn((email: string) => `fingerprint:${email}`),
  },
}))

describe('authSecurityService', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('blocks login attempts after the email threshold is reached', async () => {
    vi.mocked(auditEventQueries.getSecuritySignalCounts).mockResolvedValue({
      total: 5,
      ip_count: 1,
      email_count: 5,
    })

    await expect(
      authSecurityService.assertLoginAttemptAllowed({
        email: 'user@example.com',
        ip: '127.0.0.1',
        method: 'POST',
        path: '/api/v1/mobile-auth/login',
      })
    ).rejects.toMatchObject({
      statusCode: 429,
      message:
        'Too many failed sign-in attempts for this account. Please wait 15 minutes and try again.',
    })

    expect(auditLogger.warn).toHaveBeenCalledWith(
      'auth_security.login_temporarily_blocked',
      expect.objectContaining({
        email: 'user@example.com',
        reason: 'email_failure_threshold_reached',
      })
    )
  })

  it('blocks login password spraying after repeated failures from the same IP', async () => {
    vi.mocked(auditEventQueries.getSecuritySignalCounts).mockResolvedValue({
      total: 8,
      ip_count: 8,
      email_count: 1,
    })

    await expect(
      authSecurityService.assertLoginAttemptAllowed({
        email: 'fresh-target@example.com',
        ip: '203.0.113.50',
        method: 'POST',
        path: '/api/v1/mobile-auth/login',
      })
    ).rejects.toMatchObject({
      statusCode: 429,
      message:
        'Too many failed sign-in attempts from this network. Please wait 15 minutes and try again.',
    })

    expect(auditLogger.warn).toHaveBeenCalledWith(
      'auth_security.login_temporarily_blocked',
      expect.objectContaining({
        email: 'fresh-target@example.com',
        reason: 'ip_failure_threshold_reached',
        ip_failures: 8,
      })
    )
  })

  it('blocks password reset requests after the IP threshold is reached', async () => {
    vi.mocked(auditEventQueries.getSecuritySignalCounts).mockResolvedValue({
      total: 8,
      ip_count: 8,
      email_count: 1,
    })

    await expect(
      authSecurityService.assertPasswordResetRequestAllowed({
        email: 'user@example.com',
        ip: '10.0.0.1',
        method: 'POST',
        path: '/api/v1/auth/forgot-password',
      })
    ).rejects.toMatchObject({
      statusCode: 429,
      message:
        'Too many password reset requests from this network. Please wait 60 minutes and try again.',
    })

    expect(auditLogger.warn).toHaveBeenCalledWith(
      'auth_security.password_reset_request_temporarily_blocked',
      expect.objectContaining({
        email: 'user@example.com',
        reason: 'ip_request_threshold_reached',
      })
    )
  })

  it('blocks reset attempts after repeated invalid reset-token failures', async () => {
    vi.mocked(auditEventQueries.getSecuritySignalCounts).mockResolvedValue({
      total: 8,
      ip_count: 8,
      email_count: 0,
    })

    await expect(
      authSecurityService.assertPasswordResetAttemptAllowed({
        ip: '10.0.0.1',
        method: 'POST',
        path: '/api/v1/auth/reset-password',
      })
    ).rejects.toMatchObject({
      statusCode: 429,
      message:
        'Too many invalid password reset attempts from this network. Please wait 30 minutes and try again.',
    })
  })

  it('allows requests when thresholds are below the configured limits', async () => {
    vi.mocked(auditEventQueries.getSecuritySignalCounts).mockResolvedValue({
      total: 1,
      ip_count: 1,
      email_count: 1,
    })

    await expect(
      authSecurityService.assertGoogleAttemptAllowed({
        ip: '192.168.1.20',
        method: 'POST',
        path: '/api/v1/mobile-auth/google',
      })
    ).resolves.toBeUndefined()
  })
})

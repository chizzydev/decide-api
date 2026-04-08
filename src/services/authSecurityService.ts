import { authSecurityPolicy } from '../config/authSecurity'
import { auditEventQueries } from '../db/queries/auditEventQueries'
import { AppError } from '../utils/AppError'
import {
  auditLogger,
  type AuditRequestContext,
} from '../utils/auditLogger'

const LOGIN_FAILURE_EVENTS = [
  'mobile_auth.login_rejected',
  'auth.login_rejected',
]
const PASSWORD_RESET_REQUEST_EVENTS = ['password_reset.requested']
const PASSWORD_RESET_FAILURE_EVENTS = ['password_reset.reset_rejected']
const REFRESH_FAILURE_EVENTS = ['mobile_auth.refresh_rejected']
const GOOGLE_FAILURE_EVENTS = [
  'google_auth.identity_unverified',
  'google_auth.sub_mismatch',
  'google_auth.email_mismatch',
  'google_auth.reauth_missing_iat',
  'google_auth.reauth_expired',
  'mobile_auth.google_rejected',
]

interface AttemptContext extends AuditRequestContext {
  email?: string
}

const getEmailFingerprint = (email?: string) =>
  typeof email === 'string' ? auditLogger.buildEmailFingerprint(email) : undefined

export const authSecurityService = {
  assertPasswordResetRequestAllowed: async (
    context: AttemptContext
  ): Promise<void> => {
    const counts = await auditEventQueries.getSecuritySignalCounts({
      events: PASSWORD_RESET_REQUEST_EVENTS,
      windowMinutes: authSecurityPolicy.passwordResetRequest.windowMinutes,
      ipAddress: context.ip,
      emailFingerprint: getEmailFingerprint(context.email),
    })

    if (
      counts.email_count >= authSecurityPolicy.passwordResetRequest.maxRequestsPerEmail
    ) {
      auditLogger.warn('auth_security.password_reset_request_temporarily_blocked', {
        ...context,
        email: context.email,
        reason: 'email_request_threshold_reached',
        email_requests: counts.email_count,
        threshold: authSecurityPolicy.passwordResetRequest.maxRequestsPerEmail,
        window_minutes: authSecurityPolicy.passwordResetRequest.windowMinutes,
        block_minutes: authSecurityPolicy.passwordResetRequest.blockMinutes,
      })

      throw new AppError(
        `Too many password reset requests for this account. Please wait ${authSecurityPolicy.passwordResetRequest.blockMinutes} minutes and try again.`,
        429
      )
    }

    if (counts.ip_count >= authSecurityPolicy.passwordResetRequest.maxRequestsPerIp) {
      auditLogger.warn('auth_security.password_reset_request_temporarily_blocked', {
        ...context,
        email: context.email,
        reason: 'ip_request_threshold_reached',
        ip_requests: counts.ip_count,
        threshold: authSecurityPolicy.passwordResetRequest.maxRequestsPerIp,
        window_minutes: authSecurityPolicy.passwordResetRequest.windowMinutes,
        block_minutes: authSecurityPolicy.passwordResetRequest.blockMinutes,
      })

      throw new AppError(
        `Too many password reset requests from this network. Please wait ${authSecurityPolicy.passwordResetRequest.blockMinutes} minutes and try again.`,
        429
      )
    }
  },

  assertPasswordResetAttemptAllowed: async (
    context: AuditRequestContext
  ): Promise<void> => {
    const counts = await auditEventQueries.getSecuritySignalCounts({
      events: PASSWORD_RESET_FAILURE_EVENTS,
      windowMinutes: authSecurityPolicy.passwordResetConfirm.windowMinutes,
      ipAddress: context.ip,
    })

    if (counts.ip_count >= authSecurityPolicy.passwordResetConfirm.maxFailuresPerIp) {
      auditLogger.warn('auth_security.password_reset_attempt_temporarily_blocked', {
        ...context,
        reason: 'ip_failure_threshold_reached',
        ip_failures: counts.ip_count,
        threshold: authSecurityPolicy.passwordResetConfirm.maxFailuresPerIp,
        window_minutes: authSecurityPolicy.passwordResetConfirm.windowMinutes,
        block_minutes: authSecurityPolicy.passwordResetConfirm.blockMinutes,
      })

      throw new AppError(
        `Too many invalid password reset attempts from this network. Please wait ${authSecurityPolicy.passwordResetConfirm.blockMinutes} minutes and try again.`,
        429
      )
    }
  },

  assertLoginAttemptAllowed: async (context: AttemptContext): Promise<void> => {
    const counts = await auditEventQueries.getSecuritySignalCounts({
      events: LOGIN_FAILURE_EVENTS,
      windowMinutes: authSecurityPolicy.login.windowMinutes,
      ipAddress: context.ip,
      emailFingerprint: getEmailFingerprint(context.email),
    })

    if (counts.email_count >= authSecurityPolicy.login.maxFailuresPerEmail) {
      auditLogger.warn('auth_security.login_temporarily_blocked', {
        ...context,
        email: context.email,
        reason: 'email_failure_threshold_reached',
        email_failures: counts.email_count,
        threshold: authSecurityPolicy.login.maxFailuresPerEmail,
        window_minutes: authSecurityPolicy.login.windowMinutes,
        block_minutes: authSecurityPolicy.login.blockMinutes,
      })

      throw new AppError(
        `Too many failed sign-in attempts for this account. Please wait ${authSecurityPolicy.login.blockMinutes} minutes and try again.`,
        429
      )
    }

    if (counts.ip_count >= authSecurityPolicy.login.maxFailuresPerIp) {
      auditLogger.warn('auth_security.login_temporarily_blocked', {
        ...context,
        email: context.email,
        reason: 'ip_failure_threshold_reached',
        ip_failures: counts.ip_count,
        threshold: authSecurityPolicy.login.maxFailuresPerIp,
        window_minutes: authSecurityPolicy.login.windowMinutes,
        block_minutes: authSecurityPolicy.login.blockMinutes,
      })

      throw new AppError(
        `Too many failed sign-in attempts from this network. Please wait ${authSecurityPolicy.login.blockMinutes} minutes and try again.`,
        429
      )
    }
  },

  assertRefreshAttemptAllowed: async (context: AuditRequestContext): Promise<void> => {
    const counts = await auditEventQueries.getSecuritySignalCounts({
      events: REFRESH_FAILURE_EVENTS,
      windowMinutes: authSecurityPolicy.refresh.windowMinutes,
      ipAddress: context.ip,
    })

    if (counts.ip_count >= authSecurityPolicy.refresh.maxFailuresPerIp) {
      auditLogger.warn('auth_security.refresh_temporarily_blocked', {
        ...context,
        reason: 'ip_failure_threshold_reached',
        ip_failures: counts.ip_count,
        threshold: authSecurityPolicy.refresh.maxFailuresPerIp,
        window_minutes: authSecurityPolicy.refresh.windowMinutes,
        block_minutes: authSecurityPolicy.refresh.blockMinutes,
      })

      throw new AppError(
        `Too many invalid session refresh attempts from this network. Please wait ${authSecurityPolicy.refresh.blockMinutes} minutes and try again.`,
        429
      )
    }
  },

  assertGoogleAttemptAllowed: async (context: AuditRequestContext): Promise<void> => {
    const counts = await auditEventQueries.getSecuritySignalCounts({
      events: GOOGLE_FAILURE_EVENTS,
      windowMinutes: authSecurityPolicy.google.windowMinutes,
      ipAddress: context.ip,
    })

    if (counts.ip_count >= authSecurityPolicy.google.maxFailuresPerIp) {
      auditLogger.warn('auth_security.google_temporarily_blocked', {
        ...context,
        reason: 'ip_failure_threshold_reached',
        ip_failures: counts.ip_count,
        threshold: authSecurityPolicy.google.maxFailuresPerIp,
        window_minutes: authSecurityPolicy.google.windowMinutes,
        block_minutes: authSecurityPolicy.google.blockMinutes,
      })

      throw new AppError(
        `Too many suspicious Google sign-in attempts from this network. Please wait ${authSecurityPolicy.google.blockMinutes} minutes and try again.`,
        429
      )
    }
  },
}

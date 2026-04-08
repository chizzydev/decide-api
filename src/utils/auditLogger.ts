import crypto from 'crypto'
import type { Request } from 'express'

import { env } from '../config/env'
import { auditEventQueries } from '../db/queries/auditEventQueries'
import { logger } from './logger'

type AuditLevel = 'info' | 'warn' | 'error'

const SENSITIVE_KEYS = new Set([
  'password',
  'current_password',
  'new_password',
  'refresh_token',
  'access_token',
  'id_token',
  'google_id_token',
])

const truncate = (value: string, max = 180) =>
  value.length <= max ? value : `${value.slice(0, max)}…`

const normalizeEmail = (email: string) => email.trim().toLowerCase()

const buildEmailFingerprint = (email: string) =>
  crypto
    .createHmac('sha256', env.MOBILE_ACCESS_TOKEN_SECRET)
    .update(normalizeEmail(email))
    .digest('hex')

const maskEmail = (email: string) => {
  const normalized = normalizeEmail(email)
  const [localPart, domain] = normalized.split('@')

  if (!localPart || !domain) return normalized
  if (localPart.length <= 2) return `${localPart[0] ?? '*'}***@${domain}`

  return `${localPart[0]}***${localPart[localPart.length - 1]}@${domain}`
}

const sanitizeAuditValue = (key: string, value: unknown): unknown => {
  if (value === undefined) return undefined
  if (value === null) return null

  if (SENSITIVE_KEYS.has(key)) {
    return '[REDACTED]'
  }

  if (key === 'email' && typeof value === 'string') {
    return maskEmail(value)
  }

  if (key === 'user_agent' && typeof value === 'string') {
    return truncate(value)
  }

  if (Array.isArray(value)) {
    return value.map((item) => sanitizeAuditValue(key, item))
  }

  if (typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .map(([childKey, childValue]) => [
          childKey,
          sanitizeAuditValue(childKey, childValue),
        ])
        .filter(([, childValue]) => childValue !== undefined)
    )
  }

  return value
}

const writeAuditLog = (
  level: AuditLevel,
  event: string,
  details?: Record<string, unknown>
) => {
  const enrichedDetails = { ...(details ?? {}) }

  if (typeof details?.email === 'string') {
    enrichedDetails.email_fingerprint = buildEmailFingerprint(details.email)
  }

  const sanitizedDetails = (sanitizeAuditValue(
    'root',
    enrichedDetails
  ) ?? {}) as Record<string, unknown>

  const payload =
    details && Object.keys(details).length > 0
      ? JSON.stringify(
          sanitizedDetails
        )
      : '{}'

  logger[level](`[audit] ${event} ${payload}`)

  void auditEventQueries
    .create({
      level,
      event,
      actor_user_id:
        typeof sanitizedDetails.user_id === 'string'
          ? sanitizedDetails.user_id
          : undefined,
      actor_email:
        typeof sanitizedDetails.email === 'string'
          ? sanitizedDetails.email
          : undefined,
      actor_provider:
        typeof sanitizedDetails.provider === 'string'
          ? sanitizedDetails.provider
          : undefined,
      session_id:
        typeof sanitizedDetails.session_id === 'string'
          ? sanitizedDetails.session_id
          : undefined,
      request_method:
        typeof sanitizedDetails.method === 'string'
          ? sanitizedDetails.method
          : undefined,
      request_path:
        typeof sanitizedDetails.path === 'string'
          ? sanitizedDetails.path
          : undefined,
      ip_address:
        typeof sanitizedDetails.ip === 'string'
          ? sanitizedDetails.ip
          : undefined,
      user_agent:
        typeof sanitizedDetails.user_agent === 'string'
          ? sanitizedDetails.user_agent
          : undefined,
      metadata: sanitizedDetails,
    })
    .catch((error) => {
      logger.error('[audit] failed to persist audit event', {
        event,
        error: error instanceof Error ? error.message : error,
      })
    })
}

export type AuditRequestContext = {
  method?: string
  path?: string
  ip?: string
  user_agent?: string
}

export const getAuditRequestContext = (req: Request): AuditRequestContext => ({
  method: req.method,
  path: req.originalUrl,
  ip: req.ip,
  user_agent: req.get('user-agent') ?? undefined,
})

export const auditLogger = {
  info: (event: string, details?: Record<string, unknown>) =>
    writeAuditLog('info', event, details),
  warn: (event: string, details?: Record<string, unknown>) =>
    writeAuditLog('warn', event, details),
  error: (event: string, details?: Record<string, unknown>) =>
    writeAuditLog('error', event, details),
  maskEmail,
  buildEmailFingerprint,
}

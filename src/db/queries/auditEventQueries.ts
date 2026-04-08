import crypto from 'crypto'

import pool from '../../config/db'

interface AuditEventInsert {
  level: 'info' | 'warn' | 'error'
  event: string
  actor_user_id?: string
  actor_email?: string
  actor_provider?: string
  session_id?: string
  request_method?: string
  request_path?: string
  ip_address?: string
  user_agent?: string
  metadata?: Record<string, unknown>
}

type AuditEventLevel = AuditEventInsert['level']

interface AuditEventListFilters {
  level?: AuditEventLevel
  q?: string
  page: number
  limit: number
}

interface SecuritySignalFilters {
  events: string[]
  windowMinutes: number
  ipAddress?: string
  emailFingerprint?: string
}

type SecuritySignalCounts = {
  total: number
  ip_count: number
  email_count: number
}

type AuditEventRow = {
  id: string
  level: AuditEventLevel
  event: string
  actor_user_id: string | null
  actor_email: string | null
  actor_provider: string | null
  session_id: string | null
  request_method: string | null
  request_path: string | null
  ip_address: string | null
  user_agent: string | null
  metadata: Record<string, unknown>
  created_at: string
}

type AuditEventListResult = {
  rows: AuditEventRow[]
  total: number
  summary: {
    info: number
    warn: number
    error: number
  }
}

type SecurityOverviewResult = {
  window_hours: number
  summary: {
    failed_logins: number
    login_blocks: number
    password_reset_requests: number
    password_reset_blocks: number
    password_reset_failures: number
    failed_refreshes: number
    refresh_blocks: number
    google_failures: number
    google_blocks: number
    unique_networks: number
    affected_accounts: number
  }
  top_events: Array<{
    event: string
    count: number
  }>
}

const buildListWhereClause = (filters: AuditEventListFilters) => {
  const clauses: string[] = []
  const values: string[] = []

  if (filters.level) {
    values.push(filters.level)
    clauses.push(`level = $${values.length}`)
  }

  if (filters.q) {
    values.push(`%${filters.q.toLowerCase()}%`)
    clauses.push(
      `(
        LOWER(event) LIKE $${values.length}
        OR LOWER(COALESCE(actor_email, '')) LIKE $${values.length}
        OR LOWER(COALESCE(request_path, '')) LIKE $${values.length}
        OR LOWER(COALESCE(actor_user_id::text, '')) LIKE $${values.length}
        OR LOWER(COALESCE(ip_address, '')) LIKE $${values.length}
      )`
    )
  }

  return {
    whereClause: clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '',
    values,
  }
}

export const auditEventQueries = {
  create: async (input: AuditEventInsert): Promise<void> => {
    await pool.query(
      `INSERT INTO audit_events (
         id,
         level,
         event,
         actor_user_id,
         actor_email,
         actor_provider,
         session_id,
         request_method,
         request_path,
         ip_address,
         user_agent,
         metadata
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::jsonb)`,
      [
        crypto.randomUUID(),
        input.level,
        input.event,
        input.actor_user_id ?? null,
        input.actor_email ?? null,
        input.actor_provider ?? null,
        input.session_id ?? null,
        input.request_method ?? null,
        input.request_path ?? null,
        input.ip_address ?? null,
        input.user_agent ?? null,
        JSON.stringify(input.metadata ?? {}),
      ]
    )
  },

  list: async (filters: AuditEventListFilters): Promise<AuditEventListResult> => {
    const { whereClause, values } = buildListWhereClause(filters)
    const offset = (filters.page - 1) * filters.limit
    const limitParamIndex = values.length + 1
    const offsetParamIndex = values.length + 2

    const [rowsResult, totalResult, summaryResult] = await Promise.all([
      pool.query<AuditEventRow>(
        `SELECT
           id,
           level,
           event,
           actor_user_id,
           actor_email,
           actor_provider,
           session_id,
           request_method,
           request_path,
           ip_address,
           user_agent,
           metadata,
           created_at
         FROM audit_events
         ${whereClause}
         ORDER BY created_at DESC
         LIMIT $${limitParamIndex}
         OFFSET $${offsetParamIndex}`,
        [...values, filters.limit, offset]
      ),
      pool.query<{ count: string }>(
        `SELECT COUNT(*) AS count
         FROM audit_events
         ${whereClause}`,
        values
      ),
      pool.query<{ info: string; warn: string; error: string }>(
        `SELECT
           COUNT(*) FILTER (WHERE level = 'info') AS info,
           COUNT(*) FILTER (WHERE level = 'warn') AS warn,
           COUNT(*) FILTER (WHERE level = 'error') AS error
         FROM audit_events
         ${whereClause}`,
        values
      ),
    ])

    const summaryRow = summaryResult.rows[0] ?? {
      info: '0',
      warn: '0',
      error: '0',
    }

    return {
      rows: rowsResult.rows,
      total: parseInt(totalResult.rows[0]?.count ?? '0', 10),
      summary: {
        info: parseInt(summaryRow.info, 10),
        warn: parseInt(summaryRow.warn, 10),
        error: parseInt(summaryRow.error, 10),
      },
    }
  },

  getSecuritySignalCounts: async (
    filters: SecuritySignalFilters
  ): Promise<SecuritySignalCounts> => {
    const result = await pool.query<{
      total: string
      ip_count: string
      email_count: string
    }>(
      `SELECT
         COUNT(*) AS total,
         COUNT(*) FILTER (
           WHERE $3::text IS NOT NULL
             AND ip_address = $3
         ) AS ip_count,
         COUNT(*) FILTER (
           WHERE $4::text IS NOT NULL
             AND metadata->>'email_fingerprint' = $4
         ) AS email_count
       FROM audit_events
       WHERE event = ANY($1::text[])
         AND created_at >= NOW() - ($2 * INTERVAL '1 minute')`,
      [
        filters.events,
        filters.windowMinutes,
        filters.ipAddress ?? null,
        filters.emailFingerprint ?? null,
      ]
    )

    const row = result.rows[0] ?? {
      total: '0',
      ip_count: '0',
      email_count: '0',
    }

    return {
      total: parseInt(row.total, 10),
      ip_count: parseInt(row.ip_count, 10),
      email_count: parseInt(row.email_count, 10),
    }
  },

  getSecurityOverview: async (
    windowHours = 24
  ): Promise<SecurityOverviewResult> => {
    const [summaryResult, topEventsResult] = await Promise.all([
      pool.query<{
        failed_logins: string
        login_blocks: string
        password_reset_requests: string
        password_reset_blocks: string
        password_reset_failures: string
        failed_refreshes: string
        refresh_blocks: string
        google_failures: string
        google_blocks: string
        unique_networks: string
        affected_accounts: string
      }>(
        `SELECT
           COUNT(*) FILTER (
             WHERE event IN ('auth.login_rejected', 'mobile_auth.login_rejected')
           ) AS failed_logins,
           COUNT(*) FILTER (
             WHERE event = 'auth_security.login_temporarily_blocked'
           ) AS login_blocks,
           COUNT(*) FILTER (
             WHERE event = 'password_reset.requested'
           ) AS password_reset_requests,
           COUNT(*) FILTER (
             WHERE event = 'auth_security.password_reset_request_temporarily_blocked'
                OR event = 'auth_security.password_reset_attempt_temporarily_blocked'
           ) AS password_reset_blocks,
           COUNT(*) FILTER (
             WHERE event = 'password_reset.reset_rejected'
                OR event = 'password_reset.email_failed'
           ) AS password_reset_failures,
           COUNT(*) FILTER (
             WHERE event = 'mobile_auth.refresh_rejected'
           ) AS failed_refreshes,
           COUNT(*) FILTER (
             WHERE event = 'auth_security.refresh_temporarily_blocked'
           ) AS refresh_blocks,
           COUNT(*) FILTER (
             WHERE event IN (
               'google_auth.identity_unverified',
               'google_auth.sub_mismatch',
               'google_auth.email_mismatch',
               'google_auth.reauth_missing_iat',
               'google_auth.reauth_expired',
               'mobile_auth.google_rejected'
             )
           ) AS google_failures,
           COUNT(*) FILTER (
             WHERE event = 'auth_security.google_temporarily_blocked'
           ) AS google_blocks,
           COUNT(DISTINCT ip_address) FILTER (
             WHERE event IN (
               'auth.login_rejected',
               'mobile_auth.login_rejected',
               'password_reset.requested',
               'password_reset.reset_rejected',
               'password_reset.email_failed',
               'mobile_auth.refresh_rejected',
               'google_auth.identity_unverified',
               'google_auth.sub_mismatch',
               'google_auth.email_mismatch',
               'google_auth.reauth_missing_iat',
               'google_auth.reauth_expired',
               'mobile_auth.google_rejected',
               'auth_security.login_temporarily_blocked',
               'auth_security.password_reset_request_temporarily_blocked',
               'auth_security.password_reset_attempt_temporarily_blocked',
               'auth_security.refresh_temporarily_blocked',
               'auth_security.google_temporarily_blocked'
             )
               AND ip_address IS NOT NULL
           ) AS unique_networks,
           COUNT(DISTINCT metadata->>'email_fingerprint') FILTER (
             WHERE metadata->>'email_fingerprint' IS NOT NULL
               AND event IN (
                 'auth.login_rejected',
                 'mobile_auth.login_rejected',
                 'password_reset.requested',
                 'auth_security.login_temporarily_blocked'
               )
           ) AS affected_accounts
         FROM audit_events
         WHERE created_at >= NOW() - ($1 * INTERVAL '1 hour')`,
        [windowHours]
      ),
      pool.query<{ event: string; count: string }>(
        `SELECT event, COUNT(*) AS count
         FROM audit_events
         WHERE created_at >= NOW() - ($1 * INTERVAL '1 hour')
           AND event IN (
             'auth.login_rejected',
             'mobile_auth.login_rejected',
             'password_reset.requested',
             'password_reset.reset_rejected',
             'password_reset.email_failed',
             'mobile_auth.refresh_rejected',
             'google_auth.identity_unverified',
             'google_auth.sub_mismatch',
             'google_auth.email_mismatch',
             'google_auth.reauth_missing_iat',
             'google_auth.reauth_expired',
             'mobile_auth.google_rejected',
             'auth_security.login_temporarily_blocked',
             'auth_security.password_reset_request_temporarily_blocked',
             'auth_security.password_reset_attempt_temporarily_blocked',
             'auth_security.refresh_temporarily_blocked',
             'auth_security.google_temporarily_blocked'
           )
         GROUP BY event
         ORDER BY COUNT(*) DESC, event ASC
         LIMIT 8`,
        [windowHours]
      ),
    ])

    const summaryRow = summaryResult.rows[0] ?? {
      failed_logins: '0',
      login_blocks: '0',
      password_reset_requests: '0',
      password_reset_blocks: '0',
      password_reset_failures: '0',
      failed_refreshes: '0',
      refresh_blocks: '0',
      google_failures: '0',
      google_blocks: '0',
      unique_networks: '0',
      affected_accounts: '0',
    }

    return {
      window_hours: windowHours,
      summary: {
        failed_logins: parseInt(summaryRow.failed_logins, 10),
        login_blocks: parseInt(summaryRow.login_blocks, 10),
        password_reset_requests: parseInt(
          summaryRow.password_reset_requests,
          10
        ),
        password_reset_blocks: parseInt(
          summaryRow.password_reset_blocks,
          10
        ),
        password_reset_failures: parseInt(
          summaryRow.password_reset_failures,
          10
        ),
        failed_refreshes: parseInt(summaryRow.failed_refreshes, 10),
        refresh_blocks: parseInt(summaryRow.refresh_blocks, 10),
        google_failures: parseInt(summaryRow.google_failures, 10),
        google_blocks: parseInt(summaryRow.google_blocks, 10),
        unique_networks: parseInt(summaryRow.unique_networks, 10),
        affected_accounts: parseInt(summaryRow.affected_accounts, 10),
      },
      top_events: topEventsResult.rows.map((row) => ({
        event: row.event,
        count: parseInt(row.count, 10),
      })),
    }
  },
}

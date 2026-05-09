import { analyticsQueries } from '../db/queries/analyticsQueries'
import type { AnalyticsEventInput, AnalyticsEventName, AnalyticsOverview } from '../types/analytics'

const ALLOWED_EVENTS = new Set<AnalyticsEventName>([
  'page_view',
  'phone_view',
  'brand_view',
  'deals_view',
  'search',
  'advisor_started',
  'analyze_started',
  'compare_started',
  'compare_completed',
  'alert_opened',
  'alert_created',
  'watchlist_saved',
  'pro_upgrade_clicked',
  'external_store_clicked',
])

const MAX_METADATA_KEYS = 12
const SESSION_ID_PATTERN = /^[a-zA-Z0-9._:-]{8,120}$/

const cleanText = (value: unknown, maxLength: number): string | null => {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  if (!trimmed) return null
  return trimmed.slice(0, maxLength)
}

const cleanPath = (value: unknown): string | null => {
  const path = cleanText(value, 300)
  if (!path) return null
  if (!path.startsWith('/')) return null
  if (path.startsWith('//')) return null
  return path
}

const cleanSessionId = (value: unknown): string | null => {
  const sessionId = cleanText(value, 120)
  if (!sessionId || !SESSION_ID_PATTERN.test(sessionId)) return null
  return sessionId
}

const cleanMetadata = (value: unknown): Record<string, unknown> => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}

  const entries = Object.entries(value as Record<string, unknown>).slice(0, MAX_METADATA_KEYS)
  const cleaned: Record<string, unknown> = {}

  for (const [rawKey, rawValue] of entries) {
    const key = rawKey.replace(/[^\w.-]/g, '').slice(0, 60)
    if (!key) continue

    if (typeof rawValue === 'string') {
      cleaned[key] = rawValue.slice(0, 160)
    } else if (typeof rawValue === 'number' && Number.isFinite(rawValue)) {
      cleaned[key] = rawValue
    } else if (typeof rawValue === 'boolean') {
      cleaned[key] = rawValue
    }
  }

  return cleaned
}

export const analyticsService = {
  recordEvent: async (body: unknown): Promise<boolean> => {
    if (!body || typeof body !== 'object') return false

    const payload = body as Record<string, unknown>
    const eventName = cleanText(payload.event_name, 80) as AnalyticsEventName | null
    if (!eventName || !ALLOWED_EVENTS.has(eventName)) return false

    const input: AnalyticsEventInput = {
      event_name: eventName,
      path: cleanPath(payload.path),
      referrer: cleanText(payload.referrer, 300),
      source: cleanText(payload.source, 40) ?? 'web',
      session_id: cleanSessionId(payload.session_id),
      metadata: cleanMetadata(payload.metadata),
    }

    await analyticsQueries.create(input)
    return true
  },

  getOverviewSafe: async (): Promise<AnalyticsOverview> => {
    try {
      return await analyticsQueries.getOverview()
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown analytics error'
      console.warn(`[analytics] overview unavailable: ${message}`)
      return analyticsQueries.zeroOverview()
    }
  },
}

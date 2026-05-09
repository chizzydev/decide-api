import pool from '../../config/db'
import type { AnalyticsEventInput, AnalyticsOverview } from '../../types/analytics'

const ZERO_ANALYTICS_OVERVIEW: AnalyticsOverview = {
  online_now: 0,
  visits_today: 0,
  page_views_today: 0,
  actions_today: 0,
  top_pages: [],
  top_events: [],
}

const toInt = (value: string | undefined) => parseInt(value ?? '0', 10)

export const analyticsQueries = {
  create: async (input: AnalyticsEventInput): Promise<void> => {
    await pool.query(
      `INSERT INTO analytics_events (
         event_name,
         path,
         referrer,
         source,
         session_id,
         user_id,
         metadata
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)`,
      [
        input.event_name,
        input.path ?? null,
        input.referrer ?? null,
        input.source ?? 'web',
        input.session_id ?? null,
        input.user_id ?? null,
        JSON.stringify(input.metadata ?? {}),
      ]
    )
  },

  getOverview: async (): Promise<AnalyticsOverview> => {
    const [
      summaryResult,
      topPagesResult,
      topEventsResult,
    ] = await Promise.all([
      pool.query<{
        online_now: string
        visits_today: string
        page_views_today: string
        actions_today: string
      }>(
        `SELECT
           COUNT(DISTINCT COALESCE(session_id, user_id::text)) FILTER (
             WHERE created_at >= NOW() - INTERVAL '5 minutes'
               AND COALESCE(session_id, user_id::text) IS NOT NULL
           ) AS online_now,
           COUNT(DISTINCT COALESCE(session_id, user_id::text)) FILTER (
             WHERE event_name = 'page_view'
               AND created_at >= date_trunc('day', NOW())
               AND COALESCE(session_id, user_id::text) IS NOT NULL
           ) AS visits_today,
           COUNT(*) FILTER (
             WHERE event_name = 'page_view'
               AND created_at >= date_trunc('day', NOW())
           ) AS page_views_today,
           COUNT(*) FILTER (
             WHERE event_name <> 'page_view'
               AND created_at >= date_trunc('day', NOW())
           ) AS actions_today
         FROM analytics_events`
      ),
      pool.query<{ path: string; count: string }>(
        `SELECT path, COUNT(*) AS count
         FROM analytics_events
         WHERE event_name = 'page_view'
           AND path IS NOT NULL
           AND created_at >= NOW() - INTERVAL '24 hours'
         GROUP BY path
         ORDER BY COUNT(*) DESC, path ASC
         LIMIT 8`
      ),
      pool.query<{ event_name: string; count: string }>(
        `SELECT event_name, COUNT(*) AS count
         FROM analytics_events
         WHERE created_at >= NOW() - INTERVAL '24 hours'
         GROUP BY event_name
         ORDER BY COUNT(*) DESC, event_name ASC
         LIMIT 8`
      ),
    ])

    const summary = summaryResult.rows[0]
    if (!summary) return ZERO_ANALYTICS_OVERVIEW

    return {
      online_now: toInt(summary.online_now),
      visits_today: toInt(summary.visits_today),
      page_views_today: toInt(summary.page_views_today),
      actions_today: toInt(summary.actions_today),
      top_pages: topPagesResult.rows.map((row) => ({
        path: row.path,
        count: toInt(row.count),
      })),
      top_events: topEventsResult.rows.map((row) => ({
        event_name: row.event_name,
        count: toInt(row.count),
      })),
    }
  },

  zeroOverview: (): AnalyticsOverview => ZERO_ANALYTICS_OVERVIEW,
}

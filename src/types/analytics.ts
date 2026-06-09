export type AnalyticsEventName =
  | 'page_view'
  | 'phone_view'
  | 'brand_view'
  | 'deals_view'
  | 'search'
  | 'advisor_started'
  | 'analyze_started'
  | 'compare_started'
  | 'compare_completed'
  | 'alert_opened'
  | 'alert_created'
  | 'watchlist_saved'
  | 'pro_upgrade_clicked'
  | 'external_store_clicked'

export interface AnalyticsEventInput {
  event_name: AnalyticsEventName
  path?: string | null
  referrer?: string | null
  source?: string | null
  session_id?: string | null
  user_id?: string | null
  metadata?: Record<string, unknown> | null
}

export interface AnalyticsOverview {
  online_now: number
  visits_today: number
  page_views_today: number
  actions_today: number
  top_pages: Array<{
    path: string
    count: number
  }>
  top_events: Array<{
    event_name: string
    count: number
  }>
  top_referrers: Array<{
    referrer: string
    count: number
  }>
  top_landing_pages: Array<{
    path: string
    count: number
  }>
  top_utm_sources: Array<{
    source: string
    count: number
  }>
}

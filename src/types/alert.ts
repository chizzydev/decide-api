// decide-api/src/types/alert.ts
// Types for the price alert system.

export type AlertPlan = 'free' | 'premium'

export interface AlertEntitlement {
  plan: AlertPlan
  label: string
  max_active_alerts: number
  max_creations_per_24h: number
  min_seconds_between_creations: number
  marketplace_alerts_enabled: boolean
  smart_nearby_alerts_enabled: boolean
  max_smart_notifications_per_alert_per_week: number
  default_max_above_target_percent: number
}

export interface PriceAlert {
  id: number
  phone_id: number
  user_id: string | null
  phone_name: string
  phone_slug: string
  variant_id: number | null
  variant_label: string | null
  variant_ram_gb: number | null
  variant_storage_gb: number | null
  email: string
  target_price: number
  store: 'jumia' | 'slot' | 'jiji' | null  // null = trusted stores only
  nearby_deals_enabled: boolean
  marketplace_alerts_enabled: boolean
  max_above_target_percent: number
  is_active: boolean
  triggered_at: Date | null
  created_at: Date
  current_price_ngn: number | null
  current_price_fresh_at: Date | null
}

// POST body for creating a new alert — /api/v1/alerts
export interface CreateAlertInput {
  phone_id: number
  variant_id?: number
  email: string
  target_price: number
  store?: 'jumia' | 'slot' | 'jiji'  // optional; jiji is explicit opt-in only
  nearby_deals_enabled?: boolean
  marketplace_alerts_enabled?: boolean
  max_above_target_percent?: number
}

export interface CreateOwnedAlertInput extends CreateAlertInput {
  user_id: string
}

// Shape used internally by alertChecker job when it finds a triggered alert
export interface TriggeredAlert {
  alert_id: number
  notification_id?: number
  alert_kind: 'exact_trusted' | 'exact_marketplace' | 'nearby_trusted' | 'nearby_marketplace'
  verdict: 'buy_now' | 'wait' | 'risky' | 'better_alternative' | 'marketplace_lead'
  verdict_label: string
  verdict_note: string
  email: string
  phone_name: string
  phone_slug: string
  matched_phone_id?: number
  matched_phone_name?: string
  matched_phone_slug?: string
  variant_id: number | null
  variant_label: string | null
  target_price: number
  current_price: number
  store: 'jumia' | 'slot' | 'jiji'
  store_url: string | null
  is_marketplace: boolean
}

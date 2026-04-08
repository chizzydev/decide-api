// decide-api/src/types/alert.ts
// Types for the price alert system.

export type AlertPlan = 'free' | 'premium'

export interface AlertEntitlement {
  plan: AlertPlan
  max_active_alerts: number
  max_creations_per_24h: number
  min_seconds_between_creations: number
}

export interface PriceAlert {
  id: number
  phone_id: number
  user_id: string | null
  phone_name: string
  email: string
  target_price: number
  store: 'jumia' | 'konga' | 'slot' | null  // null = any store
  is_active: boolean
  triggered_at: Date | null
  created_at: Date
}

// POST body for creating a new alert — /api/v1/alerts
export interface CreateAlertInput {
  phone_id: number
  email: string
  target_price: number
  store?: 'jumia' | 'konga' | 'slot'  // optional — omit for any store
}

export interface CreateOwnedAlertInput extends CreateAlertInput {
  user_id: string
}

// Shape used internally by alertChecker job when it finds a triggered alert
export interface TriggeredAlert {
  alert_id: number
  email: string
  phone_name: string
  phone_slug: string
  target_price: number
  current_price: number
  store: 'jumia' | 'konga' | 'slot'
  store_url: string | null
}

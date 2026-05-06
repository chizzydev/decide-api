import type { AlertEntitlement, AlertPlan } from '../types'

const ALERT_ENTITLEMENTS: Record<AlertPlan, AlertEntitlement> = {
  free: {
    plan: 'free',
    label: 'Free Launch',
    max_active_alerts: 1,
    max_creations_per_24h: 2,
    min_seconds_between_creations: 15 * 60,
    marketplace_alerts_enabled: false,
    smart_nearby_alerts_enabled: false,
    max_smart_notifications_per_alert_per_week: 0,
    default_max_above_target_percent: 0,
  },
  premium: {
    plan: 'premium',
    label: 'Alert Pro',
    max_active_alerts: 10,
    max_creations_per_24h: 20,
    min_seconds_between_creations: 60,
    marketplace_alerts_enabled: true,
    smart_nearby_alerts_enabled: true,
    max_smart_notifications_per_alert_per_week: 3,
    default_max_above_target_percent: 15,
  },
}

export const alertPolicy = {
  defaultPlan: 'free' as const,
  premiumPlan: 'premium' as const,

  getEntitlement(plan: AlertPlan = 'free'): AlertEntitlement {
    return ALERT_ENTITLEMENTS[plan]
  },
}

import type { AlertEntitlement, AlertPlan } from '../types'

const ALERT_ENTITLEMENTS: Record<AlertPlan, AlertEntitlement> = {
  free: {
    plan: 'free',
    max_active_alerts: 3,
    max_creations_per_24h: 5,
    min_seconds_between_creations: 60,
  },
  premium: {
    plan: 'premium',
    max_active_alerts: 25,
    max_creations_per_24h: 100,
    min_seconds_between_creations: 10,
  },
}

export const alertPolicy = {
  defaultPlan: 'free' as const,

  getEntitlement(plan: AlertPlan = 'free'): AlertEntitlement {
    return ALERT_ENTITLEMENTS[plan]
  },
}

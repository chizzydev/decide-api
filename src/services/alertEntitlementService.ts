import { alertPolicy } from '../config/alertPolicy'
import type { AlertEntitlement } from '../types'

export const alertEntitlementService = {
  async getForUser(_userId: string): Promise<AlertEntitlement> {
    // Premium billing is not live yet.
    // Keep the decision behind a single service so we can later swap this
    // to a subscription table, Stripe/Play billing webhook state, or a
    // users.alert_plan column without rewriting alert enforcement logic.
    return alertPolicy.getEntitlement(alertPolicy.defaultPlan)
  },
}

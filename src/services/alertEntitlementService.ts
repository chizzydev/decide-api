import { alertPolicy } from '../config/alertPolicy'
import { billingQueries } from '../db/queries/billingQueries'
import type { AlertEntitlement } from '../types'

export const alertEntitlementService = {
  async getForUser(userId: string): Promise<AlertEntitlement> {
    const activeEntitlement = await billingQueries.findActiveAlertEntitlement(userId)
    return alertPolicy.getEntitlement(activeEntitlement?.plan ?? alertPolicy.defaultPlan)
  },
}

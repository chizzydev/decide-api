// decide-api/src/services/alertService.ts

import { alertQueries } from '../db/queries/alertQueries'
import { phoneQueries } from '../db/queries/phoneQueries'
import { emailService } from './emailService'
import { alertEntitlementService } from './alertEntitlementService'
import {
  CreateOwnedAlertInput,
  PriceAlert,
  TriggeredAlert,
} from '../types'
import { AppError } from '../utils/AppError'
import { auditLogger } from '../utils/auditLogger'

export const alertService = {
  createOwnedAlert: async (input: CreateOwnedAlertInput): Promise<PriceAlert> => {
    const phone = await phoneQueries.findById(input.phone_id)

    if (!phone) {
      auditLogger.warn('alerts.create_rejected', {
        user_id: input.user_id,
        phone_id: input.phone_id,
        reason: 'phone_not_found',
      })
      throw new AppError(
        'Phone not found. Cannot create alert for an unrecognised phone.',
        404
      )
    }

    const entitlement = await alertEntitlementService.getForUser(input.user_id)
    const now = new Date()
    const last24Hours = new Date(
      now.getTime() - 24 * 60 * 60 * 1000
    )

    const [activeCount, createdInLast24Hours, latestCreatedAt, existingAlerts] =
      await Promise.all([
        alertQueries.countActiveByUserId(input.user_id),
        alertQueries.countCreatedByUserIdSince(input.user_id, last24Hours),
        alertQueries.findLatestCreatedByUserId(input.user_id),
        alertQueries.findActiveByUserId(input.user_id),
      ])

    if (activeCount >= entitlement.max_active_alerts) {
      auditLogger.warn('alerts.create_rejected', {
        user_id: input.user_id,
        phone_id: input.phone_id,
        reason: 'active_alert_cap_reached',
        plan: entitlement.plan,
        max_active_alerts: entitlement.max_active_alerts,
      })
      throw new AppError(
        `Your ${entitlement.plan} Decide plan supports up to ${entitlement.max_active_alerts} active alerts. Remove one to create another.`,
        429
      )
    }

    if (createdInLast24Hours >= entitlement.max_creations_per_24h) {
      auditLogger.warn('alerts.create_rejected', {
        user_id: input.user_id,
        phone_id: input.phone_id,
        reason: 'creation_cap_reached',
        plan: entitlement.plan,
        max_creations_per_24h: entitlement.max_creations_per_24h,
      })
      throw new AppError(
        `Your ${entitlement.plan} Decide plan can create up to ${entitlement.max_creations_per_24h} alerts in 24 hours.`,
        429
      )
    }

    if (latestCreatedAt) {
      const nextAllowedAt =
        latestCreatedAt.getTime() +
        entitlement.min_seconds_between_creations * 1000

      if (nextAllowedAt > now.getTime()) {
        const secondsRemaining = Math.ceil((nextAllowedAt - now.getTime()) / 1000)
        auditLogger.warn('alerts.create_rejected', {
          user_id: input.user_id,
          phone_id: input.phone_id,
          reason: 'cooldown_active',
          seconds_remaining: secondsRemaining,
        })
        throw new AppError(
          `You are creating alerts too quickly. Wait about ${secondsRemaining} seconds and try again.`,
          429
        )
      }
    }

    const isDuplicate = existingAlerts.some(
      (alert) =>
        alert.phone_id === input.phone_id &&
        alert.target_price === input.target_price &&
        alert.store === (input.store ?? null)
    )

    if (isDuplicate) {
      auditLogger.warn('alerts.create_rejected', {
        user_id: input.user_id,
        phone_id: input.phone_id,
        target_price: input.target_price,
        store: input.store ?? 'any',
        reason: 'duplicate_active_alert',
      })
      throw new AppError(
        'You already have an active alert for this phone at this price.',
        409
      )
    }

    const alert = await alertQueries.insertOwned(input)
    auditLogger.info('alerts.created', {
      alert_id: alert.id,
      user_id: input.user_id,
      email: input.email,
      phone_id: input.phone_id,
      target_price: input.target_price,
      store: input.store ?? 'any',
    })
    return alert
  },

  getAlertsByUserId: async (userId: string): Promise<PriceAlert[]> => {
    const alerts = await alertQueries.findActiveByUserId(userId)
    return alerts
  },

  deleteAlertForUser: async (id: number, userId: string): Promise<boolean> => {
    const wasDeleted = await alertQueries.deactivateByUserId(id, userId)

    if (!wasDeleted) {
      auditLogger.warn('alerts.delete_rejected', {
        alert_id: id,
        user_id: userId,
        reason: 'not_found_or_not_owned',
      })
      throw new AppError(
        'Alert not found or you do not have permission to delete it.',
        404
      )
    }

    auditLogger.info('alerts.deleted', {
      alert_id: id,
      user_id: userId,
    })

    return true
  },

  // Called by the alertChecker cron job every 6 hours.
  // Finds all alerts whose target price has been met,
  // sends the notification email for each one,
  // then marks them as triggered so they don't fire again.
  checkAndFireAlerts: async (): Promise<void> => {
    const triggerable: TriggeredAlert[] = await alertQueries.findTriggerable()

    if (triggerable.length === 0) {
      console.log('[alertService] No alerts to fire in this cycle.')
      return
    }

    console.log(
      `[alertService] Found ${triggerable.length} alert(s) to fire.`
    )

    // Process each triggered alert sequentially — not concurrently.
    // If one email fails we want to continue with the rest and log
    // the failure individually rather than failing the entire batch.
    for (const triggered of triggerable) {
      try {
        await emailService.sendPriceAlert(triggered)
        await alertQueries.markTriggered(triggered.alert_id)

        console.log(
          `[alertService] Alert ${triggered.alert_id} fired for ${triggered.email}`
        )
      } catch (err) {
        // Log and continue — a failed email should not stop other alerts
        console.error(
          `[alertService] Failed to fire alert ${triggered.alert_id}:`,
          err
        )
      }
    }
  },
}

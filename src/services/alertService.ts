// decide-api/src/services/alertService.ts

import { alertQueries } from '../db/queries/alertQueries'
import { phoneQueries } from '../db/queries/phoneQueries'
import { alertPolicy } from '../config/alertPolicy'
import { emailService } from './emailService'
import { alertEntitlementService } from './alertEntitlementService'
import {
  CreateOwnedAlertInput,
  PriceAlert,
  TriggeredAlert,
} from '../types'
import { AppError } from '../utils/AppError'
import { auditLogger } from '../utils/auditLogger'

const MAX_NEARBY_ALERT_EMAILS_PER_RECIPIENT_PER_CHECK = 2

const isNearbyAlert = (alert: TriggeredAlert): boolean =>
  alert.alert_kind === 'nearby_trusted' || alert.alert_kind === 'nearby_marketplace'

const isExactAlert = (alert: TriggeredAlert): boolean =>
  alert.alert_kind === 'exact_trusted' ||
  alert.alert_kind === 'exact_marketplace'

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

    if (input.variant_id) {
      const phoneDetail = await phoneQueries.findBySlug(phone.slug)
      const matchingVariant = phoneDetail?.variants?.find(
        (variant) => variant.id === input.variant_id && variant.is_active
      )

      if (!matchingVariant) {
        auditLogger.warn('alerts.create_rejected', {
          user_id: input.user_id,
          phone_id: input.phone_id,
          variant_id: input.variant_id,
          reason: 'variant_not_found_for_phone',
        })
        throw new AppError(
          'That tracked configuration was not found for this phone.',
          400
        )
      }
    }

    const entitlement = await alertEntitlementService.getForUser(input.user_id)
    const premiumEntitlement = alertPolicy.getEntitlement(alertPolicy.premiumPlan)
    const requestedNearbyDeals = input.nearby_deals_enabled === true
    const requestedMarketplaceAlerts =
      input.marketplace_alerts_enabled === true || input.store === 'jiji'
    const requestedAboveTargetPercent = input.max_above_target_percent ?? 0

    if (
      requestedMarketplaceAlerts &&
      !entitlement.marketplace_alerts_enabled
    ) {
      auditLogger.warn('alerts.create_rejected', {
        user_id: input.user_id,
        phone_id: input.phone_id,
        variant_id: input.variant_id ?? null,
        reason: 'marketplace_alert_requires_premium',
        plan: entitlement.plan,
      })
      throw new AppError(
        `Jiji marketplace alerts are part of ${premiumEntitlement.label}. Free Launch keeps one trusted-store alert so email costs stay sustainable.`,
        402
      )
    }

    if (
      requestedNearbyDeals &&
      !entitlement.smart_nearby_alerts_enabled
    ) {
      auditLogger.warn('alerts.create_rejected', {
        user_id: input.user_id,
        phone_id: input.phone_id,
        variant_id: input.variant_id ?? null,
        reason: 'smart_nearby_requires_premium',
        plan: entitlement.plan,
      })
      throw new AppError(
        `Smart Nearby Alerts are part of ${premiumEntitlement.label}. Free Launch keeps one exact trusted-store alert.`,
        402
      )
    }

    if (
      requestedAboveTargetPercent >
      entitlement.default_max_above_target_percent
    ) {
      throw new AppError(
        `${entitlement.label} supports nearby alerts up to ${entitlement.default_max_above_target_percent}% above your target.`,
        entitlement.plan === 'free' ? 402 : 400
      )
    }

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
        entitlement.plan === 'free'
          ? `Free Launch includes 1 active trusted-store alert. Upgrade to ${premiumEntitlement.label} for ${premiumEntitlement.max_active_alerts} active alerts and Jiji marketplace alerts.`
          : `Your ${entitlement.label} Decide plan supports up to ${entitlement.max_active_alerts} active alerts. Remove one to create another.`,
        entitlement.plan === 'free' ? 402 : 429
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
        `Your ${entitlement.label} Decide plan can create up to ${entitlement.max_creations_per_24h} alerts in 24 hours.`,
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
        alert.variant_id === (input.variant_id ?? null) &&
        alert.target_price === input.target_price &&
        alert.store === (input.store ?? null)
    )

    if (isDuplicate) {
      auditLogger.warn('alerts.create_rejected', {
        user_id: input.user_id,
        phone_id: input.phone_id,
        variant_id: input.variant_id ?? null,
        target_price: input.target_price,
        store: input.store ?? 'any',
        reason: 'duplicate_active_alert',
      })
      throw new AppError(
        'You already have an active alert for this phone at this price.',
        409
      )
    }

    const alertInput: CreateOwnedAlertInput = {
      ...input,
      nearby_deals_enabled:
        entitlement.smart_nearby_alerts_enabled && requestedNearbyDeals,
      marketplace_alerts_enabled:
        entitlement.marketplace_alerts_enabled && requestedMarketplaceAlerts,
      max_above_target_percent:
        entitlement.smart_nearby_alerts_enabled && requestedNearbyDeals
          ? requestedAboveTargetPercent ||
            entitlement.default_max_above_target_percent
          : 0,
    }

    const alert = await alertQueries.insertOwned(alertInput)
    auditLogger.info('alerts.created', {
      alert_id: alert.id,
      user_id: input.user_id,
      email: input.email,
      phone_id: input.phone_id,
      variant_id: input.variant_id ?? null,
      target_price: input.target_price,
      store: input.store ?? 'any',
      nearby_deals_enabled: alertInput.nearby_deals_enabled,
      marketplace_alerts_enabled: alertInput.marketplace_alerts_enabled,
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
    const exactTriggerable: TriggeredAlert[] = await alertQueries.findTriggerable()
    const smartTriggerable: TriggeredAlert[] =
      await alertQueries.findSmartTriggerable()
    const triggerable = [...exactTriggerable, ...smartTriggerable]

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
    const nearbyEmailsSentByRecipient = new Map<string, number>()

    for (const triggered of triggerable) {
      try {
        const recipientKey = triggered.email.trim().toLowerCase()
        const isNearby = isNearbyAlert(triggered)

        if (isNearby) {
          const sentCount = nearbyEmailsSentByRecipient.get(recipientKey) ?? 0

          if (sentCount >= MAX_NEARBY_ALERT_EMAILS_PER_RECIPIENT_PER_CHECK) {
            auditLogger.info('alerts.nearby_deferred', {
              alert_id: triggered.alert_id,
              email: triggered.email,
              alert_kind: triggered.alert_kind,
              matched_phone_id: triggered.matched_phone_id ?? null,
              reason: 'recipient_nearby_cycle_cap_reached',
              cap: MAX_NEARBY_ALERT_EMAILS_PER_RECIPIENT_PER_CHECK,
            })
            continue
          }
        }

        let notificationId: number | null = null

        if (triggered.alert_kind !== 'exact_trusted') {
          notificationId = await alertQueries.reserveNotification(triggered)

          if (notificationId == null) {
            continue
          }
        }

        await emailService.sendPriceAlert(triggered)

        if (notificationId != null) {
          await alertQueries.markNotificationSent(notificationId)
        }

        if (isExactAlert(triggered)) {
          await alertQueries.markTriggered(triggered.alert_id)
        }

        if (isNearby) {
          nearbyEmailsSentByRecipient.set(
            recipientKey,
            (nearbyEmailsSentByRecipient.get(recipientKey) ?? 0) + 1
          )
        }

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

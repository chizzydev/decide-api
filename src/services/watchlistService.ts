import { savedPhoneQueries } from '../db/queries/savedPhoneQueries'
import { alertQueries } from '../db/queries/alertQueries'
import { phoneQueries } from '../db/queries/phoneQueries'
import { phoneLongevityService } from './phoneLongevityService'
import { repairSupportService } from './repairSupportService'
import { resaleValueService } from './resaleValueService'
import { focusedVariantService } from './focusedVariantService'
import type {
  WatchlistItem,
  WatchlistOwnershipSignals,
  WatchlistResponse,
  WatchlistSummary,
} from '../types'

const UNKNOWN_OWNERSHIP: WatchlistOwnershipSignals = {
  support_outlook: 'unknown',
  repair_outlook: 'unknown',
  resale_outlook: 'unknown',
}

const buildSummary = (items: WatchlistItem[]): WatchlistSummary => {
  const alertCoveredCount = items.filter(
    (item) => item.alerts.active_alert_count > 0
  ).length
  const recentlyCheaperCount = items.filter(
    (item) => (item.recent_drop_amount_ngn ?? 0) > 0
  ).length

  return {
    saved_count: items.length,
    alert_covered_count: alertCoveredCount,
    recently_cheaper_count: recentlyCheaperCount,
    unprotected_count: Math.max(0, items.length - alertCoveredCount),
  }
}

const getFocusedBestPrice = (prices: Array<{ price_ngn: number; in_stock: boolean }>): number | null => {
  const priced = prices.filter((price) => price.price_ngn > 0)
  if (priced.length === 0) return null

  const inStock = priced.filter((price) => price.in_stock)
  const source = inStock.length > 0 ? inStock : priced

  return Math.min(...source.map((price) => price.price_ngn))
}

const getFocusedFreshestAt = (
  prices: Array<{ price_ngn: number; scraped_at: Date }>
): Date | null => {
  const priced = prices.filter((price) => price.price_ngn > 0)
  if (priced.length === 0) return null

  return priced.reduce((freshest, current) =>
    current.scraped_at > freshest.scraped_at ? current : freshest
  ).scraped_at
}

export const watchlistService = {
  async getByUserId(userId: string): Promise<WatchlistResponse> {
    const [rows, activeAlerts] = await Promise.all([
      savedPhoneQueries.getWatchlistByUserId(userId),
      alertQueries.findActiveByUserId(userId),
    ])

    const items = await Promise.all(
      rows.map(async (row): Promise<WatchlistItem> => {
        const phone = await phoneQueries.findBySlug(row.phone_slug)
        const ownership = phone
          ? {
              support_outlook: phoneLongevityService.getSignal(phone).support_outlook,
              repair_outlook: repairSupportService.getSignal(phone).outlook,
              resale_outlook: resaleValueService.getSignal(phone).outlook,
            }
          : UNKNOWN_OWNERSHIP
        const focusedVariant = phone ? focusedVariantService.select(phone) : null
        const focusedBestPrice =
          focusedVariant && focusedVariant.prices.length > 0
            ? getFocusedBestPrice(focusedVariant.prices)
            : null
        const focusedFreshestAt =
          focusedVariant && focusedVariant.prices.length > 0
            ? getFocusedFreshestAt(focusedVariant.prices)
            : null
        const relevantAlerts = activeAlerts.filter(
          (alert) =>
            alert.phone_id === row.phone_id &&
            (alert.variant_id == null ||
              alert.variant_id === focusedVariant?.id)
        )
        const nearestAlert = relevantAlerts.reduce<(typeof relevantAlerts)[number] | null>(
          (nearest, alert) => {
            if (!nearest || alert.target_price < nearest.target_price) {
              return alert
            }

            return nearest
          },
          null
        )

        return {
          saved_entry_id: row.saved_entry_id,
          saved_at: row.saved_at,
          phone_id: row.phone_id,
          phone_name: row.phone_name,
          phone_slug: row.phone_slug,
          brand_name: row.brand_name,
          image_url: row.image_url,
          current_best_price_ngn: focusedBestPrice ?? row.current_best_price_ngn,
          freshest_price_at: focusedFreshestAt ?? row.freshest_price_at,
          recent_drop_amount_ngn: row.recent_drop_amount_ngn,
          recent_drop_percent: row.recent_drop_percent,
          recent_drop_store: row.recent_drop_store,
          alerts: {
            active_alert_count: relevantAlerts.length,
            nearest_target_price: nearestAlert?.target_price ?? null,
            nearest_alert_store: nearestAlert?.store ?? null,
          },
          ownership,
          focused_variant: focusedVariant
            ? {
                id: focusedVariant.id,
                label: focusedVariant.label,
                ram_gb: focusedVariant.ram_gb,
                storage_gb: focusedVariant.storage_gb,
                is_default: focusedVariant.is_default,
              }
            : null,
        }
      })
    )

    return {
      generated_at: new Date().toISOString(),
      summary: buildSummary(items),
      items,
    }
  },
}

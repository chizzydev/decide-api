import { phoneQueries } from '../db/queries/phoneQueries'
import { priceQueries } from '../db/queries/priceQueries'
import {
  LongevitySignal,
  MarketStore,
  PhonePriceHistoryVariantOption,
  PhonePriceHistoryResponse,
  PriceDropRadarFilters,
  PriceDropRadarResponse,
  PriceHistoryOptions,
  PriceHistoryPoint,
  PriceRecord,
  RepairSupportSignal,
  ResaleValueSignal,
  StorePriceHistorySeries,
} from '../types'
import { phoneLongevityService } from './phoneLongevityService'
import { repairSupportService } from './repairSupportService'
import { resaleValueService } from './resaleValueService'

const TRACKED_STORES: MarketStore[] = ['jumia', 'slot']

const buildVariantOptions = (
  phone: Awaited<ReturnType<typeof phoneQueries.findBySlug>>
): PhonePriceHistoryVariantOption[] => {
  if (!phone?.variants?.length) {
    return []
  }

  return phone.variants
    .filter((variant) => variant.prices.length > 0)
    .map((variant) => {
      const currentPrices = variant.prices
        .map((price) => price.price_ngn)
        .filter((value) => Number.isFinite(value) && value > 0)

      return {
        id: variant.id,
        label: variant.label,
        is_default: variant.is_default,
        tracked_store_count: variant.prices.length,
        current_best_price_ngn:
          currentPrices.length > 0 ? Math.min(...currentPrices) : null,
      }
    })
    .sort((left, right) => {
      if (left.is_default !== right.is_default) {
        return Number(right.is_default) - Number(left.is_default)
      }

      if (left.current_best_price_ngn !== right.current_best_price_ngn) {
        if (left.current_best_price_ngn === null) return 1
        if (right.current_best_price_ngn === null) return -1
        return left.current_best_price_ngn - right.current_best_price_ngn
      }

      return left.label.localeCompare(right.label)
    })
}

const toHistoryPoints = (rows: PriceRecord[]): PriceHistoryPoint[] =>
  rows.map((row) => ({
    price_ngn: row.price_ngn,
    in_stock: row.in_stock,
    scraped_at: row.scraped_at,
  }))

const buildSeries = (
  store: MarketStore,
  rows: PriceRecord[]
): StorePriceHistorySeries => {
  const points = toHistoryPoints(rows)
  const latestPoint = points.at(-1) ?? null
  const previousPoint = points.length >= 2 ? points.at(-2) ?? null : null

  const currentPrice = latestPoint?.price_ngn ?? null
  const previousPrice = previousPoint?.price_ngn ?? null
  const changeAmount =
    currentPrice !== null && previousPrice !== null
      ? previousPrice - currentPrice
      : null
  const changePercent =
    changeAmount !== null && previousPrice && previousPrice > 0
      ? Number(((changeAmount / previousPrice) * 100).toFixed(1))
      : null

  return {
    store,
    current_price_ngn: currentPrice,
    previous_price_ngn: previousPrice,
    change_amount_ngn: changeAmount,
    change_percent: changePercent,
    freshest_scraped_at: latestPoint?.scraped_at ?? null,
    points,
  }
}

interface MarketOwnershipSignals {
  longevity_signal: LongevitySignal
  repair_support_signal: RepairSupportSignal
  resale_value_signal: ResaleValueSignal
}

const buildOwnershipSignals = async (
  slug: string
): Promise<MarketOwnershipSignals | null> => {
  const phone = await phoneQueries.findBySlug(slug)

  if (!phone) {
    return null
  }

  return {
    longevity_signal: phoneLongevityService.getSignal(phone),
    repair_support_signal: repairSupportService.getSignal(phone),
    resale_value_signal: resaleValueService.getSignal(phone),
  }
}

export const priceRadarService = {
  getPhonePriceHistory: async (
    slug: string,
    options: PriceHistoryOptions
  ): Promise<PhonePriceHistoryResponse | null> => {
    const phone = await phoneQueries.findBySlug(slug)

    if (!phone) {
      return null
    }

    const availableVariants = buildVariantOptions(phone)
    const selectedVariant =
      availableVariants.find((variant) => variant.id === options.variant_id) ??
      availableVariants.find((variant) => variant.is_default) ??
      availableVariants[0] ??
      null

    const stores = options.store ? [options.store] : TRACKED_STORES

    const series = await Promise.all(
      stores.map(async (store) => {
        const rows = await priceQueries.findHistoryByPhoneAndStore(
          phone.id,
          store,
          options.days,
          selectedVariant?.id ?? null
        )

        return buildSeries(store, rows)
      })
    )

    const currentPrices = series
      .map((entry) => entry.current_price_ngn)
      .filter((value): value is number => value !== null)

    const freshestDates = series
      .map((entry) => entry.freshest_scraped_at)
      .filter((value): value is Date => value instanceof Date)

    return {
      phone_id: phone.id,
      phone_name: phone.name,
      phone_slug: phone.slug,
      brand_name: phone.brand_name,
      image_url: phone.image_url,
      days: options.days,
      selected_variant_id: selectedVariant?.id ?? null,
      selected_variant_label: selectedVariant?.label ?? null,
      available_variants: availableVariants,
      series,
      summary: {
        lowest_current_price_ngn:
          currentPrices.length > 0 ? Math.min(...currentPrices) : null,
        highest_current_price_ngn:
          currentPrices.length > 0 ? Math.max(...currentPrices) : null,
        tracked_store_count: series.filter((entry) => entry.points.length > 0)
          .length,
        freshest_scraped_at:
          freshestDates.length > 0
            ? freshestDates.sort(
                (left, right) => right.getTime() - left.getTime()
              )[0]
            : null,
      },
    }
  },

  getPriceDropRadar: async (
    filters: PriceDropRadarFilters
  ): Promise<PriceDropRadarResponse> => {
    const deals = await priceQueries.findPriceDropRadar(filters)
    const uniqueSlugs = Array.from(new Set(deals.map((deal) => deal.phone_slug)))
    const ownershipEntries: Array<readonly [string, MarketOwnershipSignals | null]> = []

    for (const slug of uniqueSlugs) {
      ownershipEntries.push([slug, await buildOwnershipSignals(slug)] as const)
    }
    const ownershipBySlug = new Map(ownershipEntries)
    const enrichedDeals = deals.map((deal) => ({
      ...deal,
      ownership: ownershipBySlug.get(deal.phone_slug) ?? null,
    }))

    return {
      filters,
      generated_at: new Date().toISOString(),
      deals: enrichedDeals,
    }
  },
}

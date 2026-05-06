import { phoneQueries } from '../db/queries/phoneQueries'
import { priceQueries } from '../db/queries/priceQueries'
import { buyNowWaitService } from './buyNowWaitService'
import { phoneLongevityService } from './phoneLongevityService'
import { repairSupportService } from './repairSupportService'
import { resaleValueService } from './resaleValueService'
import type {
  BuyNowWaitResponse,
  EditorialComputationContext,
  EditorialPhoneSummary,
  EditorialPriceSignal,
  StillWorthItLabel,
  StillWorthItResponse,
} from '../types'

const TRACKED_STORES = ['jumia', 'slot'] as const
const TRACKED_DAYS = 180

const pushUnique = (target: string[], value: string): void => {
  if (!target.includes(value)) {
    target.push(value)
  }
}

const getAndroidFamily = (context: EditorialComputationContext): string => {
  const brand = context.phone.brand_name.toLowerCase()
  const name = context.phone.name.toLowerCase()

  if (brand.includes('samsung')) return 'samsung'
  if (brand.includes('xiaomi') || name.includes('redmi') || name.includes('poco')) {
    return 'xiaomi'
  }
  if (brand.includes('tecno') || brand.includes('infinix') || brand.includes('itel')) {
    return 'transsion'
  }
  if (brand.includes('oppo') || brand.includes('vivo') || brand.includes('realme')) {
    return 'bbk'
  }
  if (brand.includes('google') || name.includes('pixel')) return 'pixel'
  if (brand.includes('oneplus')) return 'oneplus'

  return 'other'
}

const isRealisticUsedIphoneBuy = (context: EditorialComputationContext): boolean => {
  const { phone, longevity_signal, repair_support_signal } = context
  const age = longevity_signal.years_since_release

  return (
    (phone.os_type === 'ios' ||
      phone.brand_name.toLowerCase() === 'apple' ||
      phone.name.toLowerCase().includes('iphone')) &&
    age != null &&
    age >= 3 &&
    age <= 7 &&
    repair_support_signal.outlook !== 'weak'
  )
}

const isRealisticBudgetAndroidBuy = (
  context: EditorialComputationContext
): boolean => {
  const { phone, longevity_signal, repair_support_signal } = context
  const age = longevity_signal.years_since_release
  const family = getAndroidFamily(context)
  const hasLocalPath =
    repair_support_signal.outlook === 'strong' ||
    repair_support_signal.outlook === 'fair'

  if (
    phone.os_type !== 'android' ||
    age == null ||
    age < 2 ||
    !hasLocalPath ||
    phone.gray_market_risk === 'high' ||
    phone.score_value < 7
  ) {
    return false
  }

  if (family === 'samsung') return age <= 5
  if (family === 'transsion' || family === 'bbk') return age <= 4
  if (family === 'xiaomi') return age <= 4

  return false
}

const getCurrentBestPrice = (
  prices: Array<{ price_ngn: number; in_stock: boolean }>
): number | null => {
  const inStock = prices
    .filter((price) => price.in_stock && price.price_ngn > 0)
    .map((price) => price.price_ngn)

  if (inStock.length > 0) {
    return Math.min(...inStock)
  }

  const fallback = prices
    .filter((price) => price.price_ngn > 0)
    .map((price) => price.price_ngn)

  return fallback.length > 0 ? Math.min(...fallback) : null
}

const buildPriceSignal = async (
  phoneId: number,
  currentPrices: Array<{ price_ngn: number; in_stock: boolean }>
): Promise<EditorialPriceSignal> => {
  const histories = await Promise.all(
    TRACKED_STORES.map((store) =>
      priceQueries.findHistoryByPhoneAndStore(phoneId, store, TRACKED_DAYS)
    )
  )

  const allRows = histories.flat()
  const inStockRows = allRows.filter((row) => row.in_stock)
  const signalRows = inStockRows.length > 0 ? inStockRows : allRows
  const currentBestPrice = getCurrentBestPrice(currentPrices)

  if (signalRows.length === 0) {
    return {
      current_best_price_ngn: currentBestPrice,
      historical_low_price_ngn: null,
      historical_high_price_ngn: null,
      price_position: 'unknown',
      tracked_days: TRACKED_DAYS,
      tracked_store_count: 0,
      recent_drop_count: 0,
      strongest_recent_drop_ngn: null,
      strongest_recent_drop_percent: null,
      freshest_scraped_at: null,
      summary: 'Decide has not collected enough history yet to call a price trend on this phone.',
    }
  }

  const historicalLow = Math.min(...signalRows.map((row) => row.price_ngn))
  const historicalHigh = Math.max(...signalRows.map((row) => row.price_ngn))
  const freshest = signalRows
    .map((row) => row.scraped_at)
    .sort((left, right) => right.getTime() - left.getTime())[0]

  let recentDropCount = 0
  let strongestDropAmount: number | null = null
  let strongestDropPercent: number | null = null

  histories.forEach((rows) => {
    const groupedRows = new Map<string, typeof rows>()

    rows
      .filter((row) => row.in_stock)
      .forEach((row) => {
        const key = `${row.store}:${row.variant_id ?? 'base'}`
        const group = groupedRows.get(key) ?? []
        group.push(row)
        groupedRows.set(key, group)
      })

    groupedRows.forEach((group) => {
      const latest = group.at(-1)
      const previous = group.length >= 2 ? group.at(-2) : null

      if (!latest || !previous || previous.price_ngn <= latest.price_ngn) {
        return
      }

      const dropAmount = previous.price_ngn - latest.price_ngn
      const dropPercent = Number(((dropAmount / previous.price_ngn) * 100).toFixed(1))

      recentDropCount += 1

      if (strongestDropAmount == null || dropAmount > strongestDropAmount) {
        strongestDropAmount = dropAmount
        strongestDropPercent = dropPercent
      }
    })
  })

  let pricePosition: EditorialPriceSignal['price_position'] = 'unknown'

  if (currentBestPrice != null) {
    const range = historicalHigh - historicalLow

    if (range <= 0 || currentBestPrice <= historicalLow * 1.03) {
      pricePosition = 'near_low'
    } else if (
      currentBestPrice >= historicalLow + range * 0.7 ||
      currentBestPrice >= historicalHigh * 0.97
    ) {
      pricePosition = 'near_high'
    } else {
      pricePosition = 'mid_range'
    }
  }

  const summaryByPosition: Record<EditorialPriceSignal['price_position'], string> = {
    near_low:
      'Current trusted-store pricing sits close to the lower end of Decide history, which is usually where buyers want it.',
    mid_range:
      'Current trusted-store pricing sits in the middle of its recent range, so value depends more on the phone itself than on a major discount.',
    near_high:
      'Current trusted-store pricing still sits near the high end of Decide history, so this is not the cleanest buy window yet.',
    unknown:
      'Decide has not collected enough trend confidence yet to place this price cleanly.',
  }

  return {
    current_best_price_ngn: currentBestPrice,
    historical_low_price_ngn: historicalLow,
    historical_high_price_ngn: historicalHigh,
    price_position: pricePosition,
    tracked_days: TRACKED_DAYS,
    tracked_store_count: histories.filter((rows) =>
      rows.some((row) => row.in_stock)
    ).length,
    recent_drop_count: recentDropCount,
    strongest_recent_drop_ngn: strongestDropAmount,
    strongest_recent_drop_percent: strongestDropPercent,
    freshest_scraped_at: freshest ?? null,
    summary: summaryByPosition[pricePosition],
  }
}

const toPhoneSummary = (context: EditorialComputationContext): EditorialPhoneSummary => ({
  id: context.phone.id,
  name: context.phone.name,
  slug: context.phone.slug,
  brand_name: context.phone.brand_name,
  image_url: context.phone.image_url,
  released_year: context.phone.released_year,
})

const buildStillWorthItReasons = (context: EditorialComputationContext): string[] => {
  const reasons: string[] = []
  const { phone, price_signal, longevity_signal, repair_support_signal } = context
  const realisticUsedIphoneBuy = isRealisticUsedIphoneBuy(context)
  const realisticBudgetAndroidBuy = isRealisticBudgetAndroidBuy(context)

  if (realisticUsedIphoneBuy) {
    pushUnique(
      reasons,
      'It can still be a sensible Nigerian-market iPhone buy when the unit is original, clean, and priced properly.'
    )
  }

  if (realisticBudgetAndroidBuy) {
    pushUnique(
      reasons,
      'It can still be a sensible Nigerian-market Android buy when the condition is clean and repairs will not be a struggle.'
    )
  }

  if (phone.score_value >= 7) {
    pushUnique(reasons, 'Its Decide value score still holds up well enough to stay in the conversation.')
  }

  if (
    longevity_signal.support_outlook === 'strong' ||
    longevity_signal.support_outlook === 'good'
  ) {
    pushUnique(reasons, 'It still has enough support runway for someone who wants to keep it beyond this year.')
  } else if (realisticUsedIphoneBuy) {
    pushUnique(
      reasons,
      'Shorter support runway matters, but it should not erase the fact that many people are buying for reliable daily use at a real budget.'
    )
  } else if (realisticBudgetAndroidBuy) {
    pushUnique(
      reasons,
      'Shorter update runway matters, but a fair price and decent local support can still make this practical.'
    )
  }

  if (repair_support_signal.outlook !== 'weak') {
    pushUnique(reasons, 'Local ownership risk is not the worst part of this phone.')
  }

  if (price_signal.price_position === 'near_low') {
    pushUnique(reasons, 'Recent tracked pricing is doing it a favour; this would be harder to defend at a higher price.')
  }

  if (reasons.length === 0) {
    pushUnique(reasons, price_signal.summary)
  }

  return reasons
}

const buildStillWorthItTradeoffs = (context: EditorialComputationContext): string[] => {
  const tradeoffs: string[] = []
  const { phone, price_signal, longevity_signal, repair_support_signal, resale_value_signal } =
    context
  const realisticUsedIphoneBuy = isRealisticUsedIphoneBuy(context)
  const realisticBudgetAndroidBuy = isRealisticBudgetAndroidBuy(context)
  const androidFamily = getAndroidFamily(context)

  if (longevity_signal.support_outlook === 'limited') {
    pushUnique(
      tradeoffs,
      realisticUsedIphoneBuy
        ? 'Support runway is getting tight, so the right price and a clean unit matter more than the model name.'
        : realisticBudgetAndroidBuy
          ? 'Update runway is getting tight, so the price should leave room for the age of the phone.'
        : 'Support runway is getting tight, so this is better as a shorter-horizon buy.'
    )
  }

  if (longevity_signal.support_outlook === 'expired') {
    pushUnique(
      tradeoffs,
      realisticUsedIphoneBuy
        ? 'Support is already late-stage, so treat this as a practical buy, not a phone to hold for many years.'
        : realisticBudgetAndroidBuy
          ? 'Support is already late-stage, so this should be priced like a practical budget buy, not a fresh model.'
        : 'Support runway is already effectively over, which makes the phone age faster from here.'
    )
  }

  if (realisticUsedIphoneBuy) {
    pushUnique(
      tradeoffs,
      'If the next iPhone generation is only a small jump in price, it is usually the wiser buy.'
    )
    pushUnique(
      tradeoffs,
      'Walk away from weak battery health, broken Face ID, hidden display replacements, or unclear iCloud status, even when the price looks friendly.'
    )
  }

  if (realisticBudgetAndroidBuy) {
    pushUnique(
      tradeoffs,
      'If a newer model is only a small jump in price, the newer one is usually the calmer buy.'
    )

    if (androidFamily === 'xiaomi') {
      pushUnique(
        tradeoffs,
        'For Redmi, Poco, or Xiaomi, confirm Global ROM and avoid units with strange software history.'
      )
    }

    if (androidFamily === 'samsung') {
      pushUnique(
        tradeoffs,
        'For Samsung, run the diagnostic check and avoid units with Knox or display issues.'
      )
    }
  }

  if (price_signal.price_position === 'near_high') {
    pushUnique(
      tradeoffs,
      'The current tracked price is asking too much for a phone this far into its life.'
    )
  }

  if (repair_support_signal.outlook === 'weak') {
    pushUnique(
      tradeoffs,
      'Repair and local support risk can wipe out the savings if the unit develops problems.'
    )
  }

  if (resale_value_signal.outlook === 'weak') {
    pushUnique(
      tradeoffs,
      'Its resale outlook is weak, so your long-term value depends heavily on buying it cheaply now.'
    )
  }

  if (phone.gray_market_risk === 'high') {
    pushUnique(
      tradeoffs,
      'Grey-market risk is still high enough that you need proof, patience, and a seller you can hold accountable.'
    )
  }

  return tradeoffs
}

const buildStillWorthItVerdict = (
  context: EditorialComputationContext
): {
  verdict: StillWorthItResponse['verdict']
  reasons: string[]
  tradeoffs: string[]
} => {
  const reasons = buildStillWorthItReasons(context)
  const tradeoffs = buildStillWorthItTradeoffs(context)
  const { phone, price_signal, longevity_signal, repair_support_signal } = context
  const age = longevity_signal.years_since_release
  const realisticUsedIphoneBuy = isRealisticUsedIphoneBuy(context)
  const realisticBudgetAndroidBuy = isRealisticBudgetAndroidBuy(context)

  let label: StillWorthItLabel
  let headline: string
  let summary: string
  let tone: StillWorthItResponse['verdict']['tone']

  if (
    (longevity_signal.support_outlook === 'expired' &&
      !realisticUsedIphoneBuy &&
      !realisticBudgetAndroidBuy) ||
    (age != null && age >= 5 && repair_support_signal.outlook === 'weak')
  ) {
    label = 'not_worth_it'
    headline = 'Not worth it now'
    summary =
      'Too many age and ownership risks have piled up. At this point, a low price alone is not enough.'
    tone = 'negative'
  } else if (realisticUsedIphoneBuy && price_signal.price_position === 'near_high') {
    label = 'worth_it_if_discounted'
    headline = 'Worth it at the right price'
    summary =
      'It can still serve well, but only if the price respects its age and the unit passes the important checks.'
    tone = 'warning'
  } else if (realisticUsedIphoneBuy) {
    label = 'aging_fast'
    headline = 'Still usable, buy carefully'
    summary =
      'A newer iPhone is cleaner for the long run, but this can still be a fair buy when the condition and price are right.'
    tone = 'neutral'
  } else if (realisticBudgetAndroidBuy && price_signal.price_position === 'near_high') {
    label = 'worth_it_if_discounted'
    headline = 'Worth it at the right price'
    summary =
      'It can still work for a careful buyer, but the price needs to respect its age and update runway.'
    tone = 'warning'
  } else if (realisticBudgetAndroidBuy) {
    label = 'aging_fast'
    headline = 'Still useful, buy carefully'
    summary =
      'A newer Android is safer if the gap is small, but this can still be a fair buy when condition, support, and price line up.'
    tone = 'neutral'
  } else if (
    (longevity_signal.support_outlook === 'strong' ||
      longevity_signal.support_outlook === 'good') &&
    phone.score_value >= 7 &&
    repair_support_signal.outlook !== 'weak'
  ) {
    label = 'still_worth_it'
    headline = 'Still worth it'
    summary =
      'The value, support runway, and ownership risk still line up well enough for this phone to make sense today.'
    tone = 'positive'
  } else if (
    longevity_signal.support_outlook === 'limited' ||
    (age != null && age >= 4)
  ) {
    label = 'aging_fast'
    headline = 'Aging fast'
    summary =
      'It can still make sense for the right price, but age and shorter support runway are catching up quickly.'
    tone = 'warning'
  } else if (price_signal.price_position === 'near_high') {
    label = 'worth_it_if_discounted'
    headline = 'Worth it if discounted'
    summary =
      'The phone itself can still make sense, but the current tracked price is taking away too much of the upside.'
    tone = 'warning'
  } else {
    label = 'worth_it_if_discounted'
    headline = 'Worth it if discounted'
    summary =
      'There is still some value here, but it is strongest only when you can buy below the richer end of the market.'
    tone = 'neutral'
  }

  return {
    verdict: {
      label,
      headline,
      summary,
      tone,
    },
    reasons,
    tradeoffs,
  }
}

const buildContext = async (
  slug: string
): Promise<EditorialComputationContext | null> => {
  const phone = await phoneQueries.findBySlug(slug)

  if (!phone) {
    return null
  }

  const priceSignal = await buildPriceSignal(phone.id, phone.prices)
  const longevitySignal = phoneLongevityService.getSignal(phone)
  const repairSupportSignal = repairSupportService.getSignal(phone)
  const resaleValueSignal = resaleValueService.getSignal(phone)

  return {
    phone,
    price_signal: priceSignal,
    longevity_signal: longevitySignal,
    repair_support_signal: repairSupportSignal,
    resale_value_signal: resaleValueSignal,
  }
}

export const editorialService = {
  async getBuyNowWaitBySlug(slug: string): Promise<BuyNowWaitResponse | null> {
    const context = await buildContext(slug)

    if (!context) {
      return null
    }

    const result = buyNowWaitService.getResponse(context)

    return {
      phone: toPhoneSummary(context),
      verdict: result.verdict,
      reasons: result.reasons,
      tradeoffs: result.tradeoffs,
      price_signal: context.price_signal,
      longevity_signal: context.longevity_signal,
      repair_support_signal: context.repair_support_signal,
      resale_value_signal: context.resale_value_signal,
      generated_at: new Date().toISOString(),
    }
  },

  async getStillWorthItBySlug(slug: string): Promise<StillWorthItResponse | null> {
    const context = await buildContext(slug)

    if (!context) {
      return null
    }

    const result = buildStillWorthItVerdict(context)

    return {
      phone: toPhoneSummary(context),
      verdict: result.verdict,
      reasons: result.reasons,
      tradeoffs: result.tradeoffs,
      price_signal: context.price_signal,
      longevity_signal: context.longevity_signal,
      repair_support_signal: context.repair_support_signal,
      resale_value_signal: context.resale_value_signal,
      generated_at: new Date().toISOString(),
    }
  },
}

import type {
  MarketplaceOfferLeadRow,
  MarketplaceOfferRow,
} from '../db/queries/marketplaceOfferQueries'

export type MarketplaceDealQuality =
  | 'strong_lead'
  | 'fair_lead'
  | 'context_only'
  | 'risky'

export type MarketplaceRiskLevel = 'low' | 'medium' | 'high'

export interface MarketplaceOfferIntelligence {
  deal_quality: MarketplaceDealQuality
  risk_level: MarketplaceRiskLevel
  reason_labels: string[]
  safe_buying_steps: string[]
  buyer_note: string
}

export type EnrichedMarketplaceOffer<T extends MarketplaceOfferRow> = T &
  MarketplaceOfferIntelligence

interface EnrichOptions {
  trustedPriceNgn?: number | null
  peerPrices?: number[]
}

const SAFE_BUYING_STEPS = [
  'Do not pay before inspection or a trusted handoff.',
  'If the seller is far away, ask someone near that area to inspect the phone first.',
  'Confirm IMEI, SIM/network lock, battery health, screen, cameras, charging, and biometrics before paying.',
  'Meet in a safe public place and keep the listing/chat evidence until the deal is settled.',
]

const getDaysOld = (date: Date) => {
  const time = date instanceof Date ? date.getTime() : new Date(date).getTime()
  if (!Number.isFinite(time)) return Number.POSITIVE_INFINITY
  return Math.max(0, (Date.now() - time) / 86_400_000)
}

const getMedian = (values: number[]) => {
  const sorted = values
    .filter((value) => Number.isFinite(value) && value > 0)
    .sort((left, right) => left - right)

  if (sorted.length === 0) return null

  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 0
    ? Math.round((sorted[middle - 1] + sorted[middle]) / 2)
    : sorted[middle]
}

const qualityRank: Record<MarketplaceDealQuality, number> = {
  strong_lead: 0,
  fair_lead: 1,
  context_only: 2,
  risky: 3,
}

const riskRank: Record<MarketplaceRiskLevel, number> = {
  low: 0,
  medium: 1,
  high: 2,
}

const DEFAULT_LEAD_FEED_LIMIT = 12
const FIRST_PASS_MAX_PER_PHONE = 1
const FIRST_PASS_MAX_PER_BRAND = 1

const getBrandKey = (brandName: string | null | undefined) =>
  (brandName ?? '').trim().toLowerCase()

const hasReachedLimit = <T extends MarketplaceOfferLeadRow>(
  offer: EnrichedMarketplaceOffer<T>,
  phoneCounts: Map<number, number>,
  brandCounts: Map<string, number>,
  maxPerPhone: number,
  maxPerBrand: number
) => {
  const phoneCount = phoneCounts.get(offer.phone_id) ?? 0
  const brandCount = brandCounts.get(getBrandKey(offer.brand_name)) ?? 0

  return phoneCount >= maxPerPhone || brandCount >= maxPerBrand
}

const addLead = <T extends MarketplaceOfferLeadRow>(
  selected: EnrichedMarketplaceOffer<T>[],
  selectedIds: Set<number>,
  phoneCounts: Map<number, number>,
  brandCounts: Map<string, number>,
  offer: EnrichedMarketplaceOffer<T>
) => {
  selected.push(offer)
  selectedIds.add(offer.id)
  phoneCounts.set(offer.phone_id, (phoneCounts.get(offer.phone_id) ?? 0) + 1)

  const brandKey = getBrandKey(offer.brand_name)
  brandCounts.set(brandKey, (brandCounts.get(brandKey) ?? 0) + 1)
}

const getDealQualityLabel = (quality: MarketplaceDealQuality) => {
  if (quality === 'strong_lead') return 'Strong Jiji lead'
  if (quality === 'fair_lead') return 'Fair Jiji lead'
  if (quality === 'risky') return 'High-risk lead'
  return 'Context only'
}

const getPriceMovement = (offer: MarketplaceOfferRow) => {
  const previousPrice = offer.previous_price_ngn
  if (!previousPrice || previousPrice <= 0) return null

  const amount = previousPrice - offer.price_ngn
  const percent = Number(((amount / previousPrice) * 100).toFixed(1))

  return { amount, percent }
}

const enrichOffer = <T extends MarketplaceOfferRow>(
  offer: T,
  options: EnrichOptions
): EnrichedMarketplaceOffer<T> => {
  const trustedPrice = options.trustedPriceNgn ?? null
  const peerMedian = getMedian(options.peerPrices ?? [])
  const referencePrice = trustedPrice ?? peerMedian
  const daysOld = getDaysOld(offer.scraped_at)
  const confidence = Math.max(0, Math.min(100, offer.confidence_score))
  const movement = getPriceMovement(offer)
  const reasonLabels: string[] = []

  if (movement && movement.amount > 0) {
    reasonLabels.push(
      `Dropped ₦${movement.amount.toLocaleString('en-NG')} since last Jiji sync`
    )
  } else if (movement && movement.amount < 0) {
    reasonLabels.push(
      `Rose ₦${Math.abs(movement.amount).toLocaleString('en-NG')} since last Jiji sync`
    )
  }

  if (confidence >= 75) reasonLabels.push('Strong title match')
  else if (confidence >= 55) reasonLabels.push('Usable title match')
  else reasonLabels.push('Weak title match')

  if (offer.location) reasonLabels.push(`Location shown: ${offer.location}`)
  else reasonLabels.push('Seller location missing')

  if (offer.condition_label) reasonLabels.push(`${offer.condition_label} listing`)
  else reasonLabels.push('Condition not clearly stated')

  if (daysOld <= 1) reasonLabels.push('Fresh Jiji sync')
  else if (daysOld <= 3) reasonLabels.push('Recently synced - recheck listing')
  else if (daysOld <= 14) reasonLabels.push('Needs freshness check')
  else reasonLabels.push('Older marketplace signal')

  if (trustedPrice) {
    if (offer.price_ngn <= trustedPrice * 0.8) {
      reasonLabels.push('Meaningfully below trusted-store price')
    } else if (offer.price_ngn <= trustedPrice * 0.95) {
      reasonLabels.push('Slightly below trusted-store price')
    } else if (offer.price_ngn > trustedPrice * 1.1) {
      reasonLabels.push('Above trusted-store price')
    }
  } else if (peerMedian) {
    if (offer.price_ngn <= peerMedian * 0.85) {
      reasonLabels.push('Below nearby Jiji range')
    } else if (offer.price_ngn <= peerMedian * 1.1) {
      reasonLabels.push('Inside nearby Jiji range')
    } else {
      reasonLabels.push('Above nearby Jiji range')
    }
  }

  const suspiciouslyCheap =
    referencePrice !== null && offer.price_ngn < referencePrice * 0.45
  const weakMetadata = !offer.location || !offer.condition_label
  const stale = daysOld > 14

  const riskLevel: MarketplaceRiskLevel =
    confidence < 45 || suspiciouslyCheap
      ? 'high'
      : weakMetadata || stale || confidence < 65
        ? 'medium'
        : 'low'

  const dealQuality: MarketplaceDealQuality =
    riskLevel === 'high'
      ? 'risky'
      : movement && movement.amount > 0 && confidence >= 60
        ? 'strong_lead'
        : trustedPrice && offer.price_ngn <= trustedPrice * 0.9
        ? 'strong_lead'
        : !trustedPrice && peerMedian && offer.price_ngn <= peerMedian * 1.05
          ? 'fair_lead'
          : confidence >= 70 && !stale
            ? 'fair_lead'
            : 'context_only'

  const buyerNote =
    dealQuality === 'strong_lead'
      ? 'Looks worth checking quickly, but only with inspection-first safety.'
      : dealQuality === 'fair_lead'
        ? 'Useful lead for bargain hunting, but still verify seller and device before money moves.'
        : dealQuality === 'risky'
          ? 'Treat this as risky until the seller, phone, and price are independently verified.'
          : 'Use this mainly to understand street pricing, not as a buy signal by itself.'

  return {
    ...offer,
    deal_quality: dealQuality,
    risk_level: riskLevel,
    reason_labels: [getDealQualityLabel(dealQuality), ...reasonLabels].slice(0, 6),
    safe_buying_steps: SAFE_BUYING_STEPS,
    buyer_note: buyerNote,
  }
}

export const marketplaceIntelligenceService = {
  enrichOffers: <T extends MarketplaceOfferRow>(
    offers: T[],
    options: EnrichOptions = {}
  ): EnrichedMarketplaceOffer<T>[] => {
    const peerPrices =
      options.peerPrices ??
      offers.map((offer) => offer.price_ngn).filter((price) => price > 0)

    return offers
      .map((offer) => enrichOffer(offer, { ...options, peerPrices }))
      .sort((left, right) => {
        const qualityDelta =
          qualityRank[left.deal_quality] - qualityRank[right.deal_quality]
        if (qualityDelta !== 0) return qualityDelta

        const riskDelta = riskRank[left.risk_level] - riskRank[right.risk_level]
        if (riskDelta !== 0) return riskDelta

        if (left.confidence_score !== right.confidence_score) {
          return right.confidence_score - left.confidence_score
        }

        const leftTime = new Date(left.scraped_at).getTime()
        const rightTime = new Date(right.scraped_at).getTime()
        if (leftTime !== rightTime) return rightTime - leftTime

        return left.price_ngn - right.price_ngn
      })
  },

  summarizeLeads: (offers: EnrichedMarketplaceOffer<MarketplaceOfferLeadRow>[]) => ({
    strong_leads: offers.filter((offer) => offer.deal_quality === 'strong_lead')
      .length,
    fair_leads: offers.filter((offer) => offer.deal_quality === 'fair_lead')
      .length,
    high_risk_leads: offers.filter((offer) => offer.risk_level === 'high').length,
  }),

  diversifyLeadFeed: <T extends MarketplaceOfferLeadRow>(
    offers: EnrichedMarketplaceOffer<T>[],
    limit = DEFAULT_LEAD_FEED_LIMIT
  ): EnrichedMarketplaceOffer<T>[] => {
    const safeLimit = Math.max(1, Math.min(limit, 50))
    const selected: EnrichedMarketplaceOffer<T>[] = []
    const selectedIds = new Set<number>()
    const phoneCounts = new Map<number, number>()
    const brandCounts = new Map<string, number>()

    for (const offer of offers) {
      if (selected.length >= safeLimit) break
      if (
        hasReachedLimit(
          offer,
          phoneCounts,
          brandCounts,
          FIRST_PASS_MAX_PER_PHONE,
          FIRST_PASS_MAX_PER_BRAND
        )
      ) {
        continue
      }

      addLead(selected, selectedIds, phoneCounts, brandCounts, offer)
    }

    for (const offer of offers) {
      if (selected.length >= safeLimit) break
      if (selectedIds.has(offer.id)) continue

      addLead(selected, selectedIds, phoneCounts, brandCounts, offer)
    }

    return selected
  },
}

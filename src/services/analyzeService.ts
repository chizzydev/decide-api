// decide-api/src/services/analyzeService.ts

import pool from '../config/db'
import { scorePhones } from './scoringService'
import { UserPreferences, ScoredPhone } from '../types'
import { AnalyzeInput } from '../validators/analyzeValidator'

export type VerdictLabel =
  | 'excellent_choice'
  | 'good_choice'
  | 'decent_but_better'
  | 'not_recommended'
  | 'avoid'

export interface VerdictMeta {
  label: VerdictLabel
  headline: string
  subheadline: string
  colour: 'green' | 'blue' | 'yellow' | 'orange' | 'red'
  emoji: string
}

const getVerdictMeta = (match_percentage: number): VerdictMeta => {
  if (match_percentage >= 80) {
    return {
      label: 'excellent_choice',
      headline: 'Excellent choice',
      subheadline: 'This phone is a strong fit for your needs.',
      colour: 'green',
      emoji: '✅',
    }
  }

  if (match_percentage >= 65) {
    return {
      label: 'good_choice',
      headline: 'Good choice',
      subheadline: 'Solid match. A few tradeoffs but nothing that should stop you.',
      colour: 'blue',
      emoji: '👍',
    }
  }

  if (match_percentage >= 50) {
    return {
      label: 'decent_but_better',
      headline: 'Decent — but better options exist',
      subheadline: 'This phone works, but there are stronger alternatives nearby.',
      colour: 'yellow',
      emoji: '⚠️',
    }
  }

  if (match_percentage >= 30) {
    return {
      label: 'not_recommended',
      headline: 'Not recommended',
      subheadline: 'Significant tradeoffs for this use case. See alternatives below.',
      colour: 'orange',
      emoji: '🔶',
    }
  }

  return {
    label: 'avoid',
    headline: 'Avoid',
    subheadline: 'This phone fails key requirements for your use case.',
    colour: 'red',
    emoji: '❌',
  }
}

export type DealbreakerReason =
  | 'too_old'
  | 'old_and_risky'
  | 'triple_red_flag'
  | 'fails_usage'
  | 'no_price'

export interface PhoneVerdict {
  phone: ScoredPhone
  verdict: VerdictMeta
  budget_status: 'within_budget' | 'above_budget' | 'no_price_data' | 'no_budget'
  price_gap_ngn: number | null
}

export interface AnalyzeResult {
  verdict?: PhoneVerdict
  dealbreaker?: {
    reason: DealbreakerReason
    message: string
  }
  alternatives: ScoredPhone[]
}

interface RawPhoneRow {
  id: number
  name: string
  slug: string
  brand_name: string
  os_type: 'android' | 'ios'
  released_year: number | null
  gray_market_risk: 'low' | 'medium' | 'high'
  local_support_quality: 'good' | 'fair' | 'poor' | null
  ram_gb: number | null
  has_5g: boolean
  score_battery: number
  score_camera: number
  score_performance: number
  score_build: number
  score_value: number
}

interface AnalyzePhoneRow extends RawPhoneRow {
  image_url: string | null
  gray_market_note: string | null
  local_support_note: string | null
  has_nfc: boolean
  charging_speed_w: number | null
  battery_mah: number | null
  tags?: string[]
}

const CURRENT_YEAR = new Date().getFullYear()

const DEFAULT_PRIORITIES: UserPreferences['priorities'] = {
  battery: 5,
  camera: 5,
  performance: 5,
  build: 5,
}

const NO_BUDGET_CAP = 10_000_000

const buildAnalyzePreferences = ({
  os_type,
  budget_max,
  usage_type,
  priorities,
}: {
  os_type: UserPreferences['os_type']
  budget_max: number
  usage_type: UserPreferences['usage_type']
  priorities: UserPreferences['priorities']
}): UserPreferences => {
  return {
    os_type,
    brand_preference: 'any',
    budget_max,
    usage_type,
    priorities,
    ranking_mode: 'balanced',
    is_generic: false,
  }
}

const getDealbreakerReason = (phone: RawPhoneRow): DealbreakerReason | null => {
  const age = phone.released_year != null ? CURRENT_YEAR - phone.released_year : 99

  if (age > 5) return 'too_old'
  if (age > 3 && phone.gray_market_risk === 'high') return 'old_and_risky'

  if (
    phone.local_support_quality === 'poor' &&
    phone.gray_market_risk === 'high' &&
    phone.released_year != null &&
    phone.released_year < 2022
  ) {
    return 'triple_red_flag'
  }

  return null
}

const dealbreakerMessage = (
  reason: DealbreakerReason,
  phone: RawPhoneRow
): string => {
  const age = phone.released_year != null ? CURRENT_YEAR - phone.released_year : null

  switch (reason) {
    case 'too_old':
      return `The ${phone.name} was released in ${phone.released_year} — ${age} years ago. At this age, grey market units likely have degraded batteries and approaching end of software support. We don't recommend it.`

    case 'old_and_risky':
      return `The ${phone.name} is ${age} years old and classified as high gray market risk in Nigeria. That combination is a genuine buyer risk — degraded battery, no warranty recourse, and limited repair support.`

    case 'triple_red_flag':
      return `The ${phone.name} has three red flags: poor local support, high gray market risk, and age. Not worth the risk when better alternatives exist nearby.`

    case 'fails_usage':
      return `The ${phone.name} doesn't meet the minimum spec requirements for this use case. It would underperform here.`

    case 'no_price':
      return `We don't have current price data for the ${phone.name} in Nigeria. We can't evaluate value properly without knowing what it actually costs here.`
  }
}

export const analyzePhone = async (
  input: AnalyzeInput
): Promise<AnalyzeResult> => {
  const { phone_slug, budget, usage_type, priorities } = input
  const resolvedPriorities = priorities ?? DEFAULT_PRIORITIES

  const phoneResult = await pool.query<AnalyzePhoneRow>(
    `SELECT
       p.*,
       b.name AS brand_name
     FROM phones p
     JOIN brands b ON b.id = p.brand_id
     WHERE p.slug = $1
       AND p.is_active = true`,
    [phone_slug]
  )

  const phone = phoneResult.rows[0]

  if (!phone) {
    const err = new Error(`Phone not found: ${phone_slug}`) as Error & {
      statusCode: number
    }
    err.statusCode = 404
    throw err
  }

  const dealbreakerReason = getDealbreakerReason(phone)

  const priceResult = await pool.query<{ price_ngn: number | null }>(
    `SELECT MIN(price_ngn) AS price_ngn
     FROM prices
     WHERE phone_id = $1
       AND price_ngn > 0`,
    [phone.id]
  )

  const lowestPrice = priceResult.rows[0]?.price_ngn ?? null

  const alternatives = await getAlternatives({
    os_type: phone.os_type,
    budget,
    reference_price: lowestPrice,
    usage_type,
    priorities: resolvedPriorities,
    exclude_slug: phone_slug,
  })

  if (!lowestPrice && !dealbreakerReason) {
    return {
      dealbreaker: {
        reason: 'no_price',
        message: dealbreakerMessage('no_price', phone),
      },
      alternatives,
    }
  }

  if (dealbreakerReason) {
    return {
      dealbreaker: {
        reason: dealbreakerReason,
        message: dealbreakerMessage(dealbreakerReason, phone),
      },
      alternatives,
    }
  }

  const effectiveBudget =
    typeof budget === 'number' ? budget : (lowestPrice ?? NO_BUDGET_CAP)

  const preferences = buildAnalyzePreferences({
    os_type: phone.os_type,
    budget_max: effectiveBudget,
    usage_type,
    priorities: resolvedPriorities,
  })

  const tagResult = await pool.query<{ tag: string }>(
    `SELECT tag
     FROM phone_tags
     WHERE phone_id = $1
     ORDER BY tag ASC`,
    [phone.id]
  )

  const tags = tagResult.rows.map((row) => row.tag)

  const scored = await scorePhones([{ ...phone, tags }], preferences)

  if (scored.length === 0) {
    return {
      dealbreaker: {
        reason: 'fails_usage',
        message: `The ${phone.name} doesn't meet the minimum spec requirements for ${usage_type}. It would underperform for this use case.`,
      },
      alternatives,
    }
  }

  const result = scored[0]

  const cleanedResult: ScoredPhone =
    typeof budget === 'number'
      ? result
      : {
          ...result,
          reasons: result.reasons.filter(
            (reason) =>
              !/budget|sweet spot|priced at|saving you|right in your budget range|above your budget/i.test(
                reason
              )
          ),
          tradeoffs: result.tradeoffs.filter(
            (tradeoff) => !/budget|above your budget|stretch/i.test(tradeoff)
          ),
        }

  let budget_status: PhoneVerdict['budget_status'] = 'no_budget'
  let price_gap_ngn: number | null = null

  if (!lowestPrice) {
    budget_status = 'no_price_data'
  } else if (typeof budget === 'number') {
    if (lowestPrice <= budget) {
      budget_status = 'within_budget'
      price_gap_ngn = budget - lowestPrice
    } else {
      budget_status = 'above_budget'
      price_gap_ngn = lowestPrice - budget
    }
  }

  return {
    verdict: {
      phone: cleanedResult,
      verdict: getVerdictMeta(cleanedResult.match_percentage),
      budget_status,
      price_gap_ngn,
    },
    alternatives,
  }
}

const getAlternatives = async ({
  os_type,
  budget,
  reference_price,
  usage_type,
  priorities,
  exclude_slug,
}: {
  os_type: 'android' | 'ios'
  budget?: number
  reference_price: number | null
  usage_type: UserPreferences['usage_type']
  priorities: UserPreferences['priorities']
  exclude_slug: string
}): Promise<ScoredPhone[]> => {
  const { phoneQueries } = await import('../db/queries/phoneQueries')

  const effectiveBudget =
    typeof budget === 'number'
      ? Math.round(budget * 1.05)
      : reference_price !== null
        ? Math.round(reference_price * 1.05)
        : NO_BUDGET_CAP

  const candidates = await phoneQueries.findForRecommendation(os_type, effectiveBudget)
  const filtered = candidates.filter((phone) => phone.slug !== exclude_slug)

  if (filtered.length === 0) return []

  const preferences = buildAnalyzePreferences({
    os_type,
    budget_max: effectiveBudget,
    usage_type,
    priorities,
  })

  const scored = await scorePhones(filtered, preferences)
  return scored.slice(0, 3)
}
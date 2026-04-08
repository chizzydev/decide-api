import pool from '../config/db'
import {
  UserPreferences,
  ScoredPhone,
  RecommendationConstraintMode,
} from '../types'
import { formatCompactNaira } from '../utils/formatPrice'

interface PhoneRow {
  id: number
  name: string
  slug: string
  brand_name: string
  image_url: string | null
  os_type: 'android' | 'ios'
  score_battery: number
  score_camera: number
  score_performance: number
  score_build: number
  score_value: number
  gray_market_risk: 'low' | 'medium' | 'high'
  gray_market_note: string | null
  local_support_quality: 'good' | 'fair' | 'poor' | null
  local_support_note: string | null
  released_year: number | null
  ram_gb: number | null
  has_5g: boolean
  has_nfc: boolean
  charging_speed_w: number | null
  battery_mah: number | null
  tags?: string[]
}

interface PriceRow {
  phone_id: number
  store: 'jumia' | 'slot'
  price_ngn: number
  url: string | null
  in_stock: boolean
  scraped_at: Date
}

interface ScorePhonesOptions {
  constraint_mode?: RecommendationConstraintMode
}

interface UsageThresholds {
  min_camera?: number
  min_performance?: number
  min_battery?: number
  min_build?: number
  min_ram_gb?: number
}

interface AggregatedPriceRow {
  phone_id: number
  store: 'jumia' | 'slot'
  price_ngn: number
  url: string | null
  in_stock: boolean
  scraped_at: Date
}

type InternalBudgetTier =
  | 'sweet_spot'
  | 'value_pick'
  | 'stretch'
  | 'too_cheap'
  | 'below_floor'

type BudgetMode = 'open' | 'ceiling' | 'floor' | 'range' | 'anchor'

interface BudgetProfile {
  mode: BudgetMode
  min?: number
  max?: number
  anchor: number
}

type UsageWeights = {
  battery: number
  camera: number
  performance: number
  build: number
  value: number
}

interface RangeFitProfile {
  targetPosition: number
  targetWidth: number
  sweetSpotMin: number
  sweetSpotMax: number
  inRangeFloor: number
}

const CURRENT_YEAR = new Date().getFullYear()
const MAX_AGE_ABSOLUTE = 5
const MAX_AGE_HIGH_RISK = 3
const OPEN_ENDED_THRESHOLD = 9_500_000

const USAGE_THRESHOLDS: Record<UserPreferences['usage_type'], UsageThresholds> = {
  general: {},
  photo: { min_camera: 7 },
  gaming: { min_performance: 7, min_ram_gb: 6, min_battery: 6 },
  work: { min_performance: 7, min_build: 6, min_battery: 6 },
  student: { min_battery: 6 },
  social: { min_camera: 7 },
  flex: { min_build: 7, min_camera: 7 },
}

const USAGE_WEIGHTS: Record<UserPreferences['usage_type'], UsageWeights> = {
  general: {
    performance: 0.31,
    battery: 0.22,
    build: 0.23,
    camera: 0.16,
    value: 0.08,
  },
  gaming: {
    performance: 0.58,
    battery: 0.18,
    build: 0.10,
    camera: 0.03,
    value: 0.11,
  },
  photo: {
    camera: 0.57,
    performance: 0.17,
    build: 0.10,
    battery: 0.07,
    value: 0.09,
  },
  student: {
    value: 0.23,
    battery: 0.28,
    build: 0.16,
    performance: 0.18,
    camera: 0.15,
  },
  work: {
    performance: 0.35,
    battery: 0.19,
    build: 0.28,
    camera: 0.06,
    value: 0.12,
  },
  social: {
    camera: 0.53,
    performance: 0.14,
    value: 0.11,
    battery: 0.12,
    build: 0.10,
  },
  flex: {
    build: 0.38,
    camera: 0.27,
    performance: 0.18,
    battery: 0.06,
    value: 0.11,
  },
}

const pushUnique = (items: string[], value?: string): void => {
  if (!value) return
  if (!items.includes(value)) items.push(value)
}

const clamp = (value: number, min = 0, max = 1): number =>
  Math.min(max, Math.max(min, value))

const hasMeaningfulPriority = (value: number): boolean => value >= 7
const normalisePriority = (value: number): number => (value - 1) / 11
const normaliseTenPointScore = (value: number): number => clamp(value / 10)

const resolveBudgetProfile = (preferences: UserPreferences): BudgetProfile => {
  if (
    preferences.is_approximate &&
    typeof preferences.target_budget === 'number'
  ) {
    return { mode: 'anchor', anchor: preferences.target_budget }
  }

  const minBudget = preferences.budget_min
  const maxBudget = preferences.budget_max

  const hasMin = typeof minBudget === 'number'
  const hasMax =
    typeof maxBudget === 'number' &&
    maxBudget < OPEN_ENDED_THRESHOLD

  if (hasMin && hasMax && minBudget != null && maxBudget != null) {
    return {
      mode: 'range',
      min: minBudget,
      max: maxBudget,
      anchor: Math.round((minBudget + maxBudget) / 2),
    }
  }

  if (hasMin && minBudget != null) {
    return {
      mode: 'floor',
      min: minBudget,
      anchor: minBudget,
    }
  }

  if (hasMax && maxBudget != null) {
    return {
      mode: 'ceiling',
      max: maxBudget,
      anchor: maxBudget,
    }
  }

  return { mode: 'open', anchor: preferences.budget_max }
}

const getRangeFitProfile = (
  preferences: UserPreferences
): RangeFitProfile => {
  const { usage_type: usageType, ranking_mode: rankingMode } = preferences

  if (rankingMode === 'value') {
    return {
      targetPosition: 0.28,
      targetWidth: 0.55,
      sweetSpotMin: 0,
      sweetSpotMax: 1,
      inRangeFloor: 0.55,
    }
  }

  if (usageType === 'gaming') {
    if (rankingMode === 'premium') {
      return {
        targetPosition: 0.86,
        targetWidth: 0.40,
        sweetSpotMin: 0.54,
        sweetSpotMax: 1,
        inRangeFloor: 0.74,
      }
    }

    return {
      targetPosition: 0.8,
      targetWidth: 0.42,
      sweetSpotMin: 0.46,
      sweetSpotMax: 1,
      inRangeFloor: 0.71,
    }
  }

  if (usageType === 'work') {
    if (rankingMode === 'premium') {
      return {
        targetPosition: 0.8,
        targetWidth: 0.38,
        sweetSpotMin: 0.5,
        sweetSpotMax: 1,
        inRangeFloor: 0.72,
      }
    }

    return {
      targetPosition: 0.72,
      targetWidth: 0.4,
      sweetSpotMin: 0.4,
      sweetSpotMax: 0.98,
      inRangeFloor: 0.69,
    }
  }

  if (
    usageType === 'photo' ||
    usageType === 'social' ||
    usageType === 'flex'
  ) {
    if (rankingMode === 'premium') {
      return {
        targetPosition: 0.76,
        targetWidth: 0.36,
        sweetSpotMin: 0.46,
        sweetSpotMax: 0.98,
        inRangeFloor: 0.7,
      }
    }

    return {
      targetPosition: 0.68,
      targetWidth: 0.38,
      sweetSpotMin: 0.38,
      sweetSpotMax: 0.95,
      inRangeFloor: 0.68,
    }
  }

  if (rankingMode === 'premium') {
    return {
      targetPosition: 0.72,
      targetWidth: 0.34,
      sweetSpotMin: 0.42,
      sweetSpotMax: 0.94,
      inRangeFloor: 0.68,
    }
  }

  if (rankingMode === 'best') {
    return {
      targetPosition: 0.62,
      targetWidth: 0.4,
      sweetSpotMin: 0.36,
      sweetSpotMax: 0.9,
      inRangeFloor: 0.66,
    }
  }

  return {
    targetPosition: 0.54,
    targetWidth: 0.42,
    sweetSpotMin: 0.3,
    sweetSpotMax: 0.88,
    inRangeFloor: 0.64,
  }
}

const passesDealbreakerFilter = (phone: PhoneRow): boolean => {
  const age = phone.released_year != null
    ? CURRENT_YEAR - phone.released_year
    : 99

  if (age > MAX_AGE_ABSOLUTE) return false
  if (age > MAX_AGE_HIGH_RISK && phone.gray_market_risk === 'high') return false

  if (
    phone.local_support_quality === 'poor' &&
    phone.gray_market_risk === 'high' &&
    phone.released_year != null &&
    phone.released_year < 2022
  ) {
    return false
  }

  return true
}

const getUsageThresholds = (
  usageType: UserPreferences['usage_type'],
  options: ScorePhonesOptions
): UsageThresholds => {
  const base = USAGE_THRESHOLDS[usageType]

  if (options.constraint_mode !== 'forced_brand_low_budget') {
    return base
  }

  return {
    min_camera: base.min_camera != null ? Math.max(0, base.min_camera - 1) : undefined,
    min_performance:
      base.min_performance != null ? Math.max(0, base.min_performance - 1) : undefined,
    min_battery:
      base.min_battery != null ? Math.max(0, base.min_battery - 1) : undefined,
    min_build: base.min_build != null ? Math.max(0, base.min_build - 1) : undefined,
    min_ram_gb: base.min_ram_gb != null ? Math.max(0, base.min_ram_gb - 1) : undefined,
  }
}

const passesUsageThresholds = (
  phone: PhoneRow,
  usageType: UserPreferences['usage_type'],
  options: ScorePhonesOptions
): boolean => {
  const thresholds = getUsageThresholds(usageType, options)

  if (thresholds.min_camera != null && phone.score_camera < thresholds.min_camera) {
    return false
  }

  if (
    thresholds.min_performance != null &&
    phone.score_performance < thresholds.min_performance
  ) {
    return false
  }

  if (thresholds.min_battery != null && phone.score_battery < thresholds.min_battery) {
    return false
  }

  if (thresholds.min_build != null && phone.score_build < thresholds.min_build) {
    return false
  }

  if (thresholds.min_ram_gb != null && (phone.ram_gb ?? 0) < thresholds.min_ram_gb) {
    return false
  }

  return true
}

const adjustWeightsForOs = (
  weights: UsageWeights,
  osType: string
): UsageWeights => {
  if (osType !== 'ios') return weights

  const cut = weights.battery * 0.45

  return {
    ...weights,
    battery: weights.battery - cut,
    performance: weights.performance + cut * 0.5,
    build: weights.build + cut * 0.35,
    value: weights.value + cut * 0.15,
  }
}

const calculateBaseScore = (
  phone: PhoneRow,
  preferences: UserPreferences
): number => {
  const { priorities, usage_type, os_type } = preferences
  const resolvedOs = os_type === 'any' ? phone.os_type : os_type
  const weights = adjustWeightsForOs(USAGE_WEIGHTS[usage_type], resolvedOs)

  const effBattery =
    weights.battery * (0.55 + 0.45 * normalisePriority(priorities.battery))
  const effCamera =
    weights.camera * (0.55 + 0.45 * normalisePriority(priorities.camera))
  const effPerformance =
    weights.performance * (0.55 + 0.45 * normalisePriority(priorities.performance))
  const effBuild =
    weights.build * (0.55 + 0.45 * normalisePriority(priorities.build))
  const effValue = weights.value

  const total = effBattery + effCamera + effPerformance + effBuild + effValue

  return (
    phone.score_battery * (effBattery / total) +
    phone.score_camera * (effCamera / total) +
    phone.score_performance * (effPerformance / total) +
    phone.score_build * (effBuild / total) +
    phone.score_value * (effValue / total)
  )
}

const getBudgetTier = (
  price: number,
  budgetProfile: BudgetProfile,
  preferences: UserPreferences,
  options: ScorePhonesOptions
): InternalBudgetTier => {
  const rankingMode = preferences.ranking_mode
  const isConstrained = options.constraint_mode === 'forced_brand_low_budget'

  if (budgetProfile.mode === 'floor') {
    const floor = budgetProfile.min!
    const ratio = price / floor

    if (ratio < 1) return 'below_floor'
    if (ratio <= 1.15) return 'sweet_spot'
    if (ratio <= 1.35) return 'value_pick'
    return 'stretch'
  }

  if (budgetProfile.mode === 'range') {
    const min = budgetProfile.min!
    const max = budgetProfile.max!

    if (price < min) return 'below_floor'
    if (price > max) return 'stretch'

    const position = (price - min) / Math.max(1, max - min)

    if (rankingMode === 'value') {
      return position <= 0.5 ? 'value_pick' : 'sweet_spot'
    }

    const rangeFit = getRangeFitProfile(preferences)

    return position >= rangeFit.sweetSpotMin &&
      position <= rangeFit.sweetSpotMax
      ? 'sweet_spot'
      : 'value_pick'
  }

  if (budgetProfile.mode === 'open') return 'sweet_spot'

  if (budgetProfile.mode === 'anchor') {
    const ratio = price / budgetProfile.anchor

    if (ratio >= 0.94 && ratio <= 1.06) return 'sweet_spot'
    if (ratio >= 0.82 && ratio < 0.94) return 'value_pick'
    if (ratio > 1.06 && ratio <= 1.15) return 'stretch'
    return ratio < 0.82 ? 'too_cheap' : 'stretch'
  }

  const budget = budgetProfile.max ?? budgetProfile.anchor
  const ratio = price / budget

  if (isConstrained) {
    if (ratio < 0.55) return 'too_cheap'
    if (ratio <= 1.0) return 'sweet_spot'
    return 'stretch'
  }

  if (rankingMode === 'value') {
    if (ratio < 0.35) return 'too_cheap'
    if (ratio < 0.82) return 'value_pick'
    if (ratio <= 1.0) return 'sweet_spot'
    return 'stretch'
  }

  if (ratio < 0.55) return 'too_cheap'
  if (ratio < 0.82) return 'value_pick'
  if (ratio <= 1.0) return 'sweet_spot'
  return 'stretch'
}

const getBudgetFitScore = (
  lowestPrice: number | null,
  budgetProfile: BudgetProfile,
  preferences: UserPreferences,
  options: ScorePhonesOptions
): number => {
  const rankingMode = preferences.ranking_mode

  if (lowestPrice == null) return 0.55

  if (options.constraint_mode === 'forced_brand_low_budget') {
    const budgetMax = budgetProfile.max ?? budgetProfile.anchor

    if (lowestPrice <= budgetMax) return 0.82

    const overshoot = (lowestPrice - budgetMax) / Math.max(1, budgetMax)
    return clamp(0.78 - overshoot * 1.6, 0.18, 0.82)
  }

  if (budgetProfile.mode === 'open') return 0.70

  if (budgetProfile.mode === 'anchor') {
    const ratio = lowestPrice / budgetProfile.anchor
    const distanceRatio =
      Math.abs(lowestPrice - budgetProfile.anchor) / Math.max(1, budgetProfile.anchor)

    const overshootRatio =
      lowestPrice > budgetProfile.anchor
        ? (lowestPrice - budgetProfile.anchor) / Math.max(1, budgetProfile.anchor)
        : 0

    const undershootRatio =
      lowestPrice < budgetProfile.anchor
        ? (budgetProfile.anchor - lowestPrice) / Math.max(1, budgetProfile.anchor)
        : 0

    const closeness = clamp(1 - distanceRatio / 0.16)
    const isHighAnchor = budgetProfile.anchor >= 900_000

    if (rankingMode === 'value') {
      const overshootPenalty = overshootRatio * 0.42
      const valueBonus = lowestPrice <= budgetProfile.anchor ? 0.08 : 0
      return clamp(closeness + valueBonus - overshootPenalty)
    }

    if (rankingMode === 'premium') {
      if (ratio < 0.78) {
        return clamp(isHighAnchor ? 0.08 : 0.16, 0.04, 0.16)
      }

      const overshootPenalty = overshootRatio * 0.58
      const undershootPenalty = undershootRatio * (isHighAnchor ? 0.75 : 0.50)
      return clamp(closeness - overshootPenalty - undershootPenalty)
    }

    if (rankingMode === 'best') {
      if (ratio < 0.72) {
        return clamp(isHighAnchor ? 0.10 : 0.20, 0.05, 0.20)
      }

      const overshootPenalty = overshootRatio * 0.50
      const undershootPenalty = undershootRatio * (isHighAnchor ? 0.62 : 0.38)
      return clamp(closeness - overshootPenalty - undershootPenalty)
    }

    if (ratio < 0.65) {
      return clamp(isHighAnchor ? 0.14 : 0.26, 0.08, 0.26)
    }

    const overshootPenalty = overshootRatio * 0.44
    const undershootPenalty = undershootRatio * (isHighAnchor ? 0.52 : 0.28)
    return clamp(closeness - overshootPenalty - undershootPenalty)
  }

  if (budgetProfile.mode === 'range') {
    const min = budgetProfile.min!
    const max = budgetProfile.max!

    if (lowestPrice < min) {
      const miss = (min - lowestPrice) / Math.max(1, min)
      return clamp(0.65 - miss * 1.5, 0.08, 0.65)
    }

    if (lowestPrice > max) {
      const miss = (lowestPrice - max) / Math.max(1, max)
      return clamp(0.62 - miss * 1.9, 0.05, 0.62)
    }

    if (rankingMode === 'value') {
      const lowerBias = clamp(1 - (lowestPrice - min) / Math.max(1, max - min))
      return clamp(0.55 + lowerBias * 0.35)
    }

    const position = (lowestPrice - min) / Math.max(1, max - min)
    const rangeFit = getRangeFitProfile(preferences)
    const distance = Math.abs(position - rangeFit.targetPosition)
    const closeness = clamp(1 - distance / rangeFit.targetWidth)

    return clamp(rangeFit.inRangeFloor + closeness * 0.24, 0.55, 0.96)
  }

  if (budgetProfile.mode === 'floor') {
    const floor = budgetProfile.min!

    if (lowestPrice < floor) {
      const miss = (floor - lowestPrice) / Math.max(1, floor)
      return clamp(0.55 - miss * 2.0, 0.04, 0.55)
    }

    const ratio = lowestPrice / floor
    if (ratio <= 1.12) return 0.95
    if (ratio <= 1.28) return 0.82
    if (ratio <= 1.45) return 0.68
    return 0.54
  }

  const ceiling = budgetProfile.max ?? budgetProfile.anchor

  if (lowestPrice > ceiling) {
    const miss = (lowestPrice - ceiling) / Math.max(1, ceiling)
    return clamp(0.60 - miss * 2.0, 0.04, 0.60)
  }

  const spendRatio = lowestPrice / Math.max(1, ceiling)
  const headroomRatio = 1 - spendRatio
  const isHighCeiling = ceiling >= 800_000

  if (rankingMode === 'value') {
    return clamp(0.62 + headroomRatio * 0.30)
  }

  if (rankingMode === 'premium') {
    if (spendRatio < 0.72) {
      return clamp(isHighCeiling ? 0.12 : 0.24, 0.08, 0.24)
    }

    const targetSpend = 0.90
    const distance = Math.abs(spendRatio - targetSpend)
    return clamp(0.92 - distance * 1.25, 0.20, 0.92)
  }

  if (rankingMode === 'best') {
    if (spendRatio < 0.66) {
      return clamp(isHighCeiling ? 0.16 : 0.28, 0.10, 0.28)
    }

    const targetSpend = 0.82
    const distance = Math.abs(spendRatio - targetSpend)
    return clamp(0.88 - distance * 1.05, 0.24, 0.88)
  }

  if (spendRatio < 0.60) {
    return clamp(isHighCeiling ? 0.22 : 0.34, 0.16, 0.34)
  }

  const targetSpend = 0.72
  const distance = Math.abs(spendRatio - targetSpend)
  return clamp(0.84 - distance * 0.95, 0.26, 0.84)
}

const getIntentFitScore = (
  phone: PhoneRow,
  preferences: UserPreferences
): number => {
  switch (preferences.usage_type) {
    case 'gaming':
      return clamp(
        normaliseTenPointScore(phone.score_performance) * 0.65 +
        normaliseTenPointScore(phone.score_battery) * 0.20 +
        clamp(((phone.ram_gb ?? 0) - 6) / 6) * 0.15
      )

    case 'social':
      return clamp(
        normaliseTenPointScore(phone.score_camera) * 0.72 +
        normaliseTenPointScore(phone.score_build) * 0.14 +
        normaliseTenPointScore(phone.score_battery) * 0.14
      )

    case 'photo':
      return clamp(
        normaliseTenPointScore(phone.score_camera) * 0.76 +
        normaliseTenPointScore(phone.score_performance) * 0.14 +
        normaliseTenPointScore(phone.score_build) * 0.10
      )

    case 'work':
      return clamp(
        normaliseTenPointScore(phone.score_performance) * 0.42 +
        normaliseTenPointScore(phone.score_build) * 0.28 +
        normaliseTenPointScore(phone.score_battery) * 0.20 +
        (phone.local_support_quality === 'good'
          ? 0.10
          : phone.local_support_quality === 'fair'
            ? 0.05
            : 0)
      )

    case 'student':
      return clamp(
        normaliseTenPointScore(phone.score_battery) * 0.42 +
        normaliseTenPointScore(phone.score_value) * 0.38 +
        normaliseTenPointScore(phone.score_performance) * 0.20
      )

    case 'flex':
      return clamp(
        normaliseTenPointScore(phone.score_build) * 0.58 +
        normaliseTenPointScore(phone.score_camera) * 0.22 +
        normaliseTenPointScore(phone.score_performance) * 0.20
      )

    default:
      return clamp(
        normaliseTenPointScore(phone.score_performance) * 0.30 +
        normaliseTenPointScore(phone.score_build) * 0.26 +
        normaliseTenPointScore(phone.score_camera) * 0.22 +
        normaliseTenPointScore(phone.score_battery) * 0.22
      )
  }
}

const getGenericBalanceScore = (
  phone: PhoneRow,
  preferences: UserPreferences
): number => {
  const isGeneric = preferences.is_generic ?? preferences.usage_type === 'general'
  if (!isGeneric) return 0

  const scores = [
    phone.score_battery,
    phone.score_camera,
    phone.score_performance,
    phone.score_build,
  ]

  const min = Math.min(...scores)
  const max = Math.max(...scores)
  const spread = max - min

  if (min >= 8 && spread <= 1.5) return 1
  if (min >= 7 && spread <= 2) return 0.8
  if (min >= 6 && spread <= 3) return 0.55
  return 0.2
}

const getPremiumExperienceScore = (
  phone: PhoneRow,
  preferences: UserPreferences,
  lowestPrice: number | null,
  budgetProfile: BudgetProfile
): number => {
  if (lowestPrice == null) return 0

  const budgetFit = getBudgetFitScore(
    lowestPrice,
    budgetProfile,
    preferences,
    { constraint_mode: 'normal' }
  )

  const performance = normaliseTenPointScore(phone.score_performance)
  const build = normaliseTenPointScore(phone.score_build)
  const camera = normaliseTenPointScore(phone.score_camera)

  if (phone.os_type === 'ios') {
    const iosBase = 0.42 + performance * 0.28 + build * 0.20 + camera * 0.10
    return clamp(iosBase * (0.80 + budgetFit * 0.20))
  }

  const flagshipLike = clamp(
    performance * 0.45 + build * 0.30 + camera * 0.25
  )

  if (flagshipLike >= 0.82) {
    return clamp(flagshipLike * (0.75 + budgetFit * 0.25))
  }

  if (flagshipLike >= 0.72) {
    return clamp(flagshipLike * 0.72)
  }

  return 0
}

const getMarketPenaltyScore = (phone: PhoneRow): number => {
  const grayRisk =
    phone.gray_market_risk === 'high'
      ? 0.24
      : phone.gray_market_risk === 'medium'
        ? 0.12
        : 0.03

  const supportPenalty =
    phone.local_support_quality === 'poor'
      ? 0.14
      : phone.local_support_quality === 'fair'
        ? 0.06
        : 0

  return clamp(grayRisk + supportPenalty, 0, 0.35)
}

const getAgePenaltyScore = (releasedYear: number | null): number => {
  if (releasedYear == null) return 0.10

  const age = CURRENT_YEAR - releasedYear
  if (age <= 1) return 0
  if (age === 2) return 0.02
  if (age === 3) return 0.06
  if (age === 4) return 0.12
  if (age === 5) return 0.18
  return 0.28
}

const getHighAnchorUnderutilizationPenalty = (
  lowestPrice: number | null,
  budgetProfile: BudgetProfile,
  preferences: UserPreferences
): number => {
  if (lowestPrice == null) return 0
  if (budgetProfile.mode !== 'anchor') return 0
  if (preferences.ranking_mode === 'value') return 0

  const anchor = budgetProfile.anchor
  if (anchor < 900_000) return 0

  const ratio = lowestPrice / Math.max(1, anchor)

  const baseFloor =
    preferences.ranking_mode === 'premium'
      ? 0.78
      : preferences.ranking_mode === 'best'
        ? 0.72
        : 0.68

  const usageFloorBoost =
    preferences.usage_type === 'gaming'
      ? 0.06
      : preferences.usage_type === 'flex'
        ? 0.05
        : 0

  const highAnchorBoost = anchor >= 1_500_000 ? 0.04 : 0
  const targetFloor = Math.min(
    0.86,
    baseFloor + usageFloorBoost + highAnchorBoost
  )

  if (ratio >= targetFloor) return 0

  const severity = clamp(
    (targetFloor - ratio) / Math.max(0.08, targetFloor - 0.35)
  )

  const scale =
    preferences.ranking_mode === 'premium'
      ? 2.8
      : preferences.ranking_mode === 'best'
        ? 2.4
        : 2.0

  const usageScaleBoost = preferences.usage_type === 'gaming' ? 0.55 : 0
  const anchorScaleBoost = anchor >= 1_500_000 ? 0.35 : 0

  return severity * (scale + usageScaleBoost + anchorScaleBoost)
}

const buildBudgetLeadReason = (
  preferences: UserPreferences,
  lowestPrice: number | null,
  budgetTier: InternalBudgetTier
): string | undefined => {
  const budgetProfile = resolveBudgetProfile(preferences)
  if (lowestPrice == null) return undefined

  if (budgetProfile.mode === 'floor' && budgetProfile.min != null) {
    if (lowestPrice >= budgetProfile.min) {
      return `Clears your ${formatCompactNaira(budgetProfile.min)} minimum spend target without feeling like a forced stretch`
    }

    return `Falls short of your requested premium spend direction, so it feels cheaper than the brief`
  }

  if (
    budgetProfile.mode === 'range' &&
    budgetProfile.min != null &&
    budgetProfile.max != null
  ) {
    return `Fits cleanly inside your ${formatCompactNaira(budgetProfile.min)} to ${formatCompactNaira(budgetProfile.max)} range`
  }

  if (budgetProfile.mode === 'anchor') {
    const diff = lowestPrice - budgetProfile.anchor

    if (Math.abs(diff) <= budgetProfile.anchor * 0.05) {
      return `Lands almost exactly on your ${formatCompactNaira(budgetProfile.anchor)} target`
    }

    if (diff < 0) {
      return `Comes in about ${formatCompactNaira(Math.abs(diff))} below your target while staying credible`
    }

    return `Runs about ${formatCompactNaira(diff)} above target, so you are paying a real stretch for it`
  }

  if (budgetTier === 'sweet_spot') {
    return 'Uses your budget in the right quality zone instead of wasting spend'
  }

  if (budgetTier === 'value_pick') {
    return 'Keeps useful budget headroom without collapsing the overall package'
  }

  return undefined
}

const buildUsageLeadReason = (
  phone: PhoneRow,
  preferences: UserPreferences
): string | undefined => {
  switch (preferences.usage_type) {
    case 'gaming':
      if (phone.score_performance >= 9 && (phone.ram_gb ?? 0) >= 12) {
        return `Top-tier performance (${phone.score_performance}/10) with stronger memory headroom for demanding games and heavier multitasking`
      }

      if (phone.score_performance >= 9) {
        return `Top-tier performance (${phone.score_performance}/10) for demanding games and heavier multitasking`
      }

      if (phone.score_performance >= 8) {
        return `Strong gaming-ready performance (${phone.score_performance}/10) with enough headroom for demanding use`
      }

      if (phone.score_performance >= 7) {
        return `Solid performance (${phone.score_performance}/10) that handles most games without obvious lag`
      }

      return undefined

    case 'social':
      if (phone.score_camera >= 9) {
        return `Exceptional camera (${phone.score_camera}/10) for photos, stories, reels, and everyday content`
      }

      if (phone.score_camera >= 8) {
        return `Strong camera (${phone.score_camera}/10) for social-first use without obvious weak spots`
      }

      if (phone.score_camera >= 7) {
        return `Decent camera (${phone.score_camera}/10) that handles most social content without feeling limited`
      }

      return undefined

    case 'photo':
      if (phone.score_camera >= 9) {
        return `Exceptional camera (${phone.score_camera}/10) for photography and video-first use`
      }

      if (phone.score_camera >= 8) {
        return `Strong camera (${phone.score_camera}/10) that makes sense for a camera-led brief`
      }

      if (phone.score_camera >= 7) {
        return `Capable camera (${phone.score_camera}/10) for everyday photography without obvious gaps`
      }

      return undefined

    case 'work':
      if (phone.score_performance >= 8 && phone.score_build >= 8) {
        return `Strong performance and build quality (${phone.score_performance}/10, ${phone.score_build}/10) built for heavier workdays`
      }

      if (phone.local_support_quality === 'good') {
        return 'Better local support in Nigeria makes it safer for a work-first device'
      }

      if (phone.score_battery >= 8) {
        return `Strong battery (${phone.score_battery}/10) keeps you running through longer workdays without a recharge`
      }

      return undefined

    case 'student':
      if (phone.score_battery >= 8) {
        return `Strong battery (${phone.score_battery}/10) makes it easier to get through a long day away from power`
      }

      if (phone.score_value >= 8) {
        return `Good overall value (${phone.score_value}/10) for what you pay at this budget`
      }

      return undefined

    case 'flex':
      if (phone.score_build >= 9) {
        return `Premium build quality (${phone.score_build}/10) gives it a genuine flagship in-hand feel`
      }

      if (phone.score_build >= 8) {
        return `Stronger build quality (${phone.score_build}/10) gives it a more premium in-hand feel`
      }

      return undefined

    default: {
      const scores = {
        battery: phone.score_battery,
        camera: phone.score_camera,
        performance: phone.score_performance,
        build: phone.score_build,
      }

      const best = Object.entries(scores).sort((a, b) => b[1] - a[1])[0]
      const worst = Object.entries(scores).sort((a, b) => a[1] - b[1])[0]
      const spread = best[1] - worst[1]
      const allGood = Object.values(scores).every((score) => score >= 7)

      if (allGood && spread <= 2) {
        return 'Feels genuinely well-rounded instead of winning on one spec and losing elsewhere'
      }

      const labels: Record<string, string> = {
        battery: `battery endurance (${phone.score_battery}/10)`,
        camera: `camera quality (${phone.score_camera}/10)`,
        performance: `performance (${phone.score_performance}/10)`,
        build: `build quality (${phone.score_build}/10)`,
      }

      if (best[1] >= 8) {
        return `Its strongest edge here is ${labels[best[0]]}`
      }

      return undefined
    }
  }
}

const buildPremiumReason = (
  phone: PhoneRow,
  preferences: UserPreferences,
  lowestPrice: number | null,
  budgetProfile: BudgetProfile
): string | undefined => {
  if (lowestPrice == null || preferences.ranking_mode === 'value') {
    return undefined
  }

  const premiumScore = getPremiumExperienceScore(
    phone,
    preferences,
    lowestPrice,
    budgetProfile
  )

  if (premiumScore < 0.72) return undefined

  if (phone.os_type === 'ios') {
    return 'Competes on polish, longevity, and overall experience rather than just raw spec-per-naira'
  }

  if (phone.score_performance >= 9 && phone.score_build >= 8) {
    return 'Feels like a genuinely premium device, not just a value phone with strong paper specs'
  }

  return undefined
}

const buildMarketReason = (
  phone: PhoneRow,
  preferences?: UserPreferences
): string | undefined => {
  if (phone.local_support_quality === 'good') {
    if (preferences?.usage_type === 'work') {
      return undefined
    }

    return 'Better local support in Nigeria makes repairs and after-sales help easier'
  }

  if (phone.gray_market_risk === 'low') {
    return 'Lower risk in the Nigerian market with better availability and support'
  }

  if (phone.has_5g) {
    return '5G support adds better long-term network headroom'
  }

  return undefined
}

const generateExplanation = (
  phone: PhoneRow,
  preferences: UserPreferences,
  lowestPrice: number | null,
  budgetTier: InternalBudgetTier,
  baseScore: number,
  options: ScorePhonesOptions
): { reasons: string[]; tradeoffs: string[] } => {
  const reasons: string[] = []
  const tradeoffs: string[] = []

  const { usage_type, budget_min, priorities, brand_preference } = preferences
  const budgetProfile = resolveBudgetProfile(preferences)
  const isGeneric = preferences.is_generic ?? usage_type === 'general'
  const isConstrained = options.constraint_mode === 'forced_brand_low_budget'

  const isCameraImportant =
    !isGeneric &&
    (
      usage_type === 'photo' ||
      usage_type === 'social' ||
      usage_type === 'flex' ||
      hasMeaningfulPriority(priorities.camera)
    )

  const isBatteryImportant =
    !isGeneric &&
    (
      usage_type === 'student' ||
      usage_type === 'gaming' ||
      hasMeaningfulPriority(priorities.battery)
    )

  const isPerformanceImportant =
    !isGeneric &&
    (
      usage_type === 'gaming' ||
      usage_type === 'work' ||
      hasMeaningfulPriority(priorities.performance)
    )

  if (isConstrained) {
    pushUnique(
      reasons,
      lowestPrice != null
        ? `Closest viable ${phone.brand_name} option we could stand behind around ${formatCompactNaira(lowestPrice)}`
        : `Closest viable ${phone.brand_name} option we could stand behind for your current budget`
    )
  }

  pushUnique(reasons, buildUsageLeadReason(phone, preferences))
  pushUnique(reasons, buildPremiumReason(phone, preferences, lowestPrice, budgetProfile))
  pushUnique(reasons, buildBudgetLeadReason(preferences, lowestPrice, budgetTier))

  if (baseScore >= 8.6 && isGeneric) {
    pushUnique(
      reasons,
      'Has strong cross-category quality without leaning too hard on value-only logic'
    )
  }

  pushUnique(reasons, buildMarketReason(phone, preferences))

  if (
    !isConstrained &&
    budgetProfile.mode === 'floor' &&
    lowestPrice != null &&
    budget_min != null &&
    lowestPrice < budget_min
  ) {
    const gap = budget_min - lowestPrice
    pushUnique(
      tradeoffs,
      `Sits about ${formatCompactNaira(gap)} below your requested minimum spend, so it may feel less premium than what you were asking for`
    )
  }

  if (
    budgetProfile.mode === 'anchor' &&
    lowestPrice != null &&
    lowestPrice > budgetProfile.anchor * 1.08
  ) {
    pushUnique(
      tradeoffs,
      'Price sits meaningfully above your target, so the stretch is not trivial'
    )
  }

  if (phone.gray_market_risk === 'high') {
    pushUnique(
      tradeoffs,
      `Grey market import risk is high, so verify ${
        phone.os_type === 'ios' ? 'iCloud activation status' : 'device lock status'
      } and seller credibility before paying`
    )
  } else if (phone.gray_market_risk === 'medium') {
    pushUnique(
      tradeoffs,
      'Some Nigerian units are grey imports, so confirm warranty and seller credibility before buying'
    )
  }

  if (phone.local_support_quality === 'poor') {
    pushUnique(
      tradeoffs,
      'Official after-sales support in Nigeria is weak, so repairs may rely on third-party shops'
    )
  }

  if (isCameraImportant && phone.score_camera < 8) {
    pushUnique(
      tradeoffs,
      `Camera is decent but not class-leading (${phone.score_camera}/10), so stronger camera-first alternatives exist`
    )
  }

  if (isBatteryImportant && phone.score_battery < 7) {
    pushUnique(
      tradeoffs,
      `Battery life is only average (${phone.score_battery}/10), so heavier users may need a recharge before day end`
    )
  }

  if (isPerformanceImportant && phone.score_performance < 8) {
    pushUnique(
      tradeoffs,
      `Performance is good but not top-tier (${phone.score_performance}/10), so very heavy users may notice the difference`
    )
  }

  if (phone.released_year != null) {
    const age = CURRENT_YEAR - phone.released_year
    if (age >= 4) {
      pushUnique(
        tradeoffs,
        `Released in ${phone.released_year}, so long-term freshness is weaker than newer alternatives`
      )
    }
  }

  if (isConstrained && brand_preference !== 'any') {
    pushUnique(
      tradeoffs,
      `Because you are forcing ${brand_preference}, better-value cross-brand options may exist if you are open to them`
    )
  }

  return {
    reasons: reasons.slice(0, 4),
    tradeoffs: tradeoffs.slice(0, 3),
  }
}

const enforceDiversity = (
  ranked: ScoredPhone[],
  brandPreference: UserPreferences['brand_preference'],
  options: ScorePhonesOptions
): ScoredPhone[] => {
  if (
    brandPreference !== 'any' ||
    options.constraint_mode === 'forced_brand_low_budget'
  ) {
    return ranked
  }

  const topThree: ScoredPhone[] = []
  const rest: ScoredPhone[] = []
  const seenBrands = new Set<string>()

  for (const phone of ranked) {
    const brand = phone.brand_name.toLowerCase()

    if (topThree.length < 3 && !seenBrands.has(brand)) {
      topThree.push(phone)
      seenBrands.add(brand)
    } else {
      rest.push(phone)
    }
  }

  while (topThree.length < 3 && rest.length > 0) {
    topThree.push(rest.shift()!)
  }

  return [...topThree, ...rest]
}

const fetchAllPrices = async (
  phoneIds: number[]
): Promise<Map<number, PriceRow[]>> => {
  if (phoneIds.length === 0) return new Map()

  const result = await pool.query<AggregatedPriceRow>(
    `SELECT DISTINCT ON (phone_id, store)
       phone_id, store, price_ngn, url, in_stock, scraped_at
     FROM prices
     WHERE phone_id = ANY($1::int[])
       AND price_ngn > 0
       AND is_valid = true
       AND store IN ('jumia', 'slot')
     ORDER BY phone_id, store, scraped_at DESC`,
    [phoneIds]
  )

  const map = new Map<number, PriceRow[]>()

  for (const row of result.rows) {
    const existing = map.get(row.phone_id) ?? []
    existing.push({
      phone_id: row.phone_id,
      store: row.store,
      price_ngn: row.price_ngn,
      url: row.url,
      in_stock: row.in_stock,
      scraped_at: row.scraped_at,
    })
    map.set(row.phone_id, existing)
  }

  return map
}

export const scorePhones = async (
  phones: PhoneRow[],
  preferences: UserPreferences,
  options: ScorePhonesOptions = {}
): Promise<ScoredPhone[]> => {
  const { brand_preference, ranking_mode } = preferences
  const constraintMode = options.constraint_mode ?? 'normal'
  const budgetProfile = resolveBudgetProfile(preferences)
  const priceMap = await fetchAllPrices(phones.map((phone) => phone.id))

  const lowestPriceMap = new Map<number, number | null>()

  phones.forEach((phone) => {
    const prices = priceMap.get(phone.id) ?? []
    const validPrices = prices.filter((price) => price.price_ngn > 0)

    lowestPriceMap.set(
      phone.id,
      validPrices.length > 0
        ? Math.min(...validPrices.map((price) => price.price_ngn))
        : null
    )
  })

  const scored: Array<{
    phone: PhoneRow
    finalScore: number
    budgetTier: InternalBudgetTier
    baseScore: number
    lowestPrice: number | null
  }> = []

  for (const phone of phones) {
    if (!passesDealbreakerFilter(phone)) continue

    if (
      !passesUsageThresholds(phone, preferences.usage_type, {
        constraint_mode: constraintMode,
      })
    ) {
      continue
    }

    const baseScore = calculateBaseScore(phone, preferences)
    const lowestPrice = lowestPriceMap.get(phone.id) ?? null

    const budgetTier =
      lowestPrice != null
        ? getBudgetTier(lowestPrice, budgetProfile, preferences, {
            constraint_mode: constraintMode,
          })
        : 'sweet_spot'

    const qualityComponent = baseScore * 7.15
    const intentComponent = getIntentFitScore(phone, preferences) * 1.7
    const budgetComponent =
      getBudgetFitScore(lowestPrice, budgetProfile, preferences, {
        constraint_mode: constraintMode,
      }) * 1.95

    const premiumWeight =
      ranking_mode === 'premium'
        ? 2.05
        : ranking_mode === 'best'
          ? 1.45
          : ranking_mode === 'balanced'
            ? 1.0
            : 0.30

    const premiumComponent =
      getPremiumExperienceScore(phone, preferences, lowestPrice, budgetProfile) *
      premiumWeight

    const balanceComponent = getGenericBalanceScore(phone, preferences) * 0.55
    const marketPenalty = getMarketPenaltyScore(phone) * 1.45
    const agePenalty = getAgePenaltyScore(phone.released_year) * 1.10
    const underutilizationPenalty = getHighAnchorUnderutilizationPenalty(
      lowestPrice,
      budgetProfile,
      preferences
    )

    const finalScore =
      qualityComponent +
      intentComponent +
      budgetComponent +
      premiumComponent +
      balanceComponent -
      marketPenalty -
      agePenalty -
      underutilizationPenalty

    scored.push({
      phone,
      finalScore,
      budgetTier,
      baseScore,
      lowestPrice,
    })
  }

  scored.sort((a, b) => b.finalScore - a.finalScore)

  const maxScore = scored[0]?.finalScore ?? 1
  const minScore = scored[scored.length - 1]?.finalScore ?? 0
  const scoreRange = maxScore - minScore

  const toMatchPct = (raw: number, index: number): number => {
    if (scored.length === 0) return 0

    if (scoreRange <= 0.01) {
      if (index === 0) return 92
      return Math.max(84, 90 - index * 2)
    }

    const normalized = (raw - minScore) / scoreRange
    const base = Math.round(42 + normalized * 54)

    if (index === 0) {
      const secondScore = scored[1]?.finalScore
      const leadRatio =
        secondScore != null
          ? (raw - secondScore) / Math.max(1, raw)
          : 0.05

      const winnerBonus =
        leadRatio >= 0.035
          ? 4
          : leadRatio >= 0.018
            ? 2
            : 0

      return Math.max(72, Math.min(100, base + winnerBonus))
    }

    return Math.max(20, Math.min(98, base))
  }

  const result: ScoredPhone[] = scored.map(
    ({ phone, finalScore, budgetTier, baseScore, lowestPrice }, index) => {
      const prices = priceMap.get(phone.id) ?? []

      const { reasons, tradeoffs } = generateExplanation(
        phone,
        preferences,
        lowestPrice,
        budgetTier,
        baseScore,
        { constraint_mode: constraintMode }
      )

      return {
        phone_id: phone.id,
        name: phone.name,
        slug: phone.slug,
        brand_name: phone.brand_name,
        image_url: phone.image_url,
        os_type: phone.os_type,
        lowest_price_ngn: lowestPrice,
        prices: prices.map((price) => ({
          store: price.store,
          price_ngn: price.price_ngn,
          url: price.url ?? null,
          in_stock: price.in_stock,
          scraped_at: price.scraped_at,
        })),
        tags: phone.tags ?? [],
        gray_market_risk: phone.gray_market_risk,
        gray_market_note: phone.gray_market_note,
        local_support_note: phone.local_support_note,
        score_battery: phone.score_battery,
        score_camera: phone.score_camera,
        score_performance: phone.score_performance,
        score_build: phone.score_build,
        score_value: phone.score_value,
        final_score: Math.round(finalScore * 100) / 100,
        match_percentage: toMatchPct(finalScore, index),
        reasons,
        tradeoffs,
      }
    }
  )

  return enforceDiversity(result, brand_preference, {
    constraint_mode: constraintMode,
  })
}
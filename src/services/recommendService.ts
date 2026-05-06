import { phoneQueries } from '../db/queries/phoneQueries'
import { brandQueries } from '../db/queries/brandQueries'
import { scorePhones } from './scoringService'
import { applyRealityGuard } from './realityGuardService'
import {
  UserPreferences,
  RecommendationResult,
  ScoredPhone,
  BudgetGapContext,
  RecommendationConfidence,
  RecommendationConstraintMode,
  RecommendationMeta,
  PhoneWithBrand,
} from '../types'

const BUDGET_TOLERANCE = 1.05
const OPEN_ENDED_THRESHOLD = 9_500_000

const applyBudgetTolerance = (budget: number): number => {
  if (budget >= OPEN_ENDED_THRESHOLD) return budget
  return Math.round(budget * BUDGET_TOLERANCE)
}

const arePrioritiesValid = (
  priorities: UserPreferences['priorities']
): boolean => Object.values(priorities).every((value) => value >= 1 && value <= 12)

const clamp = (value: number, min = 0, max = 1): number =>
  Math.min(max, Math.max(min, value))

const isWithinBudgetShape = (
  phone: ScoredPhone | undefined,
  preferences: UserPreferences
): boolean => {
  if (!phone || phone.lowest_price_ngn == null) return false

  const price = phone.lowest_price_ngn
  const hasMin = typeof preferences.budget_min === 'number'
  const hasRealMax =
    typeof preferences.budget_max === 'number' &&
    preferences.budget_max < OPEN_ENDED_THRESHOLD

  if (preferences.is_approximate && typeof preferences.target_budget === 'number') {
    const target = preferences.target_budget
    return Math.abs(price - target) <= target * 0.22
  }

  if (hasMin && hasRealMax) {
    return price >= preferences.budget_min! && price <= preferences.budget_max
  }

  if (hasMin) {
    return price >= preferences.budget_min!
  }

  if (hasRealMax) {
    return price <= preferences.budget_max
  }

  return true
}

const getBudgetFitForConfidence = (
  phone: ScoredPhone | undefined,
  preferences: UserPreferences
): number => {
  if (!phone || phone.lowest_price_ngn == null) return 0

  const price = phone.lowest_price_ngn

  if (preferences.is_approximate && typeof preferences.target_budget === 'number') {
    const target = preferences.target_budget
    const distanceRatio = Math.abs(price - target) / Math.max(1, target)
    const overshootRatio =
      price > target ? (price - target) / Math.max(1, target) : 0

    return clamp(1 - distanceRatio / 0.20 - overshootRatio * 0.40)
  }

  const hasMin = typeof preferences.budget_min === 'number'
  const hasRealMax =
    typeof preferences.budget_max === 'number' &&
    preferences.budget_max < OPEN_ENDED_THRESHOLD

  if (hasMin && hasRealMax) {
    const min = preferences.budget_min!
    const max = preferences.budget_max

    if (price < min) {
      return clamp(0.6 - ((min - price) / Math.max(1, min)) * 1.5)
    }

    if (price > max) {
      return clamp(0.55 - ((price - max) / Math.max(1, max)) * 1.8)
    }

    const mid = (min + max) / 2
    const distance = Math.abs(price - mid) / Math.max(1, (max - min) / 2)
    return clamp(1 - distance)
  }

  if (hasRealMax) {
    const max = preferences.budget_max

    if (price > max) {
      return clamp(0.55 - ((price - max) / Math.max(1, max)) * 2.0)
    }

    const headroom = 1 - price / Math.max(1, max)

    if (preferences.ranking_mode === 'value') {
      return clamp(0.65 + headroom * 0.25)
    }

    if (preferences.ranking_mode === 'premium') {
      return clamp(
        0.82 - Math.max(0, headroom - 0.12) * 0.65,
        0.42,
        0.90
      )
    }

    return clamp(
      0.8 - Math.max(0, headroom - 0.18) * 0.6,
      0.45,
      0.85
    )
  }

  if (hasMin) {
    const min = preferences.budget_min!

    if (price < min) {
      return clamp(0.55 - ((min - price) / Math.max(1, min)) * 2.0)
    }

    const ratio = price / Math.max(1, min)
    if (ratio <= 1.15) return 0.95
    if (ratio <= 1.30) return 0.82
    return 0.65
  }

  return 0.72
}

const getBudgetGapContext = async (
  os_type: UserPreferences['os_type'],
  brand_preference: UserPreferences['brand_preference']
): Promise<BudgetGapContext | null> => {
  const [cheapestPhone] = await phoneQueries.findClosestForRecommendation(
    os_type,
    0,
    brand_preference,
    1
  )
  if (!cheapestPhone) return null

  const cheapestPrice = await phoneQueries.getLowestValidPrice(cheapestPhone.id)
  if (cheapestPrice == null) return null

  return {
    brand_name: cheapestPhone.brand_name,
    cheapest_phone_name: cheapestPhone.name,
    cheapest_price_ngn: cheapestPrice,
  }
}

const getAvailableBrandNames = async (): Promise<string[]> => {
  const brands = await brandQueries.findAll()
  return brands.map((brand) => brand.name)
}

const getCompetitionMetrics = (
  recommendations: ScoredPhone[]
): {
  scoreLeadRatio: number
  finalScoreRatioToSecond: number
  matchGap: number
  hasTightCompetition: boolean
} => {
  const topPhone = recommendations[0]
  const secondPhone = recommendations[1]

  if (!topPhone || !secondPhone) {
    return {
      scoreLeadRatio: 0.08,
      finalScoreRatioToSecond: 0,
      matchGap: 100,
      hasTightCompetition: false,
    }
  }

  const gapToSecond = topPhone.final_score - secondPhone.final_score
  const scoreLeadRatio = gapToSecond / Math.max(1, topPhone.final_score)
  const finalScoreRatioToSecond =
    secondPhone.final_score / Math.max(1, topPhone.final_score)
  const matchGap = topPhone.match_percentage - secondPhone.match_percentage

  return {
    scoreLeadRatio,
    finalScoreRatioToSecond,
    matchGap,
    hasTightCompetition:
      finalScoreRatioToSecond >= 0.985 || matchGap <= 4,
  }
}

const getApproximateBudgetDeltas = (
  phone: ScoredPhone | undefined,
  preferences: UserPreferences
): { overshootRatio: number; undershootRatio: number } => {
  if (
    !phone ||
    phone.lowest_price_ngn == null ||
    !preferences.is_approximate ||
    typeof preferences.target_budget !== 'number'
  ) {
    return { overshootRatio: 0, undershootRatio: 0 }
  }

  const target = preferences.target_budget
  const price = phone.lowest_price_ngn

  return {
    overshootRatio: price > target ? (price - target) / Math.max(1, target) : 0,
    undershootRatio: price < target ? (target - price) / Math.max(1, target) : 0,
  }
}

const getNormalConfidence = (
  recommendations: ScoredPhone[],
  preferences: UserPreferences,
  recommendationType: 'best_fit' | 'soft_fit'
): RecommendationConfidence => {
  const topPhone = recommendations[0]
  if (!topPhone) return 'low'

  const price = topPhone.lowest_price_ngn
  const budgetFit = getBudgetFitForConfidence(topPhone, preferences)
  const withinBudgetShape = isWithinBudgetShape(topPhone, preferences)

  const {
    scoreLeadRatio,
    finalScoreRatioToSecond,
    matchGap,
    hasTightCompetition,
  } = getCompetitionMetrics(recommendations)

  const { overshootRatio, undershootRatio } = getApproximateBudgetDeltas(
    topPhone,
    preferences
  )

  const smallAnchorOvershoot =
    overshootRatio > 0 && overshootRatio <= 0.12

  const reasonableAnchorUndershoot =
    undershootRatio > 0 && undershootRatio <= 0.18

  if (
    typeof preferences.budget_min === 'number' &&
    !preferences.is_approximate &&
    price != null &&
    price < preferences.budget_min
  ) {
    return 'low'
  }

  if (
    !preferences.is_approximate &&
    typeof preferences.budget_max === 'number' &&
    preferences.budget_max < OPEN_ENDED_THRESHOLD &&
    price != null &&
    price > preferences.budget_max * 1.08
  ) {
    return 'low'
  }

  if (recommendationType === 'soft_fit') {
    if (
      budgetFit >= 0.62 &&
      topPhone.match_percentage >= 70 &&
      withinBudgetShape
    ) {
      return 'medium'
    }

    return 'low'
  }

  if (preferences.is_approximate && typeof preferences.target_budget === 'number') {
    if (
      budgetFit >= 0.84 &&
      scoreLeadRatio >= 0.03 &&
      topPhone.match_percentage >= 88
    ) {
      return 'high'
    }

    if (
      withinBudgetShape &&
      topPhone.match_percentage >= 78 &&
      (
        budgetFit >= 0.58 ||
        smallAnchorOvershoot ||
        reasonableAnchorUndershoot ||
        hasTightCompetition
      )
    ) {
      return 'medium'
    }

    return 'low'
  }

  if (preferences.ranking_mode === 'value') {
    if (
      budgetFit >= 0.75 &&
      scoreLeadRatio >= 0.022 &&
      topPhone.match_percentage >= 84
    ) {
      return 'high'
    }

    if (budgetFit >= 0.58 && topPhone.match_percentage >= 76) {
      return 'medium'
    }

    return 'low'
  }

  if (preferences.ranking_mode === 'premium') {
    if (
      budgetFit >= 0.78 &&
      scoreLeadRatio >= 0.025 &&
      topPhone.match_percentage >= 86 &&
      withinBudgetShape
    ) {
      return 'high'
    }

    if (
      budgetFit >= 0.62 &&
      topPhone.match_percentage >= 80 &&
      withinBudgetShape
    ) {
      return 'medium'
    }

    return 'low'
  }

  if (
    budgetFit >= 0.80 &&
    scoreLeadRatio >= 0.03 &&
    topPhone.match_percentage >= 86 &&
    withinBudgetShape
  ) {
    return 'high'
  }

  if (
    budgetFit >= 0.62 &&
    topPhone.match_percentage >= 78 &&
    withinBudgetShape
  ) {
    return 'medium'
  }

  if (
    hasTightCompetition &&
    budgetFit >= 0.68 &&
    withinBudgetShape &&
    topPhone.match_percentage >= 80 &&
    (finalScoreRatioToSecond >= 0.985 || matchGap <= 4)
  ) {
    return 'medium'
  }

  return 'low'
}

const getConstraintConfidence = (
  topPhone: ScoredPhone | undefined,
  budgetMax: number
): RecommendationConfidence => {
  if (!topPhone || topPhone.lowest_price_ngn == null) return 'low'

  const ratio = topPhone.lowest_price_ngn / Math.max(1, budgetMax)

  if (ratio <= 1.08 && topPhone.match_percentage >= 72) return 'medium'
  return 'low'
}

const buildMeta = (
  recommendations: ScoredPhone[],
  preferences: UserPreferences,
  constraintMode: RecommendationConstraintMode,
  recommendationType: 'best_fit' | 'soft_fit' = 'best_fit'
): RecommendationMeta => {
  const topPhone = recommendations[0]

  if (constraintMode === 'forced_brand_low_budget') {
    return {
      constraint_mode: 'forced_brand_low_budget',
      recommendation_type: 'best_available',
      confidence: getConstraintConfidence(topPhone, preferences.budget_max),
    }
  }

  return {
    constraint_mode: 'normal',
    recommendation_type: recommendationType,
    confidence: getNormalConfidence(
      recommendations,
      preferences,
      recommendationType
    ),
  }
}

const guardCandidates = async (
  phones: PhoneWithBrand[]
): Promise<PhoneWithBrand[]> => {
  return applyRealityGuard(
    phones,
    async (phoneId) => phoneQueries.getLowestValidPrice(phoneId)
  )
}

const fetchLowestPriceMap = async (
  phoneIds: number[]
): Promise<Map<number, number>> => {
  return phoneQueries.getLowestValidPriceMap(phoneIds)
}

const filterPhonesByExplicitBudgetRange = async (
  phones: PhoneWithBrand[],
  preferences: UserPreferences
): Promise<PhoneWithBrand[]> => {
  if (phones.length === 0) return phones
  if (preferences.is_approximate) return phones

  const { budget_min, budget_max } = preferences
  const hasMin = typeof budget_min === 'number'
  const hasRealMax =
    typeof budget_max === 'number' &&
    budget_max < OPEN_ENDED_THRESHOLD

  if (!hasMin && !hasRealMax) return phones

  const lowestPriceMap = await fetchLowestPriceMap(phones.map((phone) => phone.id))

  return phones.filter((phone) => {
    const lowest = lowestPriceMap.get(phone.id)
    if (lowest == null) return false
    if (hasMin && lowest < budget_min!) return false
    if (hasRealMax && lowest > budget_max) return false
    return true
  })
}

const filterPhonesByMinimumRam = (
  phones: PhoneWithBrand[],
  preferences: UserPreferences
): PhoneWithBrand[] => {
  if (preferences.min_ram_gb == null) return phones

  return phones.filter((phone) => (phone.ram_gb ?? 0) >= preferences.min_ram_gb!)
}

export const rankRecommendations = scorePhones

export const getClosestMatches = async (
  preferences: UserPreferences,
  budgetFloor: number
): Promise<ScoredPhone[]> => {
  if (preferences.brand_preference === 'any') return []
  if (typeof preferences.budget_min === 'number' && !preferences.is_approximate) {
    return []
  }

  const closestPhones = await phoneQueries.findClosestForRecommendation(
    preferences.os_type,
    budgetFloor,
    preferences.brand_preference,
    5
  )

  const guardedClosestPhones = filterPhonesByMinimumRam(
    await guardCandidates(closestPhones),
    preferences
  )
  if (guardedClosestPhones.length === 0) return []

  return rankRecommendations(guardedClosestPhones, preferences, {
    constraint_mode: 'forced_brand_low_budget',
  })
}

const getSoftFallbackRecommendations = async (
  preferences: UserPreferences,
  adjustedBudget: number
): Promise<ScoredPhone[]> => {
  const fallbackBudget = Math.round(adjustedBudget * 1.18)

  const broaderPool = await phoneQueries.findForRecommendation(
    preferences.os_type,
    fallbackBudget,
    preferences.brand_preference !== 'any'
      ? preferences.brand_preference
      : undefined,
    undefined
  )

  const guarded = filterPhonesByMinimumRam(
    await guardCandidates(broaderPool),
    preferences
  )
  if (guarded.length === 0) return []

  const scored = await rankRecommendations(guarded, preferences, {
    constraint_mode: 'normal',
  })

  return scored.slice(0, 6)
}

export const getRecommendations = async (
  preferences: UserPreferences
): Promise<RecommendationResult> => {
  const {
    os_type,
    brand_preference,
    budget_max,
    budget_min,
    priorities,
  } = preferences

  if (!arePrioritiesValid(priorities)) {
    const error = new Error(
      'Priority values must be between 1 and 12'
    ) as Error & { statusCode: number }

    error.statusCode = 400
    throw error
  }

  const adjustedBudget = applyBudgetTolerance(budget_max)
  const hasSpecificBrand = brand_preference !== 'any'

  if (hasSpecificBrand) {
    const requestedBrand = await brandQueries.findBySlug(brand_preference)

    if (!requestedBrand) {
      const fallbackPool = await phoneQueries.findForRecommendation(
        os_type,
        adjustedBudget,
        undefined,
        budget_min
      )
      const guardedFallbackPool = filterPhonesByMinimumRam(
        await guardCandidates(fallbackPool),
        preferences
      )
      const fallbackRecommendations = await rankRecommendations(
        guardedFallbackPool,
        {
          ...preferences,
          brand_preference: 'any',
        },
        { constraint_mode: 'normal' }
      )

      return {
        recommendations: fallbackRecommendations.slice(0, 5),
        preferences,
        brand_catalog_gap: {
          requested_brand:
            preferences.requested_brand_name ?? brand_preference,
          available_brands: await getAvailableBrandNames(),
        },
        recommendation_meta: {
          constraint_mode: 'normal',
          recommendation_type: 'soft_fit',
          confidence: 'low',
        },
      }
    }
  }

  const isFloorSearch =
    typeof budget_min === 'number' && !preferences.is_approximate
  const canUseConstrainedFallback = hasSpecificBrand && !isFloorSearch

  const rawEligiblePhones = await phoneQueries.findForRecommendation(
    os_type,
    adjustedBudget,
    hasSpecificBrand ? brand_preference : undefined,
    budget_min
  )

  const guardedEligiblePhones = filterPhonesByMinimumRam(
    await guardCandidates(rawEligiblePhones),
    preferences
  )
  const strictlyEligiblePhones = await filterPhonesByExplicitBudgetRange(
    guardedEligiblePhones,
    preferences
  )

  const scoringPool =
    strictlyEligiblePhones.length > 0
      ? strictlyEligiblePhones
      : guardedEligiblePhones

  const normalRecommendations = await rankRecommendations(scoringPool, preferences, {
    constraint_mode: 'normal',
  })

  if (normalRecommendations.length > 0) {
    return {
      recommendations: normalRecommendations,
      preferences,
      recommendation_meta: buildMeta(
        normalRecommendations,
        preferences,
        'normal',
        'best_fit'
      ),
    }
  }

  const softFallbackRecommendations = await getSoftFallbackRecommendations(
    preferences,
    adjustedBudget
  )

  if (softFallbackRecommendations.length > 0) {
    return {
      recommendations: softFallbackRecommendations,
      preferences,
      recommendation_meta: buildMeta(
        softFallbackRecommendations,
        preferences,
        'normal',
        'soft_fit'
      ),
    }
  }

  if (canUseConstrainedFallback) {
    const constrainedRecommendations = await getClosestMatches(
      preferences,
      adjustedBudget
    )

    if (constrainedRecommendations.length > 0) {
      return {
        recommendations: constrainedRecommendations,
        preferences,
        recommendation_meta: buildMeta(
          constrainedRecommendations,
          preferences,
          'forced_brand_low_budget'
        ),
      }
    }

    const budgetGap = await getBudgetGapContext(os_type, brand_preference)
    if (budgetGap !== null) {
      return {
        recommendations: [],
        preferences,
        budget_gap: budgetGap,
        recommendation_meta: {
          constraint_mode: 'normal',
          recommendation_type: 'best_fit',
          confidence: 'low',
        },
      }
    }
  }

  return {
    recommendations: [],
    preferences,
    recommendation_meta: {
      constraint_mode: 'normal',
      recommendation_type: 'best_fit',
      confidence: 'low',
    },
  }
}

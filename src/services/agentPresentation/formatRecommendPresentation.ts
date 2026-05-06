import { RecommendationResult, ScoredPhone } from '../../types'
import {
  AgentPresentation,
  AgentPresentationAction,
  AgentPresentationPhoneItem,
  AgentPresentationBudget,
  AgentPresentationVerdict,
} from '../../types/agentPresentation'
import { formatCompactNaira, formatFullNaira } from '../../utils/formatPrice'

type IntentFocus = 'generic' | 'camera' | 'battery' | 'performance' | 'build'

type AlternativeRole =
  | 'Better Value'
  | 'Cheaper Option'
  | 'Comparable Option'
  | 'Upgrade Option'
  | 'Alternative'

type BudgetMode = 'open' | 'ceiling' | 'floor' | 'range' | 'anchor'

interface BudgetProfile {
  mode: BudgetMode
  min?: number
  max?: number
  anchor?: number
}

const OPEN_ENDED_THRESHOLD = 9_500_000

const normalizeReason = (reason: string): string => reason.toLowerCase()

const toSentenceFragment = (text: string): string => {
  if (!text) return text
  return text.charAt(0).toLowerCase() + text.slice(1)
}

const dedupeSemanticTexts = (items: string[]): string[] => {
  const seen = new Set<string>()
  const output: string[] = []

  for (const item of items) {
    const key = item
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, '')
      .replace(/\s+/g, ' ')
      .trim()

    if (!key || seen.has(key)) continue

    seen.add(key)
    output.push(item)
  }

  return output
}

const toSemanticKey = (text: string): string =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim()

type ReasonCategory =
  | 'camera'
  | 'battery'
  | 'performance'
  | 'build'
  | 'premium'
  | 'value'
  | 'support'
  | 'budget'
  | 'generic'
  | 'other'

const classifyReasonCategory = (reason: string): ReasonCategory => {
  const text = normalizeReason(reason)

  if (isBudgetReason(text)) return 'budget'

  if (
    text.includes('support') ||
    text.includes('warranty') ||
    text.includes('risk') ||
    text.includes('availability') ||
    text.includes('after-sales')
  ) {
    return 'support'
  }

  if (
    text.includes('value') ||
    text.includes('affordable') ||
    text.includes('headroom') ||
    text.includes('save')
  ) {
    return 'value'
  }

  if (
    text.includes('camera') ||
    text.includes('photo') ||
    text.includes('selfie') ||
    text.includes('content') ||
    text.includes('reels')
  ) {
    return 'camera'
  }

  if (
    text.includes('battery') ||
    text.includes('charging') ||
    text.includes('endurance')
  ) {
    return 'battery'
  }

  if (
    text.includes('performance') ||
    text.includes('gaming') ||
    text.includes('multitasking') ||
    text.includes('lag')
  ) {
    return 'performance'
  }

  if (
    text.includes('polish') ||
    text.includes('flagship') ||
    text.includes('premium device')
  ) {
    return 'premium'
  }

  if (
    text.includes('build') ||
    text.includes('durability') ||
    text.includes('in-hand')
  ) {
    return 'build'
  }

  if (
    text.includes('well-rounded') ||
    text.includes('overall') ||
    text.includes('balance') ||
    text.includes('cross-category')
  ) {
    return 'generic'
  }

  return 'other'
}

const getReasonPriority = (reason: string, focus: IntentFocus): number => {
  const category = classifyReasonCategory(reason)

  if (focus === 'camera') {
    if (category === 'camera') return 6
    if (category === 'premium') return 3
    if (category === 'support' || category === 'value') return 2
    if (category === 'generic') return 1
    return 0
  }

  if (focus === 'battery') {
    if (category === 'battery') return 6
    if (category === 'support' || category === 'value') return 2
    if (category === 'generic') return 1
    return 0
  }

  if (focus === 'performance') {
    if (category === 'performance') return 6
    if (category === 'premium') return 3
    if (category === 'support' || category === 'value') return 2
    if (category === 'generic') return 1
    return 0
  }

  if (focus === 'build') {
    if (category === 'build') return 6
    if (category === 'premium') return 5
    if (category === 'support' || category === 'value') return 2
    if (category === 'generic') return 1
    return 0
  }

  if (category === 'generic') return 6
  if (
    category === 'performance' ||
    category === 'build' ||
    category === 'camera' ||
    category === 'battery'
  ) {
    return 4
  }

  if (category === 'premium' || category === 'support') return 3
  if (category === 'value') return 2
  if (category === 'budget') return 0
  return 1
}

const sortReasonsByIntent = (
  reasons: string[],
  focus: IntentFocus
): string[] =>
  [...reasons].sort(
    (a, b) => getReasonPriority(b, focus) - getReasonPriority(a, focus)
  )

const buildFallbackFocusReason = (
  phone: ScoredPhone,
  focus: IntentFocus
): string | undefined => {
  if (focus === 'performance') {
    if (phone.score_performance >= 9) {
      return `Top-tier performance (${phone.score_performance}/10) for demanding games and heavier multitasking`
    }

    if (phone.score_performance >= 8) {
      return `Strong performance (${phone.score_performance}/10) for heavier apps and multitasking`
    }
  }

  if (focus === 'camera') {
    if (phone.score_camera >= 9) {
      return `Exceptional camera (${phone.score_camera}/10) for photography and social content`
    }

    if (phone.score_camera >= 8) {
      return `Strong camera (${phone.score_camera}/10) for everyday photos and content`
    }
  }

  if (focus === 'battery') {
    if (phone.score_battery >= 8) {
      return `Strong battery life (${phone.score_battery}/10) for heavier day-to-day use`
    }
  }

  if (focus === 'build') {
    if (phone.score_build >= 9) {
      return `Premium build quality (${phone.score_build}/10) gives it a more flagship feel`
    }

    if (phone.score_build >= 8) {
      return `Strong build quality (${phone.score_build}/10) helps it feel more durable and refined`
    }
  }

  if (focus === 'generic') {
    const scores = [
      phone.score_battery,
      phone.score_camera,
      phone.score_performance,
      phone.score_build,
    ]

    const min = Math.min(...scores)
    const max = Math.max(...scores)

    if (min >= 7 && max - min <= 2) {
      return 'Feels genuinely well-rounded instead of winning on one spec and losing elsewhere'
    }
  }

  return undefined
}

const resolveBudgetProfile = (result: RecommendationResult): BudgetProfile => {
  if (
    result.preferences.is_approximate &&
    typeof result.preferences.target_budget === 'number'
  ) {
    return { mode: 'anchor', anchor: result.preferences.target_budget }
  }

  const minBudget = result.preferences.budget_min
  const maxBudget = result.preferences.budget_max

  const hasMin = typeof minBudget === 'number'
  const hasMax =
    typeof maxBudget === 'number' &&
    maxBudget < OPEN_ENDED_THRESHOLD

  if (hasMin && hasMax) {
    return {
      mode: 'range',
      min: minBudget,
      max: maxBudget,
      anchor: Math.round((minBudget + maxBudget) / 2),
    }
  }

  if (hasMin) {
    return {
      mode: 'floor',
      min: minBudget,
      anchor: minBudget,
    }
  }

  if (hasMax) {
    return {
      mode: 'ceiling',
      max: maxBudget,
      anchor: maxBudget,
    }
  }

  return {
    mode: 'open',
    anchor: result.preferences.budget_max,
  }
}

const getIntentFocus = (result: RecommendationResult): IntentFocus => {
  if (result.preferences.is_generic) return 'generic'

  const usage = result.preferences.usage_type?.toLowerCase?.() ?? ''

  if (usage.includes('photo') || usage.includes('camera')) return 'camera'
  if (usage.includes('battery')) return 'battery'
  if (usage.includes('gaming') || usage.includes('performance')) return 'performance'
  if (usage.includes('build') || usage.includes('flex')) return 'build'
  if (usage.includes('social')) return 'camera'
  if (usage.includes('work')) return 'performance'

  return 'generic'
}

const isReasonRelevantToIntent = (reason: string, focus: IntentFocus): boolean => {
  const text = normalizeReason(reason)

  const mentionsCamera =
    text.includes('camera') ||
    text.includes('photo') ||
    text.includes('selfie') ||
    text.includes('content')

  const mentionsBattery =
    text.includes('battery') ||
    text.includes('charging')

  const mentionsPerformance =
    text.includes('performance') ||
    text.includes('gaming') ||
    text.includes('multitasking')

  const mentionsBuild =
    text.includes('build') ||
    text.includes('durability') ||
    text.includes('premium') ||
    text.includes('polish')

  const mentionsValue =
    text.includes('value') ||
    text.includes('priced') ||
    text.includes('budget') ||
    text.includes('save') ||
    text.includes('affordable') ||
    text.includes('headroom') ||
    text.includes('target')

  const mentionsSupport =
    text.includes('service centre') ||
    text.includes('warranty') ||
    text.includes('support') ||
    text.includes('risk') ||
    text.includes('available') ||
    text.includes('availability')

  if (focus === 'generic') {
    return (
      mentionsBuild ||
      mentionsPerformance ||
      mentionsValue ||
      mentionsSupport ||
      text.includes('well-rounded') ||
      text.includes('overall') ||
      text.includes('balance')
    )
  }

  if (focus === 'camera') return mentionsCamera || mentionsValue || mentionsSupport
  if (focus === 'battery') return mentionsBattery || mentionsValue || mentionsSupport
  if (focus === 'performance') return mentionsPerformance || mentionsValue || mentionsSupport
  if (focus === 'build') return mentionsBuild || mentionsValue || mentionsSupport

  return true
}

const BUDGET_KEYWORDS = [
  'budget',
  'price',
  'target',
  'naira',
  '₦',
  'headroom',
  'below your',
  'above your',
  'range',
  'ceiling',
  'floor',
  'save',
  'affordable',
  'costs',
  'priced at',
  'spend',
  'sits very close',
  'comes in',
  'lands almost exactly',
  'runs about',
]

const isBudgetReason = (text: string): boolean =>
  BUDGET_KEYWORDS.some((keyword) => text.toLowerCase().includes(keyword))

const getFilteredReasons = (phone: ScoredPhone, result: RecommendationResult): string[] => {
  const focus = getIntentFocus(result)
  const filtered = phone.reasons.filter((reason) => isReasonRelevantToIntent(reason, focus))
  const deduped = dedupeSemanticTexts(filtered.length > 0 ? filtered : phone.reasons)
  const ordered = sortReasonsByIntent(deduped, focus)

  const fallback = buildFallbackFocusReason(phone, focus)
  const hasStrongFocusReason = ordered.some(
    (reason) => getReasonPriority(reason, focus) >= 5
  )

  if (fallback && !hasStrongFocusReason) {
    return dedupeSemanticTexts([fallback, ...ordered])
  }

  return ordered
}

const getTopReason = (phone: ScoredPhone, result: RecommendationResult): string | undefined => {
  const filteredReasons = getFilteredReasons(phone, result)
  const nonBudget = filteredReasons.find((reason) => !isBudgetReason(reason))

  if (nonBudget) return nonBudget
  if (filteredReasons.length > 0) return filteredReasons[0]
  if (phone.lowest_price_ngn != null) return `Available from ${formatFullNaira(phone.lowest_price_ngn)}`
  return undefined
}

const getAlternativeStrengthReason = (
  phone: ScoredPhone,
  result: RecommendationResult,
  topPhone?: ScoredPhone
): string | undefined => {
  const filteredReasons = getFilteredReasons(phone, result)
  const nonBudget = filteredReasons.filter((reason) => !isBudgetReason(reason))

  if (nonBudget.length === 0) return filteredReasons[0]
  if (!topPhone) return nonBudget[0]

  const topReason = getTopReason(topPhone, result)
  const topReasonKey = topReason ? toSemanticKey(topReason) : undefined
  const topCategory = topReason ? classifyReasonCategory(topReason) : undefined

  const contrastive = nonBudget.find((reason) => {
    const reasonKey = toSemanticKey(reason)

    if (topReasonKey && reasonKey === topReasonKey) {
      return false
    }

    if (
      topCategory &&
      classifyReasonCategory(reason) === topCategory &&
      nonBudget.length > 1
    ) {
      return false
    }

    return true
  })

  return contrastive ?? nonBudget[0]
}

const mapPhoneItem = (
  phone: ScoredPhone,
  result: RecommendationResult,
  role: 'primary' | 'alternative' = 'alternative'
): AgentPresentationPhoneItem => {
  const topPhone = result.recommendations[0]
  const altRole =
    role === 'primary'
      ? undefined
      : topPhone
        ? classifyAlternative(phone, topPhone, result)
        : 'Alternative'

  return {
    name: phone.name,
    slug: phone.slug,
    price_ngn: phone.lowest_price_ngn,
    image_url: phone.image_url,
    match_percentage: phone.match_percentage,
    reason:
      role === 'primary'
        ? getTopReason(phone, result)
        : buildAlternativeReason(phone, topPhone, result, altRole ?? 'Alternative') ??
          getTopReason(phone, result),
    tag: role === 'primary' ? getPrimaryTag(result) : altRole ?? 'Alternative',
  }
}

const getPrimaryTag = (result: RecommendationResult): string => {
  if (result.recommendation_meta.recommendation_type === 'best_available') {
    return 'Best Available'
  }

  if (result.recommendation_meta.recommendation_type === 'soft_fit') {
    return 'Closest Usable'
  }

  if (result.preferences.ranking_mode === 'value') return 'Best Value'
  if (result.preferences.ranking_mode === 'premium') return 'Best Premium'
  if (result.preferences.ranking_mode === 'best') return 'Best Overall'

  return 'Top Pick'
}

const getPriceRatio = (
  phone: ScoredPhone,
  topPhone: ScoredPhone
): number | null => {
  if (
    phone.lowest_price_ngn == null ||
    topPhone.lowest_price_ngn == null ||
    topPhone.lowest_price_ngn <= 0
  ) {
    return null
  }

  return phone.lowest_price_ngn / topPhone.lowest_price_ngn
}

const getVisibleScoreGap = (
  phone: ScoredPhone,
  topPhone: ScoredPhone
): number => Math.max(0, topPhone.match_percentage - phone.match_percentage)

const getFinalScoreRatio = (
  phone: ScoredPhone,
  topPhone: ScoredPhone
): number => {
  if (topPhone.final_score <= 0) return 0
  return phone.final_score / topPhone.final_score
}

const isWithinBudgetShape = (
  result: RecommendationResult,
  phone: ScoredPhone | undefined
): boolean => {
  if (!phone || phone.lowest_price_ngn == null) return false

  const price = phone.lowest_price_ngn
  const budgetProfile = resolveBudgetProfile(result)

  if (budgetProfile.mode === 'anchor' && budgetProfile.anchor != null) {
    return Math.abs(price - budgetProfile.anchor) <= budgetProfile.anchor * 0.22
  }

  if (
    budgetProfile.mode === 'range' &&
    budgetProfile.min != null &&
    budgetProfile.max != null
  ) {
    return price >= budgetProfile.min && price <= budgetProfile.max
  }

  if (budgetProfile.mode === 'floor' && budgetProfile.min != null) {
    return price >= budgetProfile.min
  }

  if (budgetProfile.mode === 'ceiling' && budgetProfile.max != null) {
    return price <= budgetProfile.max
  }

  return true
}

const hasTightCompetition = (result: RecommendationResult): boolean => {
  const topPhone = result.recommendations[0]
  const secondPhone = result.recommendations[1]

  if (!topPhone || !secondPhone) return false

  const finalScoreRatio =
    secondPhone.final_score / Math.max(1, topPhone.final_score)

  const matchGap = topPhone.match_percentage - secondPhone.match_percentage

  return finalScoreRatio >= 0.985 || matchGap <= 4
}

const classifyAlternative = (
  phone: ScoredPhone,
  topPhone: ScoredPhone,
  result: RecommendationResult
): AlternativeRole => {
  const price = phone.lowest_price_ngn
  const topPrice = topPhone.lowest_price_ngn
  const budgetProfile = resolveBudgetProfile(result)
  const rankingMode = result.preferences.ranking_mode

  if (price == null || topPrice == null) return 'Alternative'

  const priceRatio = getPriceRatio(phone, topPhone)
  if (priceRatio == null) return 'Alternative'

  const visibleScoreGap = getVisibleScoreGap(phone, topPhone)
  const finalScoreRatio = getFinalScoreRatio(phone, topPhone)
  const isCheaper = price < topPrice
  const isMoreExpensive = price > topPrice
  const priceDifference = Math.abs(price - topPrice)

  if (rankingMode === 'value') {
    if (isCheaper && visibleScoreGap <= 10 && finalScoreRatio >= 0.88) {
      return 'Better Value'
    }

    if (isMoreExpensive && finalScoreRatio >= 1.0 && visibleScoreGap <= 4) {
      return 'Upgrade Option'
    }

    if (isCheaper) return 'Cheaper Option'
    if (priceDifference <= topPrice * 0.12) return 'Comparable Option'
    return 'Alternative'
  }

  if (budgetProfile.mode === 'floor') {
    if (
      isMoreExpensive &&
      finalScoreRatio >= 0.99 &&
      phone.match_percentage >= topPhone.match_percentage
    ) {
      return 'Upgrade Option'
    }

    if (
      isCheaper &&
      budgetProfile.min != null &&
      price >= budgetProfile.min &&
      visibleScoreGap <= 8 &&
      finalScoreRatio >= 0.90
    ) {
      return 'Better Value'
    }

    if (priceDifference <= topPrice * 0.12) return 'Comparable Option'
    return 'Alternative'
  }

  if (
    budgetProfile.mode === 'range' &&
    budgetProfile.min != null &&
    budgetProfile.max != null
  ) {
    const bothInRange =
      price >= budgetProfile.min &&
      price <= budgetProfile.max &&
      topPrice >= budgetProfile.min &&
      topPrice <= budgetProfile.max

    if (bothInRange) {
      if (priceDifference <= topPrice * 0.14 && finalScoreRatio >= 0.94) {
        return 'Comparable Option'
      }

      if (isCheaper && visibleScoreGap <= 10 && finalScoreRatio >= 0.90) {
        return 'Better Value'
      }

      if (isMoreExpensive && finalScoreRatio >= 0.99 && visibleScoreGap <= 4) {
        return 'Upgrade Option'
      }
    }
  }

  if (isCheaper && priceRatio <= 0.86 && visibleScoreGap <= 12 && finalScoreRatio >= 0.88) {
    return 'Better Value'
  }

  if (
    priceDifference <= topPrice * 0.12 &&
    (visibleScoreGap <= 6 || finalScoreRatio >= 0.94)
  ) {
    return 'Comparable Option'
  }

  if (
    isMoreExpensive &&
    phone.match_percentage >= topPhone.match_percentage &&
    finalScoreRatio >= 0.99
  ) {
    return 'Upgrade Option'
  }

  if (isCheaper) return 'Cheaper Option'
  return 'Alternative'
}

const buildAlternativeReason = (
  phone: ScoredPhone,
  topPhone: ScoredPhone | undefined,
  result: RecommendationResult,
  role: AlternativeRole
): string | undefined => {
  const specific = getAlternativeStrengthReason(phone, result, topPhone)
  const fragment = specific ? toSentenceFragment(specific) : undefined

  switch (role) {
    case 'Better Value':
      return fragment
        ? `Costs less while staying close on overall quality: ${fragment}`
        : 'Costs less while staying close on overall quality.'

    case 'Cheaper Option':
      return fragment
        ? `Saves money, but gives up some fit: ${fragment}`
        : 'Saves money, but you are giving up some overall fit.'

    case 'Comparable Option':
      return fragment
        ? `Very close overall call at a similar price: ${fragment}`
        : 'Very close overall call with a similar price band.'

    case 'Upgrade Option':
      return fragment
        ? `Stronger option if you can stretch: ${fragment}`
        : 'Costs more, but gives you a stronger upper-end option.'

    default:
      return specific
  }
}

const buildTitle = (
  result: RecommendationResult,
  topPhone: ScoredPhone | undefined
): string => {
  if (result.brand_catalog_gap) {
    return `${result.brand_catalog_gap.requested_brand} is not in Decide's active catalog yet`
  }

  if (result.budget_gap) {
    return `Your budget is too low for ${result.budget_gap.brand_name} right now`
  }

  if (!topPhone) return 'No strong recommendation found'

  if (result.recommendation_meta.recommendation_type === 'best_available') {
    return `${topPhone.name} is the closest credible ${topPhone.brand_name} option right now`
  }

  if (result.recommendation_meta.recommendation_type === 'soft_fit') {
    return `${topPhone.name} is the closest usable fit right now`
  }

  if (result.preferences.ranking_mode === 'value') {
    return `${topPhone.name} gives you the strongest value here`
  }

  if (result.preferences.ranking_mode === 'premium') {
    return `${topPhone.name} is your strongest premium pick`
  }

  return `${topPhone.name} is your best overall fit`
}

const buildSummary = (
  result: RecommendationResult,
  topPhone: ScoredPhone | undefined
): string => {
  if (result.budget_gap) {
    const gap = result.budget_gap
    return `The cheapest ${gap.brand_name} option available is ${gap.cheapest_phone_name} at ${formatFullNaira(gap.cheapest_price_ngn)}, which is above your current budget.`
  }

  if (result.brand_catalog_gap) {
    const available = result.brand_catalog_gap.available_brands.slice(0, 6).join(', ')
    const fallback =
      topPhone != null
        ? ` The closest useful alternative we found is ${topPhone.name}.`
        : ''

    return `I could not find ${result.brand_catalog_gap.requested_brand} in the active Decide catalog. Available brands include ${available}.${fallback}`
  }

  if (!topPhone) {
    return 'We could not confidently match your preferences to a strong option right now.'
  }

  const price = topPhone.lowest_price_ngn
  const confidence = result.recommendation_meta.confidence
  const budgetProfile = resolveBudgetProfile(result)

  if (result.recommendation_meta.recommendation_type === 'best_available') {
    const over =
      price != null && budgetProfile.max != null && price > budgetProfile.max
        ? ` It sits about ${formatCompactNaira(price - budgetProfile.max)} above your stated budget.`
        : ''

    return `${topPhone.name} is the closest credible option for your forced brand and budget combination. This is a best-available recommendation, not a clean best-fit match, so expect some compromises.${over}`
  }

  if (result.recommendation_meta.recommendation_type === 'soft_fit') {
    return `${topPhone.name} is the closest usable option we found for this budget and brief. It is not a perfect match, but these are the most credible available choices right now.`
  }

  if (price == null) {
    return `${topPhone.name} stands out based on your preferences.`
  }

  if (budgetProfile.mode === 'anchor' && budgetProfile.anchor != null) {
    if (confidence === 'low' && hasTightCompetition(result)) {
      return `${topPhone.name} edges a very competitive field around your ${formatCompactNaira(budgetProfile.anchor)} target. It is the best pick we found, but the gap over nearby alternatives is small.`
    }

    return `${topPhone.name} stands out because it balances quality and closeness to your ${formatCompactNaira(budgetProfile.anchor)} target better than the rest.`
  }

  if (budgetProfile.mode === 'floor' && budgetProfile.min != null) {
    if (price >= budgetProfile.min) {
      return `${topPhone.name} meets your minimum spend target and gives you the strongest fit we found above ${formatCompactNaira(budgetProfile.min)}.`
    }

    return `${topPhone.name} stands out overall, but it lands below your requested minimum spend, so this is a softer fit than the query suggests.`
  }

  if (
    budgetProfile.mode === 'range' &&
    budgetProfile.min != null &&
    budgetProfile.max != null
  ) {
    if (confidence === 'low' && hasTightCompetition(result)) {
      return `${topPhone.name} edges a very competitive field inside your ${formatCompactNaira(budgetProfile.min)} to ${formatCompactNaira(budgetProfile.max)} range. It is the best pick we found, but the margin over nearby options is small.`
    }

    return `${topPhone.name} stands out as the strongest overall fit inside your ${formatCompactNaira(budgetProfile.min)} to ${formatCompactNaira(budgetProfile.max)} range.`
  }

  if (result.preferences.ranking_mode === 'value') {
    return `${topPhone.name} balances price and real-world capability well enough to be the strongest value-led recommendation here.`
  }

  if (confidence === 'high') {
    return `${topPhone.name} is a strong, well-aligned recommendation with a clear lead over the nearby options.`
  }

  if (confidence === 'medium') {
    return `${topPhone.name} looks solid, but there are still credible nearby alternatives depending on how you trade price against experience.`
  }

  if (
    result.recommendation_meta.recommendation_type === 'best_fit' &&
    isWithinBudgetShape(result, topPhone) &&
    hasTightCompetition(result)
  ) {
    return `${topPhone.name} edges a competitive field. It is the best pick we found, but the gap over nearby alternatives is small.`
  }

  if (
    result.recommendation_meta.recommendation_type === 'best_fit' &&
    isWithinBudgetShape(result, topPhone)
  ) {
    return `${topPhone.name} stands out as the strongest fit we found, even if this is not one of the more decisive recommendation cases.`
  }

  return `${topPhone.name} works, but this comes with real compromises against your brief or budget shape.`
}

const buildBreakdown = (
  result: RecommendationResult,
  topPhone: ScoredPhone | undefined
): string | undefined => {
  if (!topPhone) return undefined

  const budgetProfile = resolveBudgetProfile(result)
  const rankingMode = result.preferences.ranking_mode
  const usage = result.preferences.usage_type

  const modeText =
    rankingMode === 'value'
      ? 'value-led'
      : rankingMode === 'premium'
        ? 'premium-first'
        : rankingMode === 'best'
          ? 'best-overall'
          : 'balanced'

  if (budgetProfile.mode === 'anchor' && budgetProfile.anchor != null) {
    return `This was ranked using a ${modeText} recommendation lens around your target budget of ${formatCompactNaira(budgetProfile.anchor)}${usage ? ` for ${usage}` : ''}.`
  }

  if (budgetProfile.mode === 'floor' && budgetProfile.min != null) {
    return `This was ranked using a ${modeText} recommendation lens with a minimum spend floor of ${formatCompactNaira(budgetProfile.min)}${usage ? ` and a ${usage} use case` : ''}.`
  }

  if (
    budgetProfile.mode === 'range' &&
    budgetProfile.min != null &&
    budgetProfile.max != null
  ) {
    return `This was ranked using a ${modeText} recommendation lens inside your ${formatCompactNaira(budgetProfile.min)} to ${formatCompactNaira(budgetProfile.max)} budget range${usage ? ` for ${usage}` : ''}.`
  }

  if (budgetProfile.mode === 'ceiling' && budgetProfile.max != null) {
    return `This was ranked using a ${modeText} recommendation lens with a ceiling of ${formatCompactNaira(budgetProfile.max)}${usage ? ` for ${usage}` : ''}.`
  }

  return undefined
}

const buildReasons = (
  topPhone: ScoredPhone | undefined,
  result: RecommendationResult
): string[] => {
  if (result.budget_gap) {
    return [
      `No available ${result.budget_gap.brand_name} phone fits within your current budget.`,
      `The lowest priced option starts at ${formatFullNaira(result.budget_gap.cheapest_price_ngn)}.`,
    ]
  }

  if (result.brand_catalog_gap) {
    const available = result.brand_catalog_gap.available_brands.slice(0, 5).join(', ')
    return [
      `${result.brand_catalog_gap.requested_brand} is not currently active in the catalog.`,
      `Available catalog brands include ${available}.`,
    ]
  }

  if (!topPhone) return []

  const reasons: string[] = []
  const filteredReasons = getFilteredReasons(topPhone, result)
  const focus = getIntentFocus(result)
  const budgetProfile = resolveBudgetProfile(result)

  reasons.push(
    ...filteredReasons
      .filter((reason) => !isBudgetReason(reason))
      .slice(0, 2)
  )

  if (
    result.recommendation_meta.recommendation_type === 'best_available' &&
    topPhone.lowest_price_ngn != null
  ) {
    reasons.push(
      `You asked for ${topPhone.brand_name}, and this is the closest viable option we could confidently stand behind at ${formatFullNaira(topPhone.lowest_price_ngn)}.`
    )
  } else if (
    topPhone.lowest_price_ngn != null &&
    budgetProfile.mode !== 'floor'
  ) {
    reasons.push(
      `Available at ${formatFullNaira(topPhone.lowest_price_ngn)} based on current tracked pricing.`
    )
  }

  const shouldAddHeadroomReason =
    result.recommendation_meta.recommendation_type !== 'best_available' &&
    focus === 'generic' &&
    topPhone.lowest_price_ngn != null &&
    (
      budgetProfile.mode === 'ceiling' ||
      result.preferences.ranking_mode === 'value'
    )

  if (shouldAddHeadroomReason && topPhone.lowest_price_ngn != null) {
    const lowestPrice = topPhone.lowest_price_ngn
    const ceiling =
      budgetProfile.max ??
      budgetProfile.anchor ??
      result.preferences.budget_max

    const savings = ceiling - lowestPrice

    if (savings > 0 && savings > ceiling * 0.06) {
      reasons.push(
        `Still leaves ${formatFullNaira(savings)} of budget room if you do not need to spend all the way up.`
      )
    }
  }

  return dedupeSemanticTexts(reasons).slice(0, 4)
}

const buildTradeoffs = (
  topPhone: ScoredPhone | undefined,
  result: RecommendationResult
): string[] => {
  if (!topPhone) return []

  const budgetProfile = resolveBudgetProfile(result)
  const tradeoffs = [...topPhone.tradeoffs]

  if (
    result.recommendation_meta.recommendation_type === 'best_available' &&
    topPhone.lowest_price_ngn != null &&
    budgetProfile.max != null &&
    topPhone.lowest_price_ngn > budgetProfile.max
  ) {
    tradeoffs.unshift(
      `This is above your stated budget by ${formatFullNaira(topPhone.lowest_price_ngn - budgetProfile.max)}.`
    )
  }

  if (
    budgetProfile.mode === 'floor' &&
    topPhone.lowest_price_ngn != null &&
    budgetProfile.min != null &&
    topPhone.lowest_price_ngn < budgetProfile.min
  ) {
    tradeoffs.unshift(
      `This is below your requested minimum spend by ${formatFullNaira(budgetProfile.min - topPhone.lowest_price_ngn)}.`
    )
  }

  return dedupeSemanticTexts(tradeoffs).slice(0, 3)
}

const buildAlternatives = (
  recommendations: ScoredPhone[],
  topPhone: ScoredPhone | undefined,
  result: RecommendationResult
): AgentPresentationPhoneItem[] => {
  if (!topPhone) {
    return recommendations
      .slice(0, 3)
      .map((phone) => mapPhoneItem(phone, result, 'alternative'))
  }

  const others = recommendations.filter((phone) => phone.slug !== topPhone.slug)
  const picks: ScoredPhone[] = []
  const usedRoles = new Set<AlternativeRole>()

  const maybePick = (
    predicate: (phone: ScoredPhone) => boolean,
    role: AlternativeRole
  ): void => {
    if (usedRoles.has(role)) return

    const match = others.find((phone) => {
      if (picks.some((picked) => picked.slug === phone.slug)) return false
      return predicate(phone)
    })

    if (match) {
      picks.push(match)
      usedRoles.add(role)
    }
  }

  maybePick(
    (phone) => classifyAlternative(phone, topPhone, result) === 'Better Value',
    'Better Value'
  )
  maybePick(
    (phone) => classifyAlternative(phone, topPhone, result) === 'Cheaper Option',
    'Cheaper Option'
  )
  maybePick(
    (phone) => classifyAlternative(phone, topPhone, result) === 'Comparable Option',
    'Comparable Option'
  )
  maybePick(
    (phone) => classifyAlternative(phone, topPhone, result) === 'Upgrade Option',
    'Upgrade Option'
  )

  for (const phone of others) {
    if (picks.length >= 3) break
    if (!picks.some((picked) => picked.slug === phone.slug)) {
      picks.push(phone)
    }
  }

  return picks
    .slice(0, 3)
    .map((phone) => mapPhoneItem(phone, result, 'alternative'))
}

const buildActions = (
  topPhone: ScoredPhone | undefined,
  alternatives: AgentPresentationPhoneItem[]
): AgentPresentationAction[] => {
  const actions: AgentPresentationAction[] = []

  if (topPhone) {
    actions.push({
      type: 'view_phone',
      label: `View ${topPhone.name}`,
      payload: { slug: topPhone.slug },
    })
  }

  if (alternatives.length > 0) {
    actions.push({
      type: 'view_alternatives',
      label: 'See alternatives',
      payload: { slugs: alternatives.map((item) => item.slug) },
    })
  }

  if (topPhone && alternatives.length > 0) {
    actions.push({
      type: 'compare_phone',
      label: `Compare ${topPhone.name} with alternatives`,
      payload: {
        slug: topPhone.slug,
        slug_a: topPhone.slug,
        slug_b: alternatives[0].slug,
      },
    })
  }

  return actions
}

const buildVerdict = (
  result: RecommendationResult,
  topPhone: ScoredPhone | undefined
): AgentPresentationVerdict | undefined => {
  if (!topPhone) return undefined

  if (result.recommendation_meta.recommendation_type === 'best_available') {
    return {
      label: 'best_available',
      headline: 'Closest credible fit',
      subheadline: 'This is the nearest option we can stand behind, not a clean best-fit match.',
      tone: 'warning',
    }
  }

  if (result.recommendation_meta.recommendation_type === 'soft_fit') {
    return {
      label: 'soft_fit',
      headline: 'Closest usable options',
      subheadline: 'We found workable choices, but none is a clean, high-confidence fit for the full brief at this budget.',
      tone: 'neutral',
    }
  }

  if (result.recommendation_meta.confidence === 'high') {
    return {
      label: 'high_confidence',
      headline: 'High confidence',
      subheadline: 'This recommendation aligns strongly with your stated needs, budget shape, and ranking mode.',
      tone: 'positive',
    }
  }

  if (result.recommendation_meta.confidence === 'medium') {
    return {
      label: 'medium_confidence',
      headline: 'Reasonably strong fit',
      subheadline: 'This looks solid, but there are still meaningful nearby alternatives depending on what you prioritize.',
      tone: 'neutral',
    }
  }

  if (
    result.recommendation_meta.recommendation_type === 'best_fit' &&
    hasTightCompetition(result)
  ) {
    return {
      label: 'low_confidence',
      headline: 'Close call',
      subheadline: 'This is the best pick we found, but the margin over the nearest alternatives is small.',
      tone: 'neutral',
    }
  }

  return undefined
}

const buildBudget = (
  result: RecommendationResult,
  topPhone: ScoredPhone | undefined
): AgentPresentationBudget | undefined => {
  if (!topPhone) return undefined

  const budgetProfile = resolveBudgetProfile(result)
  const price = topPhone.lowest_price_ngn

  if (price == null) {
    return {
      status: 'no_price_data',
      amount_ngn: null,
      message: 'We do not have enough live price data to make a strong budget judgment.',
    }
  }

  if (budgetProfile.mode === 'anchor' && budgetProfile.anchor != null) {
    const difference = price - budgetProfile.anchor

    if (Math.abs(difference) <= budgetProfile.anchor * 0.06) {
      return {
        status: 'within_budget',
        amount_ngn: price,
        message: `This lands very close to your target budget of ${formatFullNaira(budgetProfile.anchor)}.`,
      }
    }

    if (difference < 0) {
      return {
        status: 'within_budget',
        amount_ngn: price,
        message: `This sits about ${formatFullNaira(Math.abs(difference))} below your target budget while still ranking strongly.`,
      }
    }

    return {
      status: 'above_budget',
      amount_ngn: price,
      message: `This sits about ${formatFullNaira(difference)} above your target budget, so the stretch is real.`,
    }
  }

  if (budgetProfile.mode === 'floor' && budgetProfile.min != null) {
    if (price >= budgetProfile.min) {
      return {
        status: 'within_budget',
        amount_ngn: price,
        message: `This sits above your requested minimum spend of ${formatFullNaira(budgetProfile.min)}.`,
      }
    }

    return {
      status: 'above_budget',
      amount_ngn: price,
      message: `This sits below your requested minimum spend by ${formatFullNaira(budgetProfile.min - price)}.`,
    }
  }

  if (
    budgetProfile.mode === 'range' &&
    budgetProfile.min != null &&
    budgetProfile.max != null
  ) {
    if (price >= budgetProfile.min && price <= budgetProfile.max) {
      return {
        status: 'within_budget',
        amount_ngn: price,
        message: `This lands inside your ${formatFullNaira(budgetProfile.min)} to ${formatFullNaira(budgetProfile.max)} budget range.`,
      }
    }

    if (price < budgetProfile.min) {
      return {
        status: 'above_budget',
        amount_ngn: price,
        message: `This sits below your requested range floor by ${formatFullNaira(budgetProfile.min - price)}.`,
      }
    }

    return {
      status: 'above_budget',
      amount_ngn: price,
      message: `This sits above your stated range ceiling by ${formatFullNaira(price - budgetProfile.max)}.`,
    }
  }

  if (budgetProfile.mode === 'ceiling' && budgetProfile.max != null) {
    if (price <= budgetProfile.max) {
      return {
        status: 'within_budget',
        amount_ngn: price,
        message: `This stays within your budget ceiling of ${formatFullNaira(budgetProfile.max)}.`,
      }
    }

    return {
      status: 'above_budget',
      amount_ngn: price,
      message: `This is above your stated budget by ${formatFullNaira(price - budgetProfile.max)}.`,
    }
  }

  return {
    status: 'no_budget',
    amount_ngn: price,
    message: `Available from ${formatFullNaira(price)} based on current tracked pricing.`,
  }
}

export const formatRecommendPresentation = (
  result: RecommendationResult
): AgentPresentation => {
  const topPhone = result.recommendations[0]
  const alternatives = buildAlternatives(result.recommendations, topPhone, result)

  return {
    mode: 'recommend',
    title: buildTitle(result, topPhone),
    summary: buildSummary(result, topPhone),
    breakdown: buildBreakdown(result, topPhone),
    verdict: buildVerdict(result, topPhone),
    budget: buildBudget(result, topPhone),
    reasons: buildReasons(topPhone, result),
    tradeoffs: buildTradeoffs(topPhone, result),
    primary_phone: topPhone
      ? mapPhoneItem(topPhone, result, 'primary')
      : undefined,
    alternatives,
    actions: buildActions(topPhone, alternatives),
  }
}

// decide-api/src/services/agentPresentation/formatAnalyzePresentation.ts

import { AnalyzeResult, PhoneVerdict } from '../analyzeService'
import {
  AgentPresentation,
  AgentPresentationAction,
  AgentPresentationBudget,
  AgentPresentationPhoneItem,
  AgentPresentationVerdict,
} from '../../types/agentPresentation'
import { ScoredPhone } from '../../types'

const formatNaira = (amount: number): string =>
  `₦${amount.toLocaleString('en-NG')}`

const mapTone = (
  colour: PhoneVerdict['verdict']['colour']
): AgentPresentationVerdict['tone'] => {
  switch (colour) {
    case 'green':
    case 'blue':
      return 'positive'
    case 'yellow':
      return 'neutral'
    case 'orange':
      return 'warning'
    case 'red':
      return 'negative'
    default:
      return 'neutral'
  }
}

const getTopReason = (phone: ScoredPhone): string | undefined => {
  if (phone.reasons.length > 0) return phone.reasons[0]
  if (phone.lowest_price_ngn !== null) {
    return `Available from ${formatNaira(phone.lowest_price_ngn)}`
  }
  return undefined
}

const getTopTag = (phone: ScoredPhone): string | undefined => {
  if (phone.tags.length > 0) return phone.tags[0]
  if (phone.match_percentage >= 90) return 'Top Match'
  if (phone.gray_market_risk === 'low') return 'Low Risk'
  return undefined
}

const mapPhoneItem = (phone: ScoredPhone): AgentPresentationPhoneItem => ({
  name: phone.name,
  slug: phone.slug,
  price_ngn: phone.lowest_price_ngn,
  image_url: phone.image_url,
  match_percentage: phone.match_percentage,
  reason: getTopReason(phone),
  tag: getTopTag(phone),
})

const buildBudget = (verdict: PhoneVerdict): AgentPresentationBudget => {
  const { budget_status, price_gap_ngn } = verdict

  if (budget_status === 'no_budget') {
    return {
      status: 'no_budget',
      amount_ngn: null,
      message: 'No budget was provided, so this analysis focuses on the phone itself rather than budget fit.',
    }
  }

  if (budget_status === 'within_budget') {
    if (price_gap_ngn === null) {
      return {
        status: 'within_budget',
        amount_ngn: null,
        message: 'This phone is within your budget.',
      }
    }

    if (price_gap_ngn === 0) {
      return {
        status: 'within_budget',
        amount_ngn: 0,
        message: 'This phone lands exactly on your budget.',
      }
    }

    return {
      status: 'within_budget',
      amount_ngn: price_gap_ngn,
      message: `This phone is within your budget, leaving you ${formatNaira(price_gap_ngn)} to spare.`,
    }
  }

  if (budget_status === 'above_budget') {
    return {
      status: 'above_budget',
      amount_ngn: price_gap_ngn,
      message:
        price_gap_ngn === null
          ? 'This phone is above your budget.'
          : `This phone is above your budget by ${formatNaira(price_gap_ngn)}.`,
    }
  }

  return {
    status: 'no_price_data',
    amount_ngn: null,
    message: 'We do not have enough current price data to judge the budget fit confidently.',
  }
}

const buildVerdict = (
  verdict: PhoneVerdict,
  budget?: AgentPresentationBudget
): AgentPresentationVerdict => {
  if (budget?.status === 'no_budget') {
    return {
      label: 'neutral_analysis',
      headline: `${verdict.phone.name} overview`,
      subheadline: 'Here is a balanced breakdown of this phone’s strengths and weaknesses.',
      tone: 'neutral',
    }
  }

  return {
    label: verdict.verdict.label,
    headline: verdict.verdict.headline,
    subheadline: verdict.verdict.subheadline,
    tone: mapTone(verdict.verdict.colour),
  }
}

const buildTitle = (
  result: AnalyzeResult,
  budget?: AgentPresentationBudget
): string => {
  if (result.verdict) {
    if (budget?.status === 'no_budget') {
      return `${result.verdict.phone.name} overview`
    }

    return `${result.verdict.phone.name} is ${result.verdict.verdict.headline.toLowerCase()}`
  }

  if (result.dealbreaker) {
    switch (result.dealbreaker.reason) {
      case 'too_old':
        return 'This phone is too old to recommend confidently'
      case 'old_and_risky':
        return 'This phone carries too much market risk'
      case 'triple_red_flag':
        return 'This phone fails too many trust checks'
      case 'fails_usage':
        return 'This phone is a poor fit for your use case'
      case 'no_price':
        return 'We cannot judge this phone confidently yet'
      default:
        return 'This phone is not a strong recommendation'
    }
  }

  return 'Phone analysis'
}

const buildReasons = (result: AnalyzeResult): string[] => {
  if (result.verdict) {
    const reasons = result.verdict.phone.reasons.slice(0, 4)

    if (reasons.length === 0) {
      reasons.push('Phone reviewed successfully')
    }

    return reasons
  }

  if (result.dealbreaker) {
    return [result.dealbreaker.message]
  }

  return []
}

const buildTradeoffs = (
  result: AnalyzeResult,
  budget?: AgentPresentationBudget
): string[] => {
  if (!result.verdict) return []

  const tradeoffs = result.verdict.phone.tradeoffs.slice(0, 3)

  if (budget?.status === 'no_budget') {
    return tradeoffs.filter((item) => !item.toLowerCase().includes('budget'))
  }

  return tradeoffs
}

const buildBreakdown = (
  reasons: string[],
  tradeoffs: string[]
): string | undefined => {
  const parts: string[] = []

  if (reasons.length > 0) {
    parts.push(`Strengths: ${reasons.slice(0, 3).join(', ')}.`)
  }

  if (tradeoffs.length > 0) {
    parts.push(`Things to consider: ${tradeoffs.slice(0, 2).join(', ')}.`)
  }

  if (parts.length === 0) {
    return undefined
  }

  return parts.join(' ')
}

const buildSummary = (
  result: AnalyzeResult,
  budget?: AgentPresentationBudget
): string => {
  if (result.verdict) {
    if (!budget || budget.status === 'no_budget') {
      return 'This analysis focuses on the phone itself because no budget was provided.'
    }

    return `${result.verdict.verdict.subheadline} ${budget.message}`.trim()
  }

  if (result.dealbreaker) {
    return result.dealbreaker.message
  }

  return 'We reviewed this phone based on the available context.'
}

const buildPrimaryPhone = (
  result: AnalyzeResult
): AgentPresentationPhoneItem | undefined => {
  if (!result.verdict) return undefined
  return mapPhoneItem(result.verdict.phone)
}

const buildAlternatives = (
  result: AnalyzeResult
): AgentPresentationPhoneItem[] => {
  return result.alternatives.slice(0, 3).map(mapPhoneItem)
}

const buildActions = (
  hasVerdict: boolean,
  primaryPhone: AgentPresentationPhoneItem | undefined,
  alternatives: AgentPresentationPhoneItem[]
): AgentPresentationAction[] => {
  const actions: AgentPresentationAction[] = []

  if (primaryPhone) {
    actions.push({
      type: 'view_phone',
      label: `View ${primaryPhone.name}`,
      payload: { slug: primaryPhone.slug },
    })
  }

  if (alternatives.length > 0) {
    actions.push({
      type: 'view_alternatives',
      label: hasVerdict ? 'See better alternatives' : 'See recommended alternatives',
      payload: { slugs: alternatives.map((item) => item.slug) },
    })
  }

  if (primaryPhone && alternatives.length > 0) {
    actions.push({
      type: 'compare_phone',
      label: `Compare ${primaryPhone.name} with alternatives`,
      payload: {
        slug: primaryPhone.slug,
        slug_a: primaryPhone.slug,
        slug_b: alternatives[0].slug,
      },
    })
  }

  return actions
}

export const formatAnalyzePresentation = (
  result: AnalyzeResult
): AgentPresentation => {
  const primaryPhone = buildPrimaryPhone(result)
  const alternatives = buildAlternatives(result)
  const budget = result.verdict ? buildBudget(result.verdict) : undefined
  const verdict = result.verdict ? buildVerdict(result.verdict, budget) : undefined
  const reasons = buildReasons(result)
  const tradeoffs = buildTradeoffs(result, budget)
  const breakdown = buildBreakdown(reasons, tradeoffs)

  return {
    mode: 'analyze',
    title: buildTitle(result, budget),
    summary: buildSummary(result, budget),
    breakdown,
    verdict,
    budget,
    reasons,
    tradeoffs,
    primary_phone: primaryPhone,
    alternatives,
    actions: buildActions(Boolean(result.verdict), primaryPhone, alternatives),
  }
}

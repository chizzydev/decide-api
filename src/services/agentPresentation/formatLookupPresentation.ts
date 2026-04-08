// decide-api/src/services/agentPresentation/formatLookupPresentation.ts

import {
  AgentPresentation,
  AgentPresentationAction,
  AgentPresentationPhoneItem,
} from '../../types/agentPresentation'
import { PhoneDetail } from '../../types'

const formatNaira = (amount: number): string =>
  `₦${amount.toLocaleString('en-NG')}`

const getLowestPrice = (
  prices: Array<{ price_ngn: number }>
): number | null => {
  if (prices.length === 0) return null
  return Math.min(...prices.map((p) => p.price_ngn))
}

const buildPrimaryPhone = (phone: PhoneDetail): AgentPresentationPhoneItem => ({
  name: phone.name,
  slug: phone.slug,
  price_ngn: getLowestPrice(phone.prices),
  image_url: phone.image_url,
  tag: phone.brand_name,
})

const buildSummary = (phone: PhoneDetail): string => {
  const lowestPrice = getLowestPrice(phone.prices)

  if (lowestPrice !== null) {
    return `${phone.name} is available from ${formatNaira(lowestPrice)} in Nigeria right now.`
  }

  return `${phone.name} was found successfully, but there is no current verified price available right now.`
}

const buildReasons = (phone: PhoneDetail): string[] => {
  const reasons: string[] = []

  if (phone.score_performance >= 8) {
    reasons.push(`Strong performance (${phone.score_performance}/10)`)
  }

  if (phone.score_camera >= 8) {
    reasons.push(`Strong camera setup (${phone.score_camera}/10)`)
  }

  if (phone.score_battery >= 8) {
    reasons.push(`Strong battery value (${phone.score_battery}/10)`)
  }

  if (phone.has_5g) {
    reasons.push('Supports 5G')
  }

 if (typeof phone.android_updates_years === 'number' && phone.android_updates_years >= 3) {
  reasons.push(`Up to ${phone.android_updates_years} years of Android updates`)
}

  if (phone.os_type === 'ios') {
    reasons.push('Premium iPhone model')
  }

  if (reasons.length === 0 && phone.tags?.length) {
    reasons.push(...phone.tags.slice(0, 3))
  }

if (reasons.length === 0) {
  reasons.push('Phone found successfully')
 }

  return reasons.slice(0, 4)
}

const buildTradeoffs = (phone: PhoneDetail): string[] => {
  const tradeoffs: string[] = []

  if (phone.gray_market_risk === 'high') {
    tradeoffs.push('Higher gray market risk in Nigeria')
  }

  if (phone.local_support_quality === 'poor') {
    tradeoffs.push('Local repair and support may be limited')
  }

  if (!phone.has_5g) {
    tradeoffs.push('No 5G support')
  }

  if (phone.score_value <= 5) {
    tradeoffs.push(`Value score is modest (${phone.score_value}/10)`)
  }

  return tradeoffs.slice(0, 3)
}

const buildActions = (phone: PhoneDetail): AgentPresentationAction[] => {
  const actions: AgentPresentationAction[] = [
    {
      type: 'view_phone',
      label: `View ${phone.name}`,
      payload: { slug: phone.slug },
    },
    {
      type: 'analyze_phone',
      label: `Analyze ${phone.name}`,
      payload: { slug: phone.slug, name: phone.name },
    },
  ]

  if (phone.prices.length > 0) {
    actions.push({
      type: 'check_price',
      label: `Check ${phone.name} price`,
      payload: { slug: phone.slug, name: phone.name },
    })
  }

  return actions
}

export const formatLookupPresentation = (
  phone: PhoneDetail
): AgentPresentation => {
  const primaryPhone = buildPrimaryPhone(phone)

  return {
    mode: 'lookup',
    title: phone.name,
    summary: buildSummary(phone),
    reasons: buildReasons(phone),
    tradeoffs: buildTradeoffs(phone),
    primary_phone: primaryPhone,
    alternatives: [],
    actions: buildActions(phone),
  }
}
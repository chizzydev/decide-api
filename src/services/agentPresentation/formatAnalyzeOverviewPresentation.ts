// decide-api/src/services/agentPresentation/formatAnalyzeOverviewPresentation.ts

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
    return `${phone.name} is currently available from ${formatNaira(lowestPrice)} in Nigeria. This overview focuses on the phone itself, not personal budget fit.`
  }

  return `${phone.name} was found successfully. This overview focuses on the phone itself, and current verified price data is limited right now.`
}

const buildSpecHighlights = (phone: PhoneDetail): string[] => {
  const highlights: string[] = []

  if (phone.display_size_inches && phone.display_type) {
    const refreshPart = phone.refresh_rate_hz ? ` at ${phone.refresh_rate_hz}Hz` : ''
    highlights.push(
      `${phone.display_size_inches}" ${phone.display_type} display${refreshPart}`
    )
  } else if (phone.display_size_inches) {
    highlights.push(`${phone.display_size_inches}" display`)
  }

  if (phone.chipset) {
    highlights.push(`${phone.chipset} chipset`)
  }

  if (phone.ram_gb && phone.storage_gb) {
    highlights.push(`${phone.ram_gb}GB RAM with ${phone.storage_gb}GB storage`)
  } else if (phone.ram_gb) {
    highlights.push(`${phone.ram_gb}GB RAM`)
  } else if (phone.storage_gb) {
    highlights.push(`${phone.storage_gb}GB storage`)
  }

  if (phone.battery_mah) {
    const chargingPart = phone.charging_speed_w
      ? ` and ${phone.charging_speed_w}W charging`
      : ''
    highlights.push(`${phone.battery_mah}mAh battery${chargingPart}`)
  }

  if (phone.main_camera_mp) {
    highlights.push(`${phone.main_camera_mp}MP main camera`)
  }

  return highlights.slice(0, 4)
}

const buildReasons = (phone: PhoneDetail): string[] => {
  const reasons: string[] = []

  if (phone.score_performance >= 8) {
    reasons.push(`Strong performance score (${phone.score_performance}/10)`)
  }

  if (phone.score_camera >= 8) {
    reasons.push(`Strong camera score (${phone.score_camera}/10)`)
  }

  if (phone.score_battery >= 8) {
    reasons.push(`Strong battery score (${phone.score_battery}/10)`)
  }

  if (phone.score_build >= 8) {
    reasons.push(`Strong build score (${phone.score_build}/10)`)
  }

  if (phone.has_5g) {
    reasons.push('Supports 5G')
  }

  if (phone.has_nfc) {
    reasons.push('Supports NFC')
  }

  if (
    typeof phone.android_updates_years === 'number' &&
    phone.android_updates_years >= 3
  ) {
    reasons.push(`Up to ${phone.android_updates_years} years of Android updates`)
  }

  if (phone.os_type === 'ios') {
    reasons.push('Premium iPhone model')
  }

  if (phone.local_support_quality === 'good') {
    reasons.push('Good local support outlook in Nigeria')
  }

  if (reasons.length === 0) {
    reasons.push(...buildSpecHighlights(phone))
  }

  if (reasons.length === 0) {
    reasons.push('Phone reviewed successfully')
  }

  return reasons.slice(0, 4)
}

const buildTradeoffs = (phone: PhoneDetail): string[] => {
  const tradeoffs: string[] = []

  if (phone.score_value <= 5) {
    tradeoffs.push(`Value score is modest (${phone.score_value}/10)`)
  }

  if (!phone.has_5g) {
    tradeoffs.push('No 5G support')
  }

  if (!phone.has_nfc) {
    tradeoffs.push('No NFC support')
  }

  if (phone.gray_market_risk === 'high') {
    tradeoffs.push('Higher gray market risk in Nigeria')
  }

  if (phone.local_support_quality === 'poor') {
    tradeoffs.push('Local repair and support may be limited')
  }

  if (
    typeof phone.android_updates_years === 'number' &&
    phone.android_updates_years < 3
  ) {
    tradeoffs.push(`Software support is not especially long term (${phone.android_updates_years} years)`)
  }

  return tradeoffs.slice(0, 3)
}

const buildBreakdown = (phone: PhoneDetail): string | undefined => {
  const parts: string[] = []

  const specHighlights = buildSpecHighlights(phone)
  if (specHighlights.length > 0) {
    parts.push(`Core specs: ${specHighlights.join(', ')}.`)
  }

  if (phone.local_support_note) {
    parts.push(`Support note: ${phone.local_support_note}.`)
  } else if (phone.local_support_quality) {
    parts.push(`Local support outlook: ${phone.local_support_quality}.`)
  }

  if (phone.gray_market_note) {
    parts.push(`Market note: ${phone.gray_market_note}.`)
  } else if (phone.gray_market_risk) {
    parts.push(`Gray market risk: ${phone.gray_market_risk}.`)
  }

  if (parts.length === 0) {
    return undefined
  }

  return parts.join(' ')
}

const buildActions = (phone: PhoneDetail): AgentPresentationAction[] => {
  const actions: AgentPresentationAction[] = [
    {
      type: 'view_phone',
      label: `View ${phone.name}`,
      payload: { slug: phone.slug },
    },
    {
      type: 'compare_phone',
      label: `Compare ${phone.name} with another phone`,
      payload: { slug: phone.slug, slug_a: phone.slug, name: phone.name },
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

export const formatAnalyzeOverviewPresentation = (
  phone: PhoneDetail
): AgentPresentation => {
  const reasons = buildReasons(phone)
  const tradeoffs = buildTradeoffs(phone)
  const breakdown = buildBreakdown(phone)

  return {
    mode: 'analyze',
    title: `${phone.name} overview`,
    summary: buildSummary(phone),
    breakdown,
    verdict: {
      label: 'neutral_analysis',
      headline: `${phone.name} overview`,
      subheadline: 'Here is a balanced breakdown of this phone’s strengths, weaknesses, and market position.',
      tone: 'neutral',
    },
    reasons,
    tradeoffs,
    primary_phone: buildPrimaryPhone(phone),
    alternatives: [],
    actions: buildActions(phone),
  }
}

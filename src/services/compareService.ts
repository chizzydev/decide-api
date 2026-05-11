// decide-api/src/services/compareService.ts
// Fetches two phones and builds a structured comparison.
// The "who wins for you" layer is applied on top of raw specs
// using the user's priority weights if they are provided.
// Called by compareController — never touches req or res directly.

import { phoneQueries } from '../db/queries/phoneQueries'
import { phoneLongevityService } from './phoneLongevityService'
import { repairSupportService } from './repairSupportService'
import { resaleValueService } from './resaleValueService'
import {
  focusedVariantService,
  type FocusedVariantSelection,
} from './focusedVariantService'
import {
  PhoneDetail,
  CurrentPrice,
  UserPreferences,
  LongevitySignal,
  RepairSupportSignal,
  ResaleValueSignal,
} from '../types'

// Every row in the comparison table follows this shape.
// winner is the slug of the winning phone or null if it is a draw.
interface CompareRow {
  label: string
  phone_a_value: string | number | boolean | null
  phone_b_value: string | number | boolean | null
  winner: string | null
  is_priority_row: boolean
}

export interface CompareSummary {
  headline: string
  subheadline: string
  strengths_a: string[]
  strengths_b: string[]
}

export type CompareDecisionMode = 'clear' | 'close' | 'cross_os_context'

export interface CompareDecisionContext {
  mode: CompareDecisionMode
  is_cross_os: boolean
  overall_winner: string | null
  score_a: number
  score_b: number
  row_score_a: number
  row_score_b: number
  category_wins_a: string[]
  category_wins_b: string[]
  note: string | null
}

export interface CompareOwnershipLayer {
  longevity_signal: LongevitySignal
  repair_support_signal: RepairSupportSignal
  resale_value_signal: ResaleValueSignal
}

export type CompareFocusedVariant = FocusedVariantSelection

// The full shape returned to the frontend comparison page.
export interface CompareResult {
  phone_a: PhoneDetail
  phone_b: PhoneDetail
  rows: CompareRow[]
  overall_winner: string | null
  decision_context: CompareDecisionContext
  summary: CompareSummary
  ownership: {
    phone_a: CompareOwnershipLayer
    phone_b: CompareOwnershipLayer
  }
  focused_variants: {
    phone_a: CompareFocusedVariant
    phone_b: CompareFocusedVariant
  }
}

interface CompareVariantScope {
  left_variant_id?: number
  right_variant_id?: number
}

const pickWinner = (
  slug_a: string,
  slug_b: string,
  value_a: number | null,
  value_b: number | null,
  higher: boolean = true
): string | null => {
  if (value_a === null || value_b === null) return null
  if (value_a === value_b) return null

  if (higher) {
    return value_a > value_b ? slug_a : slug_b
  }

  return value_a < value_b ? slug_a : slug_b
}

const formatBoolean = (value: boolean): string => {
  return value ? 'Yes' : 'No'
}

const SUPPORT_OUTLOOK_LABELS: Record<LongevitySignal['support_outlook'], string> = {
  strong: 'Strong support runway',
  good: 'Healthy support runway',
  limited: 'Limited support runway',
  expired: 'Support ending',
  unknown: 'Support unclear',
}

const REPAIR_OUTLOOK_LABELS: Record<RepairSupportSignal['outlook'], string> = {
  strong: 'Repair friendly',
  fair: 'Repair mixed',
  weak: 'Repair risk',
  unknown: 'Repair unclear',
}

const RESALE_OUTLOOK_LABELS: Record<ResaleValueSignal['outlook'], string> = {
  strong: 'Resale strong',
  fair: 'Resale fair',
  weak: 'Resale weak',
  unknown: 'Resale unclear',
}

const SUPPORT_OUTLOOK_SCORE: Record<LongevitySignal['support_outlook'], number | null> = {
  strong: 4,
  good: 3,
  limited: 2,
  expired: 1,
  unknown: null,
}

const REPAIR_OUTLOOK_SCORE: Record<RepairSupportSignal['outlook'], number | null> = {
  strong: 3,
  fair: 2,
  weak: 1,
  unknown: null,
}

const RESALE_OUTLOOK_SCORE: Record<ResaleValueSignal['outlook'], number | null> = {
  strong: 3,
  fair: 2,
  weak: 1,
  unknown: null,
}

const getLowestPrice = (prices: CurrentPrice[]): number | null => {
  if (prices.length === 0) return null
  return Math.min(...prices.map((p) => p.price_ngn))
}

const formatNaira = (amount: number | null): string => {
  if (amount === null) return 'Not available'
  return `₦${amount.toLocaleString('en-NG')}`
}

// Assigns a strategic weight to each row.
// Priority rows should matter more than incidental rows.
const getRowWeight = (row: CompareRow): number => {
  if (row.is_priority_row) return 5

  switch (row.label) {
    case 'Performance Score':
    case 'Camera Score':
    case 'Battery Score':
    case 'Build Score':
      return 4

    case 'Lowest Current Price':
      return 3

    case 'Battery Capacity':
    case 'Charging Speed':
    case 'Main Camera':
    case 'Selfie Camera':
    case 'RAM':
    case 'Storage':
    case 'Refresh Rate':
    case 'OS Update Years':
      return 2

    case 'Support runway':
    case 'Repair outlook':
    case 'Resale confidence':
      return 3

    default:
      return 1
  }
}

const scoreRows = (
  rows: CompareRow[],
  slug_a: string,
  slug_b: string
): { score_a: number; score_b: number } => {
  let score_a = 0
  let score_b = 0

  for (const row of rows) {
    const weight = getRowWeight(row)

    if (row.winner === slug_a) score_a += weight
    if (row.winner === slug_b) score_b += weight
  }

  return { score_a, score_b }
}

const isIos = (phone: PhoneDetail): boolean => phone.os_type === 'ios'

const hasPremiumIosCase = (phone: PhoneDetail): boolean => {
  if (!isIos(phone)) return false

  const nameSignalsPremium = /\b(pro|pro max)\b/i.test(phone.name)
  return (
    nameSignalsPremium ||
    (phone.score_camera >= 9 && phone.score_performance >= 9 && phone.score_build >= 9)
  )
}

const getLocalSupportScore = (
  value: PhoneDetail['local_support_quality']
): number => {
  switch (value) {
    case 'good':
      return 4
    case 'fair':
      return 2
    case 'poor':
      return 0
    default:
      return 1
  }
}

const getGrayRiskScore = (value: PhoneDetail['gray_market_risk']): number => {
  switch (value) {
    case 'low':
      return 4
    case 'medium':
      return 2
    case 'high':
      return 0
    default:
      return 1
  }
}

const getOutlookScore = <T extends string>(
  value: T,
  scoreMap: Record<T, number | null>,
  fallback: number = 1
): number => scoreMap[value] ?? fallback

const getEstimatedSoftwareYears = (phone: PhoneDetail): number => {
  if (phone.android_updates_years) return phone.android_updates_years
  if (phone.security_updates_years) return phone.security_updates_years

  // Apple does not express support in Android-style update years in our catalogue.
  // Use a conservative platform estimate so iPhone comparisons do not look weaker
  // simply because their support model is not stored in the same field.
  if (isIos(phone)) return 5

  return 0
}

const getRelativePriceScore = (
  ownPrice: number | null,
  otherPrice: number | null
): number => {
  if (ownPrice === null || otherPrice === null || ownPrice <= 0 || otherPrice <= 0) {
    return 0
  }

  if (ownPrice < otherPrice) {
    return Math.min(8, ((otherPrice - ownPrice) / otherPrice) * 24)
  }

  return -Math.min(5, ((ownPrice - otherPrice) / ownPrice) * 10)
}

const getBatteryAndChargingScore = (phone: PhoneDetail): number => {
  const batteryCapacityScore = phone.battery_mah
    ? Math.min(4, phone.battery_mah / 1500)
    : 0
  const chargingScore = phone.charging_speed_w
    ? Math.min(4, phone.charging_speed_w / 30)
    : 0

  return phone.score_battery * 2 + batteryCapacityScore + chargingScore
}

const getCameraTrustScore = (phone: PhoneDetail): number => {
  const iosTuningBonus = isIos(phone) && phone.score_camera >= 9 ? 3 : 0
  const videoBonus = phone.has_4k_video ? 1 : 0
  const proCameraBonus = /\b(pro|ultra)\b/i.test(phone.name) && phone.score_camera >= 9 ? 1 : 0

  return phone.score_camera * 2 + iosTuningBonus + videoBonus + proCameraBonus
}

const getPremiumExperienceScore = (phone: PhoneDetail): number => {
  const iosPolishBonus = isIos(phone) && phone.score_performance >= 9 ? 2 : 0
  const premiumNameBonus = /\b(pro|max|ultra)\b/i.test(phone.name) ? 1 : 0

  return (
    phone.score_performance * 1.4 +
    phone.score_camera * 1.1 +
    phone.score_build * 1.2 +
    iosPolishBonus +
    premiumNameBonus
  )
}

const getSoftwareAndResaleScore = (
  phone: PhoneDetail,
  ownership: CompareOwnershipLayer
): number => {
  const supportScore = getOutlookScore(
    ownership.longevity_signal.support_outlook,
    SUPPORT_OUTLOOK_SCORE
  )
  const resaleScore = getOutlookScore(
    ownership.resale_value_signal.outlook,
    RESALE_OUTLOOK_SCORE
  )
  const softwareYearsScore = Math.min(6, getEstimatedSoftwareYears(phone))
  const iosResaleBonus = isIos(phone) ? 3 : 0

  return supportScore * 2 + resaleScore * 2 + softwareYearsScore + iosResaleBonus
}

const getOwnershipPracticalityScore = (
  phone: PhoneDetail,
  prices: CurrentPrice[],
  ownership: CompareOwnershipLayer
): number => {
  const repairScore = getOutlookScore(
    ownership.repair_support_signal.outlook,
    REPAIR_OUTLOOK_SCORE
  )
  const priceConfidenceBonus = prices.length > 0 ? 1.5 : 0
  const dualSimBonus = phone.has_dual_sim ? 0.75 : 0

  return (
    getLocalSupportScore(phone.local_support_quality) * 2 +
    getGrayRiskScore(phone.gray_market_risk) * 2 +
    repairScore * 1.5 +
    priceConfidenceBonus +
    dualSimBonus
  )
}

interface DecisionCategory {
  label: string
  score_a: number
  score_b: number
  weight: number
}

const getDecisionCategories = (
  phone_a: PhoneDetail,
  phone_b: PhoneDetail,
  focusedVariantA: CompareFocusedVariant,
  focusedVariantB: CompareFocusedVariant,
  ownership_a: CompareOwnershipLayer,
  ownership_b: CompareOwnershipLayer
): DecisionCategory[] => {
  const aPrices = focusedVariantA.prices.length > 0 ? focusedVariantA.prices : phone_a.prices
  const bPrices = focusedVariantB.prices.length > 0 ? focusedVariantB.prices : phone_b.prices
  const aLowestPrice = getLowestPrice(aPrices)
  const bLowestPrice = getLowestPrice(bPrices)

  return [
    {
      label: 'price and value',
      score_a: phone_a.score_value * 2 + getRelativePriceScore(aLowestPrice, bLowestPrice),
      score_b: phone_b.score_value * 2 + getRelativePriceScore(bLowestPrice, aLowestPrice),
      weight: 1.2,
    },
    {
      label: 'premium performance feel',
      score_a: getPremiumExperienceScore(phone_a),
      score_b: getPremiumExperienceScore(phone_b),
      weight: 1.1,
    },
    {
      label: 'camera and video trust',
      score_a: getCameraTrustScore(phone_a),
      score_b: getCameraTrustScore(phone_b),
      weight: 1.2,
    },
    {
      label: 'battery and charging comfort',
      score_a: getBatteryAndChargingScore(phone_a),
      score_b: getBatteryAndChargingScore(phone_b),
      weight: 1,
    },
    {
      label: 'software and resale confidence',
      score_a: getSoftwareAndResaleScore(phone_a, ownership_a),
      score_b: getSoftwareAndResaleScore(phone_b, ownership_b),
      weight: 1.1,
    },
    {
      label: 'Nigerian ownership practicality',
      score_a: getOwnershipPracticalityScore(phone_a, aPrices, ownership_a),
      score_b: getOwnershipPracticalityScore(phone_b, bPrices, ownership_b),
      weight: 1.1,
    },
  ]
}

const getCategoryWins = (
  categories: DecisionCategory[]
): {
  category_score_a: number
  category_score_b: number
  wins_a: string[]
  wins_b: string[]
} => {
  let category_score_a = 0
  let category_score_b = 0
  const wins_a: string[] = []
  const wins_b: string[] = []

  for (const category of categories) {
    category_score_a += category.score_a * category.weight
    category_score_b += category.score_b * category.weight

    const diff = category.score_a - category.score_b
    if (diff >= 2.5) wins_a.push(category.label)
    if (diff <= -2.5) wins_b.push(category.label)
  }

  return { category_score_a, category_score_b, wins_a, wins_b }
}

const determineOverallDecision = (
  rows: CompareRow[],
  phone_a: PhoneDetail,
  phone_b: PhoneDetail,
  focusedVariantA: CompareFocusedVariant,
  focusedVariantB: CompareFocusedVariant,
  ownership_a: CompareOwnershipLayer,
  ownership_b: CompareOwnershipLayer
): CompareDecisionContext => {
  const isCrossOs = phone_a.os_type !== phone_b.os_type
  const rowScores = scoreRows(rows, phone_a.slug, phone_b.slug)
  const categories = getDecisionCategories(
    phone_a,
    phone_b,
    focusedVariantA,
    focusedVariantB,
    ownership_a,
    ownership_b
  )
  const categoryWins = getCategoryWins(categories)

  const rowWeight = isCrossOs ? 0.4 : 0.75
  const categoryWeight = isCrossOs ? 0.6 : 0.25
  const score_a = rowScores.score_a * rowWeight + categoryWins.category_score_a * categoryWeight
  const score_b = rowScores.score_b * rowWeight + categoryWins.category_score_b * categoryWeight
  const scoreDiff = Math.abs(score_a - score_b)
  const categoryWinDiff = Math.abs(
    categoryWins.wins_a.length - categoryWins.wins_b.length
  )

  let overall_winner: string | null = null
  let mode: CompareDecisionMode = 'close'
  let note: string | null = null

  if (isCrossOs) {
    const premiumIosSplit =
      (hasPremiumIosCase(phone_a) || hasPremiumIosCase(phone_b)) &&
      categoryWins.wins_a.length >= 2 &&
      categoryWins.wins_b.length >= 2

    if (!premiumIosSplit && scoreDiff >= 9 && categoryWinDiff >= 2) {
      overall_winner = score_a > score_b ? phone_a.slug : phone_b.slug
      mode = 'clear'
    } else {
      mode = 'cross_os_context'
      note =
        'Android and iPhone do not always win on the same proof points, so Decide weighs platform experience, ownership risk, resale, camera trust, and Nigerian pricing before calling a winner.'
    }
  } else if (scoreDiff > 4) {
    overall_winner = score_a > score_b ? phone_a.slug : phone_b.slug
    mode = 'clear'
  }

  return {
    mode,
    is_cross_os: isCrossOs,
    overall_winner,
    score_a: Number(score_a.toFixed(2)),
    score_b: Number(score_b.toFixed(2)),
    row_score_a: rowScores.score_a,
    row_score_b: rowScores.score_b,
    category_wins_a: categoryWins.wins_a,
    category_wins_b: categoryWins.wins_b,
    note,
  }
}

const buildOwnershipLayer = (phone: PhoneDetail): CompareOwnershipLayer => ({
  longevity_signal: phoneLongevityService.getSignal(phone),
  repair_support_signal: repairSupportService.getSignal(phone),
  resale_value_signal: resaleValueService.getSignal(phone),
})

const buildCompareRows = (
  phone_a: PhoneDetail,
  phone_b: PhoneDetail,
  focusedVariantA: CompareFocusedVariant,
  focusedVariantB: CompareFocusedVariant,
  priorities?: UserPreferences['priorities'],
  ownership_a: CompareOwnershipLayer = buildOwnershipLayer(phone_a),
  ownership_b: CompareOwnershipLayer = buildOwnershipLayer(phone_b)
): CompareRow[] => {
  const a = phone_a
  const b = phone_b
  const aPrices = focusedVariantA.prices.length > 0 ? focusedVariantA.prices : a.prices
  const bPrices = focusedVariantB.prices.length > 0 ? focusedVariantB.prices : b.prices
  const aRamGb = focusedVariantA.ram_gb ?? a.ram_gb
  const bRamGb = focusedVariantB.ram_gb ?? b.ram_gb
  const aStorageGb = focusedVariantA.storage_gb ?? a.storage_gb
  const bStorageGb = focusedVariantB.storage_gb ?? b.storage_gb

  return [
    {
      label: 'Lowest Current Price',
      phone_a_value: formatNaira(getLowestPrice(aPrices)),
      phone_b_value: formatNaira(getLowestPrice(bPrices)),
      winner: pickWinner(
        a.slug,
        b.slug,
        getLowestPrice(aPrices),
        getLowestPrice(bPrices),
        false
      ),
      is_priority_row: false,
    },
    {
      label: 'Tracked pricing focus',
      phone_a_value: focusedVariantA.label ?? 'Core tracked configuration',
      phone_b_value: focusedVariantB.label ?? 'Core tracked configuration',
      winner: null,
      is_priority_row: false,
    },

    {
      label: 'Display Size',
      phone_a_value: a.display_size_inches ? `${a.display_size_inches}"` : null,
      phone_b_value: b.display_size_inches ? `${b.display_size_inches}"` : null,
      winner: pickWinner(a.slug, b.slug, a.display_size_inches, b.display_size_inches),
      is_priority_row: false,
    },
    {
      label: 'Display Type',
      phone_a_value: a.display_type,
      phone_b_value: b.display_type,
      winner: null,
      is_priority_row: false,
    },
    {
      label: 'Refresh Rate',
      phone_a_value: a.refresh_rate_hz ? `${a.refresh_rate_hz}Hz` : null,
      phone_b_value: b.refresh_rate_hz ? `${b.refresh_rate_hz}Hz` : null,
      winner: pickWinner(a.slug, b.slug, a.refresh_rate_hz, b.refresh_rate_hz),
      is_priority_row: false,
    },

    {
      label: 'Chipset',
      phone_a_value: a.chipset,
      phone_b_value: b.chipset,
      winner: null,
      is_priority_row: false,
    },
    {
      label: 'RAM',
      phone_a_value: aRamGb ? `${aRamGb}GB` : null,
      phone_b_value: bRamGb ? `${bRamGb}GB` : null,
      winner: pickWinner(a.slug, b.slug, aRamGb, bRamGb),
      is_priority_row: false,
    },
    {
      label: 'Storage',
      phone_a_value: aStorageGb ? `${aStorageGb}GB` : null,
      phone_b_value: bStorageGb ? `${bStorageGb}GB` : null,
      winner: pickWinner(a.slug, b.slug, aStorageGb, bStorageGb),
      is_priority_row: false,
    },
    {
      label: 'Performance Score',
      phone_a_value: `${a.score_performance}/10`,
      phone_b_value: `${b.score_performance}/10`,
      winner: pickWinner(a.slug, b.slug, a.score_performance, b.score_performance),
      is_priority_row: priorities ? priorities.performance >= 7 : false,
    },

    {
      label: 'Main Camera',
      phone_a_value: a.main_camera_mp ? `${a.main_camera_mp}MP` : null,
      phone_b_value: b.main_camera_mp ? `${b.main_camera_mp}MP` : null,
      winner: pickWinner(a.slug, b.slug, a.main_camera_mp, b.main_camera_mp),
      is_priority_row: priorities ? priorities.camera >= 7 : false,
    },
    {
      label: 'Camera Setup',
      phone_a_value: a.camera_setup,
      phone_b_value: b.camera_setup,
      winner: null,
      is_priority_row: false,
    },
    {
      label: 'Selfie Camera',
      phone_a_value: a.selfie_camera_mp ? `${a.selfie_camera_mp}MP` : null,
      phone_b_value: b.selfie_camera_mp ? `${b.selfie_camera_mp}MP` : null,
      winner: pickWinner(a.slug, b.slug, a.selfie_camera_mp, b.selfie_camera_mp),
      is_priority_row: false,
    },
    {
      label: '4K Video',
      phone_a_value: formatBoolean(a.has_4k_video),
      phone_b_value: formatBoolean(b.has_4k_video),
      winner: null,
      is_priority_row: false,
    },
    {
      label: 'Camera Score',
      phone_a_value: `${a.score_camera}/10`,
      phone_b_value: `${b.score_camera}/10`,
      winner: pickWinner(a.slug, b.slug, a.score_camera, b.score_camera),
      is_priority_row: priorities ? priorities.camera >= 7 : false,
    },

    {
      label: 'Battery Capacity',
      phone_a_value: a.battery_mah ? `${a.battery_mah}mAh` : null,
      phone_b_value: b.battery_mah ? `${b.battery_mah}mAh` : null,
      winner: pickWinner(a.slug, b.slug, a.battery_mah, b.battery_mah),
      is_priority_row: priorities ? priorities.battery >= 7 : false,
    },
    {
      label: 'Charging Speed',
      phone_a_value: a.charging_speed_w ? `${a.charging_speed_w}W` : null,
      phone_b_value: b.charging_speed_w ? `${b.charging_speed_w}W` : null,
      winner: pickWinner(a.slug, b.slug, a.charging_speed_w, b.charging_speed_w),
      is_priority_row: false,
    },
    {
      label: 'Wireless Charging',
      phone_a_value: formatBoolean(a.has_wireless_charging),
      phone_b_value: formatBoolean(b.has_wireless_charging),
      winner: null,
      is_priority_row: false,
    },
    {
      label: 'Battery Score',
      phone_a_value: `${a.score_battery}/10`,
      phone_b_value: `${b.score_battery}/10`,
      winner: pickWinner(a.slug, b.slug, a.score_battery, b.score_battery),
      is_priority_row: priorities ? priorities.battery >= 7 : false,
    },

    {
      label: 'Weight',
      phone_a_value: a.weight_grams ? `${a.weight_grams}g` : null,
      phone_b_value: b.weight_grams ? `${b.weight_grams}g` : null,
      winner: pickWinner(a.slug, b.slug, a.weight_grams, b.weight_grams, false),
      is_priority_row: false,
    },
    {
      label: 'IP Rating',
      phone_a_value: a.ip_rating ?? 'None',
      phone_b_value: b.ip_rating ?? 'None',
      winner: null,
      is_priority_row: false,
    },
    {
      label: 'Build Score',
      phone_a_value: `${a.score_build}/10`,
      phone_b_value: `${b.score_build}/10`,
      winner: pickWinner(a.slug, b.slug, a.score_build, b.score_build),
      is_priority_row: priorities ? priorities.build >= 7 : false,
    },

    {
      label: '5G',
      phone_a_value: formatBoolean(a.has_5g),
      phone_b_value: formatBoolean(b.has_5g),
      winner: null,
      is_priority_row: false,
    },
    {
      label: 'NFC',
      phone_a_value: formatBoolean(a.has_nfc),
      phone_b_value: formatBoolean(b.has_nfc),
      winner: null,
      is_priority_row: false,
    },
    {
      label: 'Dual SIM',
      phone_a_value: formatBoolean(a.has_dual_sim),
      phone_b_value: formatBoolean(b.has_dual_sim),
      winner: null,
      is_priority_row: false,
    },

    {
      label: 'Gray Market Risk',
      phone_a_value: a.gray_market_risk,
      phone_b_value: b.gray_market_risk,
      winner: null,
      is_priority_row: false,
    },
    {
      label: 'Local Support',
      phone_a_value: a.local_support_quality ?? 'Unknown',
      phone_b_value: b.local_support_quality ?? 'Unknown',
      winner: null,
      is_priority_row: false,
    },
    {
      label: 'Support runway',
      phone_a_value: SUPPORT_OUTLOOK_LABELS[ownership_a.longevity_signal.support_outlook],
      phone_b_value: SUPPORT_OUTLOOK_LABELS[ownership_b.longevity_signal.support_outlook],
      winner: pickWinner(
        a.slug,
        b.slug,
        SUPPORT_OUTLOOK_SCORE[ownership_a.longevity_signal.support_outlook],
        SUPPORT_OUTLOOK_SCORE[ownership_b.longevity_signal.support_outlook]
      ),
      is_priority_row: false,
    },
    {
      label: 'Repair outlook',
      phone_a_value: REPAIR_OUTLOOK_LABELS[ownership_a.repair_support_signal.outlook],
      phone_b_value: REPAIR_OUTLOOK_LABELS[ownership_b.repair_support_signal.outlook],
      winner: pickWinner(
        a.slug,
        b.slug,
        REPAIR_OUTLOOK_SCORE[ownership_a.repair_support_signal.outlook],
        REPAIR_OUTLOOK_SCORE[ownership_b.repair_support_signal.outlook]
      ),
      is_priority_row: false,
    },
    {
      label: 'Resale confidence',
      phone_a_value: RESALE_OUTLOOK_LABELS[ownership_a.resale_value_signal.outlook],
      phone_b_value: RESALE_OUTLOOK_LABELS[ownership_b.resale_value_signal.outlook],
      winner: pickWinner(
        a.slug,
        b.slug,
        RESALE_OUTLOOK_SCORE[ownership_a.resale_value_signal.outlook],
        RESALE_OUTLOOK_SCORE[ownership_b.resale_value_signal.outlook]
      ),
      is_priority_row: false,
    },

    {
      label: 'OS Version',
      phone_a_value: a.os_version,
      phone_b_value: b.os_version,
      winner: null,
      is_priority_row: false,
    },
    {
      label: 'OS Update Years',
      phone_a_value: a.android_updates_years
        ? `${a.android_updates_years} years`
        : 'Not specified',
      phone_b_value: b.android_updates_years
        ? `${b.android_updates_years} years`
        : 'Not specified',
      winner: pickWinner(a.slug, b.slug, a.android_updates_years, b.android_updates_years),
      is_priority_row: false,
    },
  ]
}

const formatCompareValue = (
  value: string | number | boolean | null
): string => {
  if (value === null) return 'Not specified'
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  return String(value)
}

const buildStrengthsForPhone = (
  rows: CompareRow[],
  winnerSlug: string,
  side: 'a' | 'b'
): string[] => {
  return rows
    .filter((row) => row.winner === winnerSlug)
    .sort((left, right) => getRowWeight(right) - getRowWeight(left))
    .slice(0, 3)
    .map((row) => {
      const value = side === 'a' ? row.phone_a_value : row.phone_b_value
      return `${row.label}: ${formatCompareValue(value)}`
    })
}

const formatCategoryList = (categories: string[]): string => {
  if (categories.length === 0) return 'buyer-fit details'
  if (categories.length === 1) return categories[0]
  return `${categories[0]} and ${categories[1]}`
}

const buildSummary = (
  rows: CompareRow[],
  phone_a: PhoneDetail,
  phone_b: PhoneDetail,
  decision: CompareDecisionContext
): CompareSummary => {
  if (!decision.overall_winner) {
    if (decision.mode === 'cross_os_context') {
      return {
        headline: 'This is a context call, not a simple spec win',
        subheadline: `${phone_a.name} is stronger for ${formatCategoryList(decision.category_wins_a)}, while ${phone_b.name} is stronger for ${formatCategoryList(decision.category_wins_b)}. Use this as a buyer-fit comparison instead of treating one platform as automatically better.`,
        strengths_a: buildStrengthsForPhone(rows, phone_a.slug, 'a'),
        strengths_b: buildStrengthsForPhone(rows, phone_b.slug, 'b'),
      }
    }

    return {
      headline: 'This comparison is very close',
      subheadline:
        'Both phones trade wins across important categories, so the better buy depends on what matters more to you.',
      strengths_a: buildStrengthsForPhone(rows, phone_a.slug, 'a'),
      strengths_b: buildStrengthsForPhone(rows, phone_b.slug, 'b'),
    }
  }

  const winner = decision.overall_winner === phone_a.slug ? phone_a : phone_b
  const loser = decision.overall_winner === phone_a.slug ? phone_b : phone_a
  const loserWins =
    loser.slug === phone_a.slug ? decision.category_wins_a : decision.category_wins_b

  const subheadline =
    decision.is_cross_os && loserWins.length >= 2
      ? `${winner.name} has the stronger overall case for this buyer-fit lens, but ${loser.name} is still stronger for ${loserWins.slice(0, 2).join(' and ')}.`
      : `${winner.name} has the cleaner overall case because it wins the categories Decide weights most for this comparison.`

  return {
    headline: `${winner.name} comes out ahead overall`,
    subheadline,
    strengths_a: buildStrengthsForPhone(rows, phone_a.slug, 'a'),
    strengths_b: buildStrengthsForPhone(rows, phone_b.slug, 'b'),
  }
}

export const compareService = {
  compareTwoPhones: async (
    slug_a: string,
    slug_b: string,
    priorities?: UserPreferences['priorities'],
    variantScope: CompareVariantScope = {}
  ): Promise<CompareResult | null> => {
    const [phone_a, phone_b] = await Promise.all([
      phoneQueries.findBySlug(slug_a),
      phoneQueries.findBySlug(slug_b),
    ])

    if (!phone_a || !phone_b) return null

    const ownership = {
      phone_a: buildOwnershipLayer(phone_a),
      phone_b: buildOwnershipLayer(phone_b),
    }
    const focused_variants = {
      phone_a: focusedVariantService.select(phone_a, variantScope.left_variant_id),
      phone_b: focusedVariantService.select(phone_b, variantScope.right_variant_id),
    }
    const rows = buildCompareRows(
      phone_a,
      phone_b,
      focused_variants.phone_a,
      focused_variants.phone_b,
      priorities,
      ownership.phone_a,
      ownership.phone_b
    )
    const decision_context = determineOverallDecision(
      rows,
      phone_a,
      phone_b,
      focused_variants.phone_a,
      focused_variants.phone_b,
      ownership.phone_a,
      ownership.phone_b
    )

    return {
      phone_a,
      phone_b,
      rows,
      overall_winner: decision_context.overall_winner,
      decision_context,
      summary: buildSummary(rows, phone_a, phone_b, decision_context),
      ownership,
      focused_variants,
    }
  },
}

export const compareServiceInternals = {
  buildCompareRows,
  buildSummary,
  determineOverallDecision,
}

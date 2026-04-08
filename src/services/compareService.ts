// decide-api/src/services/compareService.ts
// Fetches two phones and builds a structured comparison.
// The "who wins for you" layer is applied on top of raw specs
// using the user's priority weights if they are provided.
// Called by compareController — never touches req or res directly.

import { phoneQueries } from '../db/queries/phoneQueries'
import { PhoneDetail, CurrentPrice, UserPreferences } from '../types'

// Every row in the comparison table follows this shape.
// winner is the slug of the winning phone or null if it is a draw.
interface CompareRow {
  label: string
  phone_a_value: string | number | boolean | null
  phone_b_value: string | number | boolean | null
  winner: string | null
  is_priority_row: boolean
}

// The full shape returned to the frontend comparison page.
export interface CompareResult {
  phone_a: PhoneDetail
  phone_b: PhoneDetail
  rows: CompareRow[]
  overall_winner: string | null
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

    default:
      return 1
  }
}

const buildCompareRows = (
  phone_a: PhoneDetail,
  phone_b: PhoneDetail,
  priorities?: UserPreferences['priorities']
): CompareRow[] => {
  const a = phone_a
  const b = phone_b

  return [
    {
      label: 'Lowest Current Price',
      phone_a_value: formatNaira(getLowestPrice(a.prices)),
      phone_b_value: formatNaira(getLowestPrice(b.prices)),
      winner: pickWinner(
        a.slug,
        b.slug,
        getLowestPrice(a.prices),
        getLowestPrice(b.prices),
        false
      ),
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
      phone_a_value: a.ram_gb ? `${a.ram_gb}GB` : null,
      phone_b_value: b.ram_gb ? `${b.ram_gb}GB` : null,
      winner: pickWinner(a.slug, b.slug, a.ram_gb, b.ram_gb),
      is_priority_row: false,
    },
    {
      label: 'Storage',
      phone_a_value: a.storage_gb ? `${a.storage_gb}GB` : null,
      phone_b_value: b.storage_gb ? `${b.storage_gb}GB` : null,
      winner: pickWinner(a.slug, b.slug, a.storage_gb, b.storage_gb),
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

// Weighted overall winner.
// Priority rows and core score rows matter more than incidental wins.
const determineOverallWinner = (
  rows: CompareRow[],
  slug_a: string,
  slug_b: string
): string | null => {
  let score_a = 0
  let score_b = 0

  for (const row of rows) {
    const weight = getRowWeight(row)

    if (row.winner === slug_a) score_a += weight
    if (row.winner === slug_b) score_b += weight
  }

  if (score_a === score_b) return null
  return score_a > score_b ? slug_a : slug_b
}

export const compareService = {
  compareTwoPhones: async (
    slug_a: string,
    slug_b: string,
    priorities?: UserPreferences['priorities']
  ): Promise<CompareResult | null> => {
    const [phone_a, phone_b] = await Promise.all([
      phoneQueries.findBySlug(slug_a),
      phoneQueries.findBySlug(slug_b),
    ])

    if (!phone_a || !phone_b) return null

    const rows = buildCompareRows(phone_a, phone_b, priorities)
    const overall_winner = determineOverallWinner(rows, phone_a.slug, phone_b.slug)

    return {
      phone_a,
      phone_b,
      rows,
      overall_winner,
    }
  },
}
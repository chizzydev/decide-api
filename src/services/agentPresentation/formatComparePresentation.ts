// decide-api/src/services/agentPresentation/formatComparePresentation.ts

import {
  AgentPresentation,
  AgentPresentationAction,
  AgentPresentationComparisonRow,
  AgentPresentationPhoneItem,
} from '../../types/agentPresentation'
import { CompareResult } from '../compareService'

const getLowestPrice = (
  prices: Array<{ price_ngn: number }>
): number | null => {
  if (prices.length === 0) return null
  return Math.min(...prices.map((p) => p.price_ngn))
}

const formatPhoneItem = (
  phone: CompareResult['phone_a']
): AgentPresentationPhoneItem => ({
  name: phone.name,
  slug: phone.slug,
  price_ngn: getLowestPrice(phone.prices),
  image_url: phone.image_url,
})

const mapRows = (
  result: CompareResult
): AgentPresentationComparisonRow[] =>
  result.rows.map((row) => ({
    label: row.label,
    phone_a_value: row.phone_a_value,
    phone_b_value: row.phone_b_value,
    winner:
      row.winner === result.phone_a.slug
        ? 'a'
        : row.winner === result.phone_b.slug
        ? 'b'
        : row.winner === null
        ? 'tie'
        : null,
    is_priority_row: row.is_priority_row,
  }))

const CORE_ROW_LABELS = new Set([
  'Lowest Current Price',
  'Tracked pricing focus',
  'Performance Score',
  'Camera Score',
  'Battery Score',
  'Build Score',
  'Battery Capacity',
  'Charging Speed',
  'Main Camera',
  'Selfie Camera',
  'RAM',
  'Storage',
  'Refresh Rate',
  'OS Update Years',
])

const SUMMARY_ROW_LABELS = new Set([
  'Lowest Current Price',
  'Tracked pricing focus',
  'Performance Score',
  'Camera Score',
  'Battery Score',
  'Build Score',
  'Battery Capacity',
  'Main Camera',
  'RAM',
  'Storage',
  'Refresh Rate',
  'OS Update Years',
])

const getWinnerPhone = (
  result: CompareResult
): CompareResult['phone_a'] | CompareResult['phone_b'] | null => {
  if (result.overall_winner === result.phone_a.slug) return result.phone_a
  if (result.overall_winner === result.phone_b.slug) return result.phone_b
  return null
}

const getLoserPhone = (
  result: CompareResult
): CompareResult['phone_a'] | CompareResult['phone_b'] | null => {
  if (result.overall_winner === result.phone_a.slug) return result.phone_b
  if (result.overall_winner === result.phone_b.slug) return result.phone_a
  return null
}

const getWinningRows = (result: CompareResult) => {
  if (!result.overall_winner) return []

  const priorityWins = result.rows.filter(
    (row) => row.winner === result.overall_winner && row.is_priority_row
  )

  if (priorityWins.length > 0) return priorityWins

  return result.rows.filter(
    (row) =>
      row.winner === result.overall_winner &&
      CORE_ROW_LABELS.has(row.label)
  )
}

const getLosingRows = (result: CompareResult) => {
  if (!result.overall_winner) return []

  const losingSlug =
    result.overall_winner === result.phone_a.slug
      ? result.phone_b.slug
      : result.phone_a.slug

  const priorityLosses = result.rows.filter(
    (row) => row.winner === losingSlug && row.is_priority_row
  )

  if (priorityLosses.length > 0) return priorityLosses

  return result.rows.filter(
    (row) =>
      row.winner === losingSlug &&
      CORE_ROW_LABELS.has(row.label)
  )
}

const buildTitle = (result: CompareResult): string => {
  if (result.decision_context?.mode === 'cross_os_context') {
    return result.summary.headline
  }

  if (result.overall_winner === result.phone_a.slug) {
    return `${result.phone_a.name} comes out on top`
  }

  if (result.overall_winner === result.phone_b.slug) {
    return `${result.phone_b.name} comes out on top`
  }

  return `${result.phone_a.name} vs ${result.phone_b.name} is a close match`
}

const buildSummary = (result: CompareResult): string => {
  if (result.decision_context?.mode === 'cross_os_context') {
    return result.summary.subheadline
  }

  const winnerPhone = getWinnerPhone(result)
  const loserPhone = getLoserPhone(result)

  if (!winnerPhone || !loserPhone) {
    return `Both phones are closely matched overall, so the better pick depends on which strengths matter most to you.`
  }

  const winningRows = getWinningRows(result)
  const winningLabels = winningRows.map((row) => row.label)

  const hasPriceAdvantage = winningLabels.includes('Lowest Current Price')
  const hasRamAdvantage = winningLabels.includes('RAM')
  const hasStorageAdvantage = winningLabels.includes('Storage')
  const hasPerformanceAdvantage = winningLabels.includes('Performance Score')
  const hasCameraAdvantage =
    winningLabels.includes('Camera Score') ||
    winningLabels.includes('Main Camera')
  const hasBatteryAdvantage =
    winningLabels.includes('Battery Score') ||
    winningLabels.includes('Battery Capacity') ||
    winningLabels.includes('Charging Speed')
  const hasSoftwareAdvantage = winningLabels.includes('OS Update Years')
  const hasBuildAdvantage = winningLabels.includes('Build Score')

  if (hasPriceAdvantage && (hasRamAdvantage || hasStorageAdvantage)) {
    return `${winnerPhone.name} is the smarter buy overall because it gives you better value for money, with more practical everyday benefits at a lower price than ${loserPhone.name}.`
  }

  if (hasPerformanceAdvantage && hasCameraAdvantage) {
    return `${winnerPhone.name} stands out as the more complete option, with a stronger balance of performance and camera capability than ${loserPhone.name}.`
  }

  if (hasBatteryAdvantage && hasPriceAdvantage) {
    return `${winnerPhone.name} offers the better all-round value here, combining stronger battery-related advantages with a more attractive price than ${loserPhone.name}.`
  }

  if (hasCameraAdvantage && hasPriceAdvantage) {
    return `${winnerPhone.name} gives you more camera value for your money, making it the more attractive pick over ${loserPhone.name}.`
  }

  if (hasSoftwareAdvantage && hasBuildAdvantage) {
    return `${winnerPhone.name} feels like the longer-term choice here, with better durability and stronger software support than ${loserPhone.name}.`
  }

  if (hasRamAdvantage && hasStorageAdvantage) {
    return `${winnerPhone.name} is the better choice for heavier everyday use, thanks to its stronger memory and storage setup compared to ${loserPhone.name}.`
  }

  if (hasPerformanceAdvantage) {
    return `${winnerPhone.name} edges ahead mainly because it should feel smoother and more capable in everyday use than ${loserPhone.name}.`
  }

  if (hasCameraAdvantage) {
    return `${winnerPhone.name} comes out ahead mainly on camera strength, making it the better pick for people who care more about photography.`
  }

  if (hasBatteryAdvantage) {
    return `${winnerPhone.name} has the edge on battery-related convenience, so it should be the more comfortable option for longer daily use.`
  }

  if (hasPriceAdvantage) {
    return `${winnerPhone.name} wins mainly by offering better value for money than ${loserPhone.name}.`
  }

  const fallbackFactors = winningRows
    .filter((row) => SUMMARY_ROW_LABELS.has(row.label))
    .slice(0, 3)
    .map((row) => row.label.toLowerCase())

  if (fallbackFactors.length === 0) {
    return `${winnerPhone.name} edges ahead overall against ${loserPhone.name}, but the gap is not huge.`
  }

  if (fallbackFactors.length === 1) {
    return `${winnerPhone.name} wins mainly because of stronger ${fallbackFactors[0]}.`
  }

  if (fallbackFactors.length === 2) {
    return `${winnerPhone.name} wins because of stronger ${fallbackFactors[0]} and ${fallbackFactors[1]}.`
  }

  return `${winnerPhone.name} wins because of stronger ${fallbackFactors[0]}, ${fallbackFactors[1]}, and ${fallbackFactors[2]}.`
}

const buildReasons = (result: CompareResult): string[] => {
  const winningRows = getWinningRows(result)
  const winner = getWinnerPhone(result)
  const loser = getLoserPhone(result)

  if (!winner || !loser) {
    if (result.decision_context?.mode !== 'cross_os_context') return []

    const aWins = result.decision_context.category_wins_a
      .slice(0, 2)
      .map((label) => `${result.phone_a.name} is stronger for ${label}`)
    const bWins = result.decision_context.category_wins_b
      .slice(0, 2)
      .map((label) => `${result.phone_b.name} is stronger for ${label}`)

    return [...aWins, ...bWins].slice(0, 4)
  }

  return winningRows.slice(0, 4).map((row) => {
    const a = row.phone_a_value
    const b = row.phone_b_value

    switch (row.label) {
      case 'Lowest Current Price':
        return `${winner.name} offers better value for money at a lower price`

      case 'RAM':
        return `Higher RAM (${a} vs ${b}) allows smoother multitasking and better performance`

      case 'Storage':
        return `More storage (${a} vs ${b}) gives you more space for apps, media, and files`

      case 'Performance Score':
        return `Stronger performance ensures smoother everyday usage and gaming`

      case 'Camera Score':
      case 'Main Camera':
        return `Better camera capability delivers sharper photos and improved image quality`

      case 'Battery Capacity':
        return `Larger battery capacity supports longer usage between charges`

      case 'Charging Speed':
        return `Faster charging means less downtime and quicker top-ups`

      case 'Build Score':
        return `Better build quality offers improved durability and feel`

      case 'OS Update Years':
        return `Longer software support ensures better longevity and security`

      default:
        return `${row.label} gives ${winner.name} a clear advantage`
    }
  })
}

const buildTradeoffs = (result: CompareResult): string[] => {
  const losingRows = getLosingRows(result)
  const winner = getWinnerPhone(result)

  if (!winner) return []

  return losingRows.slice(0, 3).map((row) => {
    switch (row.label) {
      case 'Lowest Current Price':
        return `Costs more compared to the alternative`

      case 'RAM':
        return `Lower RAM may limit heavy multitasking performance`

      case 'Storage':
        return `Less storage reduces space for apps and media`

      case 'Performance Score':
        return `Slightly weaker performance in demanding tasks`

      case 'Camera Score':
      case 'Main Camera':
        return `Camera performance is not as strong as the alternative`

      case 'Battery Capacity':
        return `Battery may not last as long under heavy usage`

      case 'Charging Speed':
        return `Slower charging speed means longer wait times`

      case 'Build Score':
        return `Build quality is not as refined`

      case 'OS Update Years':
        return `Shorter software support lifespan`

      default:
        return `Slightly weaker in ${row.label.toLowerCase()}`
    }
  })
}

const buildVisibleRows = (
  result: CompareResult
): AgentPresentationComparisonRow[] => {
  const mapped = mapRows(result)

  const priorityRows = mapped.filter((row) => row.is_priority_row)
  const coreRows = mapped.filter(
    (row) => CORE_ROW_LABELS.has(row.label) && !row.is_priority_row
  )

  const merged = [...priorityRows, ...coreRows]
  const seen = new Set<string>()

  const deduped = merged.filter((row) => {
    if (seen.has(row.label)) return false
    seen.add(row.label)
    return true
  })

  return deduped.slice(0, 10)
}

const buildActions = (result: CompareResult): AgentPresentationAction[] => [
  {
    type: 'view_phone',
    label: `View ${result.phone_a.name}`,
    payload: { slug: result.phone_a.slug },
  },
  {
    type: 'view_phone',
    label: `View ${result.phone_b.name}`,
    payload: { slug: result.phone_b.slug },
  },
  {
    type: 'view_alternatives',
    label: 'Find better options than both',
    payload: {
      slugs: [result.phone_a.slug, result.phone_b.slug],
    },
  },
]

const buildComparisonSubjects = (
  result: CompareResult
): AgentPresentation['comparison_subjects'] => ({
  phone_a: {
    name: result.phone_a.name,
    slug: result.phone_a.slug,
    variant_label: result.focused_variants.phone_a.label,
  },
  phone_b: {
    name: result.phone_b.name,
    slug: result.phone_b.slug,
    variant_label: result.focused_variants.phone_b.label,
  },
})

export const formatComparePresentation = (
  result: CompareResult
): AgentPresentation => {
  const primaryPhone =
    result.overall_winner === result.phone_a.slug
      ? formatPhoneItem(result.phone_a)
      : result.overall_winner === result.phone_b.slug
      ? formatPhoneItem(result.phone_b)
      : undefined

  const alternatives: AgentPresentationPhoneItem[] = []

  return {
    mode: 'compare',
    title: buildTitle(result),
    summary: buildSummary(result),
    reasons: buildReasons(result),
    tradeoffs: buildTradeoffs(result),
    primary_phone: primaryPhone,
    alternatives,
    comparison_subjects: buildComparisonSubjects(result),
    comparison_rows: buildVisibleRows(result),
    actions: buildActions(result),
  }
}

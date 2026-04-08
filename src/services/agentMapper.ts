import {
  UserPreferences,
  BrandPreference,
  UsageType,
  RankingMode,
} from '../types'
import { AnalyzeInput } from '../validators/analyzeValidator'
import { CompareInput } from '../validators/compareValidator'
import { AgentIntent } from './agentIntentService'

const DEFAULT_BUDGET = 300000
const OPEN_ENDED_BUDGET_CAP = 10_000_000

const usageMap: Record<string, UsageType> = {
  general: 'general',
  gaming: 'gaming',
  game: 'gaming',
  camera: 'photo',
  photography: 'photo',
  photo: 'photo',
  video: 'photo',
  content: 'photo',
  work: 'work',
  business: 'work',
  office: 'work',
  productivity: 'work',
  student: 'student',
  school: 'student',
  social: 'social',
  casual: 'social',
  everyday: 'social',
  flex: 'flex',
  premium: 'flex',
  luxury: 'flex',
  aesthetic: 'flex',
}

const brandMap: Record<string, BrandPreference> = {
  samsung: 'samsung',
  apple: 'apple',
  iphone: 'apple',
  tecno: 'tecno',
  infinix: 'infinix',
  xiaomi: 'xiaomi',
  redmi: 'xiaomi',
  poco: 'xiaomi',
  google: 'google',
  pixel: 'google',
  oneplus: 'oneplus',
  itel: 'itel',
  realme: 'realme',
}

const usagePriorityProfiles: Record<UsageType, UserPreferences['priorities']> = {
  general: { battery: 5, camera: 5, performance: 5, build: 5 },
  gaming: { battery: 7, camera: 3, performance: 10, build: 6 },
  social: { battery: 6, camera: 10, performance: 5, build: 6 },
  work: { battery: 9, camera: 4, performance: 7, build: 9 },
  student: { battery: 8, camera: 5, performance: 6, build: 5 },
  photo: { battery: 5, camera: 10, performance: 6, build: 6 },
  flex: { battery: 6, camera: 8, performance: 8, build: 10 },
}

const buildPriorities = (
  usage: UsageType,
  keywords?: Array<'battery' | 'camera' | 'performance' | 'build'>
): UserPreferences['priorities'] => {
  const base = { ...usagePriorityProfiles[usage] }

  if (keywords && keywords.length > 0) {
    for (const key of keywords) {
      base[key] = Math.min(12, base[key] + 2)
    }
  }

  return base
}

const resolveUsage = (input?: string): UsageType => {
  if (!input) return 'general'
  const key = input.toLowerCase().trim()
  return usageMap[key] ?? 'general'
}

const resolveBrand = (input?: string): BrandPreference => {
  if (!input) return 'any'
  const key = input.toLowerCase().trim()
  return brandMap[key] ?? 'any'
}

const resolveOsType = (
  input?: 'android' | 'ios'
): UserPreferences['os_type'] => {
  if (input === 'ios') return 'ios'
  if (input === 'android') return 'android'
  return 'any'
}

const resolveRankingMode = (
  input?: 'best' | 'balanced' | 'value' | 'premium'
): RankingMode => {
  if (input === 'best') return 'best'
  if (input === 'value') return 'value'
  if (input === 'premium') return 'premium'
  return 'balanced'
}

const resolveRecommendBudgets = (
  intent: Extract<AgentIntent, { mode: 'recommend' }>
): Pick<
  UserPreferences,
  'budget_min' | 'budget_max' | 'target_budget' | 'is_approximate'
> => {
  const hasMin = typeof intent.budget_min === 'number'
  const hasMax = typeof intent.budget_max === 'number'
  const hasTarget = typeof intent.target_budget === 'number'

 if (intent.is_approximate && intent.target_budget != null) {
  const targetBudget = intent.target_budget

  return {
    budget_min: undefined,
    budget_max: Math.round(targetBudget * 1.18),
    target_budget: targetBudget,
    is_approximate: true,
  }
}

  if (hasMin && hasMax) {
    const min = Math.min(intent.budget_min!, intent.budget_max!)
    const max = Math.max(intent.budget_min!, intent.budget_max!)
    return {
      budget_min: min,
      budget_max: max,
      target_budget: undefined,
      is_approximate: false,
    }
  }

  if (hasMin) {
    return {
      budget_min: intent.budget_min,
      budget_max: OPEN_ENDED_BUDGET_CAP,
      target_budget: intent.budget_min,
      is_approximate: false,
    }
  }

  if (hasMax) {
    return {
      budget_min: undefined,
      budget_max: intent.budget_max!,
      target_budget: intent.budget_max,
      is_approximate: false,
    }
  }

  return {
    budget_min: undefined,
    budget_max: DEFAULT_BUDGET,
    target_budget: DEFAULT_BUDGET,
    is_approximate: false,
  }
}

export const mapToRecommendInput = (
  intent: Extract<AgentIntent, { mode: 'recommend' }>
): UserPreferences => {
  const {
    budget_min,
    budget_max,
    target_budget,
    is_approximate,
  } = resolveRecommendBudgets(intent)

  const usage = resolveUsage(intent.usage_type)

  return {
    os_type: resolveOsType(intent.os_type),
    brand_preference: resolveBrand(intent.brand_preference),
    budget_min,
    budget_max,
    target_budget,
    is_approximate,
    usage_type: usage,
    priorities: buildPriorities(usage, intent.priorities),
    ranking_mode: resolveRankingMode(intent.ranking_mode),
    is_generic:
      intent.is_generic ??
      (!intent.usage_type &&
        (!intent.priorities || intent.priorities.length === 0)),
  }
}

export const mapToAnalyzeInput = (
  intent: Extract<AgentIntent, { mode: 'analyze' }>,
  slug: string
): AnalyzeInput => {
  const usage = resolveUsage(intent.usage_type)

  return {
    phone_slug: slug,
    budget: intent.budget,
    usage_type: usage,
    priorities: buildPriorities(usage, intent.priorities),
  }
}

export const mapToCompareInput = (
  intent: Extract<AgentIntent, { mode: 'compare' }>,
  slugA: string,
  slugB: string
): CompareInput => {
  return {
    slug_a: slugA,
    slug_b: slugB,
    priorities: intent.priorities
      ? {
          battery: 5 + (intent.priorities.includes('battery') ? 2 : 0),
          camera: 5 + (intent.priorities.includes('camera') ? 2 : 0),
          performance: 5 + (intent.priorities.includes('performance') ? 2 : 0),
          build: 5 + (intent.priorities.includes('build') ? 2 : 0),
        }
      : undefined,
  }
}

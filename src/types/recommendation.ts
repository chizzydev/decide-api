import { CurrentPrice } from './phone'

export type PreferenceOsType = 'android' | 'ios' | 'any'
export type PhoneOsType = 'android' | 'ios'

export const SUPPORTED_BRAND_PREFERENCES = [
  'samsung',
  'tecno',
  'infinix',
  'xiaomi',
  'vivo',
  'google',
  'honor',
  'huawei',
  'oneplus',
  'oppo',
  'itel',
  'realme',
  'nokia',
  'apple',
  'any',
] as const

export type BrandPreference = string

export type UsageType =
  | 'general'
  | 'social'
  | 'gaming'
  | 'photo'
  | 'work'
  | 'student'
  | 'flex'

export type RankingMode = 'best' | 'balanced' | 'value' | 'premium'

export type BudgetTier =
  | 'entry'
  | 'mid'
  | 'premium'
  | 'highend'
  | 'flagship'

export type RecommendationConfidence = 'high' | 'medium' | 'low'

export type RecommendationConstraintMode =
  | 'normal'
  | 'forced_brand_low_budget'

export type RecommendationType = 'best_fit' | 'soft_fit' | 'best_available'

export interface UserPreferences {
  os_type: PreferenceOsType
  brand_preference: BrandPreference
  requested_brand_name?: string
  budget_max: number
  budget_min?: number
  min_ram_gb?: number
  usage_type: UsageType
  priorities: PriorityWeights
  ranking_mode: RankingMode
  is_generic?: boolean
  is_approximate?: boolean
  target_budget?: number
}

export interface PriorityWeights {
  battery: number
  camera: number
  performance: number
  build: number
}

export interface ScoredPhone {
  phone_id: number
  name: string
  slug: string
  brand_name: string
  image_url: string | null
  os_type: PhoneOsType
  lowest_price_ngn: number | null
  prices: CurrentPrice[]
  tags: string[]
  gray_market_risk: 'low' | 'medium' | 'high'
  gray_market_note: string | null
  local_support_note: string | null
  score_battery: number
  score_camera: number
  score_performance: number
  score_build: number
  score_value: number
  final_score: number
  match_percentage: number
  reasons: string[]
  tradeoffs: string[]
}

export interface BudgetGapContext {
  brand_name: string
  cheapest_phone_name: string
  cheapest_price_ngn: number
}

export interface BrandCatalogGapContext {
  requested_brand: string
  available_brands: string[]
}

export interface RecommendationMeta {
  constraint_mode: RecommendationConstraintMode
  confidence: RecommendationConfidence
  recommendation_type: RecommendationType
}

export interface RecommendationResult {
  recommendations: ScoredPhone[]
  preferences: UserPreferences
  budget_gap?: BudgetGapContext
  brand_catalog_gap?: BrandCatalogGapContext
  recommendation_meta: RecommendationMeta
}

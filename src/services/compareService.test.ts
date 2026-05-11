import { describe, expect, it, vi } from 'vitest'

vi.mock('../db/queries/phoneQueries', () => ({
  phoneQueries: {
    findBySlug: vi.fn(),
  },
}))

vi.mock('./phoneLongevityService', () => ({
  phoneLongevityService: {
    getSignal: vi.fn(),
  },
}))

vi.mock('./repairSupportService', () => ({
  repairSupportService: {
    getSignal: vi.fn(),
  },
}))

vi.mock('./resaleValueService', () => ({
  resaleValueService: {
    getSignal: vi.fn(),
  },
}))

import {
  compareServiceInternals,
  CompareFocusedVariant,
  CompareOwnershipLayer,
} from './compareService'
import { CurrentPrice, PhoneDetail, PriceRecord } from '../types'

const now = new Date('2026-05-11T00:00:00.000Z')

const price = (price_ngn: number): PriceRecord => ({
  id: price_ngn,
  phone_id: 1,
  store: 'jumia',
  price_ngn,
  url: null,
  in_stock: true,
  scraped_at: now,
})

const ownership = (
  support: CompareOwnershipLayer['longevity_signal']['support_outlook'],
  repair: CompareOwnershipLayer['repair_support_signal']['outlook'],
  resale: CompareOwnershipLayer['resale_value_signal']['outlook']
): CompareOwnershipLayer => ({
  longevity_signal: {
    support_outlook: support,
    signal: support,
    summary: support,
    reasons: [],
  } as unknown as CompareOwnershipLayer['longevity_signal'],
  repair_support_signal: {
    outlook: repair,
    signal: repair,
    summary: repair,
    reasons: [],
  } as unknown as CompareOwnershipLayer['repair_support_signal'],
  resale_value_signal: {
    outlook: resale,
    signal: resale,
    summary: resale,
    reasons: [],
  } as unknown as CompareOwnershipLayer['resale_value_signal'],
})

const variant = (
  prices: CurrentPrice[],
  ram_gb: number | null,
  storage_gb: number | null
): CompareFocusedVariant => ({
  id: null,
  label: null,
  ram_gb,
  storage_gb,
  is_default: true,
  prices,
})

const phone = (
  overrides: Partial<PhoneDetail> & Pick<PhoneDetail, 'name' | 'slug' | 'brand_name' | 'os_type'>
): PhoneDetail => ({
  id: 1,
  brand_id: 1,
  brand_logo_url: null,
  os_version: null,
  display_size_inches: 6.7,
  display_type: 'AMOLED',
  display_resolution: null,
  refresh_rate_hz: 120,
  chipset: null,
  cpu_cores: null,
  cpu_description: null,
  gpu: null,
  ram_gb: 8,
  storage_gb: 128,
  has_expandable_storage: false,
  main_camera_mp: 50,
  camera_setup: null,
  selfie_camera_mp: 12,
  has_4k_video: true,
  battery_mah: 4500,
  charging_speed_w: 30,
  has_wireless_charging: false,
  build_material: null,
  weight_grams: null,
  has_ip_rating: false,
  ip_rating: null,
  has_5g: true,
  has_nfc: true,
  has_dual_sim: true,
  android_updates_years: null,
  security_updates_years: null,
  score_battery: 7,
  score_camera: 8,
  score_performance: 8,
  score_build: 8,
  score_value: 7,
  gray_market_risk: 'medium',
  gray_market_note: null,
  local_support_quality: 'fair',
  local_support_note: null,
  image_url: null,
  manual_image_url: null,
  manual_image_note: null,
  exclude_from_price_attention: false,
  price_attention_note: null,
  is_active: true,
  is_featured: false,
  showcase_priority: 0,
  released_year: 2025,
  source_id: null,
  created_at: now,
  updated_at: now,
  prices: [],
  variants: [],
  tags: [],
  ...overrides,
})

describe('compareService decision layer', () => {
  const strongAndroid = phone({
    name: 'Infinix Note 50 Pro+ 5G',
    slug: 'infinix-note-50-pro-plus',
    brand_name: 'Infinix',
    os_type: 'android',
    ram_gb: 12,
    storage_gb: 256,
    battery_mah: 5200,
    charging_speed_w: 100,
    has_wireless_charging: true,
    score_battery: 8,
    score_camera: 9,
    score_performance: 9,
    score_build: 8,
    score_value: 8,
    gray_market_risk: 'low',
    local_support_quality: 'good',
    android_updates_years: 2,
    security_updates_years: 3,
    prices: [price(654_500)],
  })

  const iphonePro = phone({
    name: 'iPhone 16 Pro',
    slug: 'iphone-16-pro',
    brand_name: 'Apple',
    os_type: 'ios',
    ram_gb: 8,
    storage_gb: 128,
    battery_mah: 3582,
    charging_speed_w: 25,
    has_wireless_charging: true,
    score_battery: 7,
    score_camera: 10,
    score_performance: 10,
    score_build: 10,
    score_value: 6,
    gray_market_risk: 'high',
    local_support_quality: 'poor',
    prices: [price(1_850_000)],
  })

  const iphoneEntry = phone({
    name: 'iPhone 16e',
    slug: 'iphone-16e',
    brand_name: 'Apple',
    os_type: 'ios',
    ram_gb: 8,
    storage_gb: 128,
    battery_mah: 4005,
    charging_speed_w: 20,
    score_battery: 6,
    score_camera: 8,
    score_performance: 9,
    score_build: 8,
    score_value: 7,
    gray_market_risk: 'high',
    local_support_quality: 'poor',
    prices: [price(950_000)],
  })

  it('treats a premium iPhone against a strong Android as a cross-OS context call', () => {
    const androidOwnership = ownership('good', 'strong', 'fair')
    const iosOwnership = ownership('strong', 'weak', 'strong')
    const rows = compareServiceInternals.buildCompareRows(
      strongAndroid,
      iphonePro,
      variant(strongAndroid.prices, 12, 256),
      variant(iphonePro.prices, 8, 128),
      undefined,
      androidOwnership,
      iosOwnership
    )
    const decision = compareServiceInternals.determineOverallDecision(
      rows,
      strongAndroid,
      iphonePro,
      variant(strongAndroid.prices, 12, 256),
      variant(iphonePro.prices, 8, 128),
      androidOwnership,
      iosOwnership
    )
    const summary = compareServiceInternals.buildSummary(
      rows,
      strongAndroid,
      iphonePro,
      decision
    )

    expect(decision.overall_winner).toBeNull()
    expect(decision.mode).toBe('cross_os_context')
    expect(decision.category_wins_a).toContain('price and value')
    expect(decision.category_wins_b).toContain('camera and video trust')
    expect(summary.headline).toBe('This is a context call, not a simple spec win')
  })

  it('still allows Android to win clearly when the iPhone case is not premium enough', () => {
    const androidOwnership = ownership('good', 'strong', 'fair')
    const iosOwnership = ownership('good', 'weak', 'strong')
    const rows = compareServiceInternals.buildCompareRows(
      strongAndroid,
      iphoneEntry,
      variant(strongAndroid.prices, 12, 256),
      variant(iphoneEntry.prices, 8, 128),
      undefined,
      androidOwnership,
      iosOwnership
    )
    const decision = compareServiceInternals.determineOverallDecision(
      rows,
      strongAndroid,
      iphoneEntry,
      variant(strongAndroid.prices, 12, 256),
      variant(iphoneEntry.prices, 8, 128),
      androidOwnership,
      iosOwnership
    )
    const summary = compareServiceInternals.buildSummary(
      rows,
      strongAndroid,
      iphoneEntry,
      decision
    )

    expect(decision.overall_winner).toBe(strongAndroid.slug)
    expect(decision.mode).toBe('clear')
    expect(summary.subheadline).not.toContain('still has a few reasons buyers may prefer it')
  })
})

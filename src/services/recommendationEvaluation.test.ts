import { beforeEach, describe, expect, it, vi } from 'vitest'

import { brandQueries } from '../db/queries/brandQueries'
import { phoneQueries } from '../db/queries/phoneQueries'
import { Brand, PhoneWithBrand, UserPreferences } from '../types'
import { getRecommendations } from './recommendService'

vi.mock('../db/queries/brandQueries', () => ({
  brandQueries: {
    findAll: vi.fn(),
    findBySlug: vi.fn(),
  },
}))

vi.mock('../db/queries/phoneQueries', () => ({
  phoneQueries: {
    findForRecommendation: vi.fn(),
    findClosestForRecommendation: vi.fn(),
    getLowestValidPrice: vi.fn(),
    getLowestValidPriceMap: vi.fn(),
    getCurrentStoreOffersMap: vi.fn(),
  },
}))

vi.mock('./realityGuardService', () => ({
  applyRealityGuard: vi.fn(async (phones: PhoneWithBrand[]) => phones),
}))

type TestPhone = PhoneWithBrand & {
  brand_slug: string
  test_price: number
}

const now = new Date('2026-05-01T09:00:00.000Z')

const brands: Brand[] = [
  brand('apple', 'Apple', 'ios'),
  brand('google', 'Google', 'android'),
  brand('infinix', 'Infinix', 'android'),
  brand('itel', 'Itel', 'android'),
  brand('oppo', 'Oppo', 'android'),
  brand('samsung', 'Samsung', 'android'),
  brand('tecno', 'Tecno', 'android'),
  brand('vivo', 'Vivo', 'android'),
  brand('xiaomi', 'Xiaomi', 'android'),
]

const catalog: TestPhone[] = [
  phone({
    id: 1,
    brand: 'apple',
    name: 'iPhone 16 Pro',
    slug: 'iphone-16-pro',
    os_type: 'ios',
    price: 1_850_000,
    scores: { battery: 8, camera: 10, performance: 10, build: 10, value: 6 },
    ram_gb: 8,
    storage_gb: 256,
    released_year: 2025,
    has_5g: true,
    has_nfc: true,
    gray_market_risk: 'medium',
    local_support_quality: 'fair',
  }),
  phone({
    id: 2,
    brand: 'apple',
    name: 'iPhone 15',
    slug: 'iphone-15',
    os_type: 'ios',
    price: 1_150_000,
    scores: { battery: 7, camera: 9, performance: 9, build: 9, value: 7 },
    ram_gb: 6,
    storage_gb: 128,
    released_year: 2023,
    has_5g: true,
    has_nfc: true,
    gray_market_risk: 'medium',
    local_support_quality: 'fair',
  }),
  phone({
    id: 3,
    brand: 'samsung',
    name: 'Samsung Galaxy S25 Ultra',
    slug: 'samsung-galaxy-s25-ultra',
    os_type: 'android',
    price: 1_900_000,
    scores: { battery: 9, camera: 10, performance: 10, build: 10, value: 7 },
    ram_gb: 12,
    storage_gb: 256,
    released_year: 2025,
    has_5g: true,
    has_nfc: true,
    gray_market_risk: 'low',
    local_support_quality: 'good',
  }),
  phone({
    id: 4,
    brand: 'samsung',
    name: 'Samsung Galaxy A56',
    slug: 'samsung-galaxy-a56',
    os_type: 'android',
    price: 520_000,
    scores: { battery: 8, camera: 8, performance: 8, build: 8, value: 8 },
    ram_gb: 8,
    storage_gb: 256,
    released_year: 2025,
    has_5g: true,
    has_nfc: true,
    gray_market_risk: 'low',
    local_support_quality: 'good',
  }),
  phone({
    id: 5,
    brand: 'samsung',
    name: 'Samsung Galaxy A35',
    slug: 'samsung-galaxy-a35',
    os_type: 'android',
    price: 420_000,
    scores: { battery: 8, camera: 8, performance: 7, build: 8, value: 7 },
    ram_gb: 8,
    storage_gb: 256,
    released_year: 2024,
    has_5g: true,
    has_nfc: true,
    gray_market_risk: 'low',
    local_support_quality: 'good',
  }),
  phone({
    id: 6,
    brand: 'xiaomi',
    name: 'Redmi Note 14',
    slug: 'redmi-note-14',
    os_type: 'android',
    price: 300_000,
    scores: { battery: 8, camera: 7, performance: 7, build: 7, value: 9 },
    ram_gb: 8,
    storage_gb: 256,
    released_year: 2025,
    has_5g: false,
    has_nfc: false,
    gray_market_risk: 'medium',
    local_support_quality: 'fair',
  }),
  phone({
    id: 7,
    brand: 'xiaomi',
    name: 'Redmi 13C',
    slug: 'redmi-13c',
    os_type: 'android',
    price: 190_000,
    scores: { battery: 7, camera: 5, performance: 4, build: 5, value: 7 },
    ram_gb: 4,
    storage_gb: 128,
    released_year: 2023,
    has_5g: false,
    has_nfc: false,
    gray_market_risk: 'medium',
    local_support_quality: 'fair',
  }),
  phone({
    id: 8,
    brand: 'infinix',
    name: 'Infinix GT 30 Pro',
    slug: 'infinix-gt-30-pro',
    os_type: 'android',
    price: 480_000,
    scores: { battery: 8, camera: 6, performance: 9, build: 7, value: 8 },
    ram_gb: 12,
    storage_gb: 256,
    released_year: 2025,
    has_5g: true,
    has_nfc: true,
    gray_market_risk: 'low',
    local_support_quality: 'good',
  }),
  phone({
    id: 9,
    brand: 'tecno',
    name: 'Tecno Camon 40 Pro Plus',
    slug: 'tecno-camon-40-pro-plus',
    os_type: 'android',
    price: 450_000,
    scores: { battery: 8, camera: 8, performance: 7, build: 7, value: 8 },
    ram_gb: 8,
    storage_gb: 256,
    released_year: 2025,
    has_5g: true,
    has_nfc: true,
    gray_market_risk: 'low',
    local_support_quality: 'good',
  }),
  phone({
    id: 10,
    brand: 'oppo',
    name: 'Oppo A5',
    slug: 'oppo-a5',
    os_type: 'android',
    price: 284_000,
    scores: { battery: 8, camera: 6, performance: 6, build: 7, value: 8 },
    ram_gb: 8,
    storage_gb: 128,
    released_year: 2025,
    has_5g: false,
    has_nfc: false,
    gray_market_risk: 'low',
    local_support_quality: 'fair',
  }),
  phone({
    id: 11,
    brand: 'vivo',
    name: 'Vivo Y28',
    slug: 'vivo-y28',
    os_type: 'android',
    price: 390_000,
    scores: { battery: 8, camera: 6, performance: 6, build: 7, value: 7 },
    ram_gb: 8,
    storage_gb: 128,
    released_year: 2024,
    has_5g: false,
    has_nfc: false,
    gray_market_risk: 'low',
    local_support_quality: 'fair',
  }),
  phone({
    id: 12,
    brand: 'vivo',
    name: 'Vivo V40',
    slug: 'vivo-v40',
    os_type: 'android',
    price: 610_000,
    scores: { battery: 8, camera: 9, performance: 7, build: 8, value: 7 },
    ram_gb: 12,
    storage_gb: 256,
    released_year: 2024,
    has_5g: true,
    has_nfc: true,
    gray_market_risk: 'low',
    local_support_quality: 'fair',
  }),
  phone({
    id: 13,
    brand: 'itel',
    name: 'Itel S25 Ultra',
    slug: 'itel-s25-ultra',
    os_type: 'android',
    price: 339_999,
    scores: { battery: 7, camera: 6, performance: 5, build: 6, value: 8 },
    ram_gb: 8,
    storage_gb: 256,
    released_year: 2025,
    has_5g: false,
    has_nfc: true,
    gray_market_risk: 'low',
    local_support_quality: 'fair',
  }),
  phone({
    id: 14,
    brand: 'google',
    name: 'Pixel 10',
    slug: 'pixel-10',
    os_type: 'android',
    price: 1_000_000,
    scores: { battery: 7, camera: 10, performance: 9, build: 8, value: 6 },
    ram_gb: 12,
    storage_gb: 128,
    released_year: 2025,
    has_5g: true,
    has_nfc: true,
    gray_market_risk: 'high',
    local_support_quality: 'poor',
  }),
]

const priceByPhoneId = new Map(catalog.map((item) => [item.id, item.test_price]))
const brandBySlug = new Map(brands.map((item) => [item.slug, item]))

describe('offline Nigerian buyer recommendation evaluation', () => {
  beforeEach(() => {
    vi.clearAllMocks()

    vi.mocked(brandQueries.findAll).mockResolvedValue(brands)
    vi.mocked(brandQueries.findBySlug).mockImplementation(async (slug) => {
      return brandBySlug.get(slug) ?? null
    })

    vi.mocked(phoneQueries.findForRecommendation).mockImplementation(
      async (osType, budgetMax, brandSlug, budgetMin) => {
        return filterCatalog({
          osType,
          budgetMax,
          budgetMin,
          brandSlug,
        })
      }
    )

    vi.mocked(phoneQueries.findClosestForRecommendation).mockImplementation(
      async (osType, budgetFloor, brandSlug, limit = 5) => {
        return filterCatalog({ osType, brandSlug })
          .filter((item) => item.test_price >= budgetFloor)
          .sort((left, right) => left.test_price - right.test_price)
          .slice(0, limit)
      }
    )

    vi.mocked(phoneQueries.getLowestValidPrice).mockImplementation(
      async (phoneId) => priceByPhoneId.get(phoneId) ?? null
    )

    vi.mocked(phoneQueries.getLowestValidPriceMap).mockImplementation(
      async (phoneIds) => {
        const map = new Map<number, number>()
        for (const phoneId of phoneIds) {
          const price = priceByPhoneId.get(phoneId)
          if (typeof price === 'number') {
            map.set(phoneId, price)
          }
        }
        return map
      }
    )

    vi.mocked(phoneQueries.getCurrentStoreOffersMap).mockImplementation(
      async (phoneIds) => {
        const map = new Map()
        for (const phoneId of phoneIds) {
          const price = priceByPhoneId.get(phoneId)
          if (typeof price === 'number') {
            map.set(phoneId, [
              {
                phone_id: phoneId,
                store: 'jumia',
                price_ngn: price,
                url: null,
                in_stock: true,
                scraped_at: now,
              },
            ])
          }
        }
        return map
      }
    )
  })

  it('keeps open-ended premium iPhone requests from being capped to cheap Androids', async () => {
    const result = await getRecommendations(
      preferences({
        brand_preference: 'apple',
        os_type: 'ios',
        budget_max: 10_000_000,
        ranking_mode: 'premium',
        usage_type: 'general',
        is_generic: false,
        priorities: { battery: 7, camera: 10, performance: 10, build: 10 },
      })
    )

    expect(result.recommendations[0]?.brand_name).toBe('Apple')
    expect(result.recommendations[0]?.slug).toBe('iphone-16-pro')
    expect(result.recommendations.every((item) => item.os_type === 'ios')).toBe(
      true
    )
  })

  it('recommends a sensible all-rounder under NGN 350k without leaking over budget', async () => {
    const result = await getRecommendations(
      preferences({
        budget_max: 350_000,
        ranking_mode: 'balanced',
        priorities: { battery: 8, camera: 7, performance: 7, build: 7 },
      })
    )

    expect(result.recommendations[0]?.lowest_price_ngn).toBeLessThanOrEqual(
      350_000
    )
    expect(['redmi-note-14', 'oppo-a5', 'itel-s25-ultra']).toContain(
      result.recommendations[0]?.slug
    )
    expect(result.recommendations.map((item) => item.slug)).not.toContain(
      'samsung-galaxy-a56'
    )
  })

  it('uses camera intent to beat cheap-only value picks under NGN 500k', async () => {
    const result = await getRecommendations(
      preferences({
        budget_max: 500_000,
        usage_type: 'photo',
        ranking_mode: 'best',
        priorities: { battery: 6, camera: 12, performance: 6, build: 8 },
      })
    )

    expect(result.recommendations[0]?.score_camera).toBeGreaterThanOrEqual(8)
    expect(result.recommendations[0]?.slug).not.toBe('redmi-13c')
  })

  it('uses gaming intent to favor performance, RAM, and modern support under NGN 500k', async () => {
    const result = await getRecommendations(
      preferences({
        budget_max: 500_000,
        usage_type: 'gaming',
        ranking_mode: 'best',
        min_ram_gb: 8,
        priorities: { battery: 8, camera: 4, performance: 12, build: 7 },
      })
    )

    expect(result.recommendations[0]?.slug).toBe('infinix-gt-30-pro')
    expect(result.recommendations[0]?.score_performance).toBeGreaterThanOrEqual(
      8
    )
  })

  it('stays inside a requested brand when that brand exists in the catalog', async () => {
    const result = await getRecommendations(
      preferences({
        brand_preference: 'oppo',
        requested_brand_name: 'Oppo',
        budget_max: 400_000,
      })
    )

    expect(result.brand_catalog_gap).toBeUndefined()
    expect(result.recommendations.length).toBeGreaterThan(0)
    expect(result.recommendations.every((item) => item.brand_name === 'Oppo'))
      .toBe(true)
  })

  it('explains unknown brands and falls back to available alternatives', async () => {
    const result = await getRecommendations(
      preferences({
        brand_preference: 'nothing-phone',
        requested_brand_name: 'Nothing',
        budget_max: 500_000,
      })
    )

    expect(result.brand_catalog_gap?.requested_brand).toBe('Nothing')
    expect(result.brand_catalog_gap?.available_brands).toContain('Samsung')
    expect(result.recommendations.length).toBeGreaterThan(0)
  })

  it('surfaces closest brand options when a brand budget is unrealistically low', async () => {
    const result = await getRecommendations(
      preferences({
        brand_preference: 'vivo',
        requested_brand_name: 'Vivo',
        budget_max: 100_000,
      })
    )

    expect(result.recommendation_meta.constraint_mode).toBe(
      'forced_brand_low_budget'
    )
    expect(result.recommendations[0]?.brand_name).toBe('Vivo')
    expect(result.recommendations[0]?.lowest_price_ngn).toBeGreaterThan(100_000)
  })

  it('honors minimum RAM instead of recommending a low-RAM cheap phone', async () => {
    const result = await getRecommendations(
      preferences({
        budget_max: 300_000,
        min_ram_gb: 8,
        ranking_mode: 'value',
        priorities: { battery: 7, camera: 5, performance: 8, build: 6 },
      })
    )

    expect(result.recommendations[0]?.slug).not.toBe('redmi-13c')
    expect(result.recommendations[0]?.slug).toBe('redmi-note-14')
  })
})

function brand(
  slug: string,
  name: string,
  os_type: Brand['os_type']
): Brand {
  return {
    id: brandsSeedId(slug),
    name,
    slug,
    os_type,
    logo_url: null,
    is_active: true,
    created_at: now,
    updated_at: now,
  }
}

function phone(input: {
  id: number
  brand: string
  name: string
  slug: string
  os_type: 'android' | 'ios'
  price: number
  scores: {
    battery: number
    camera: number
    performance: number
    build: number
    value: number
  }
  ram_gb: number
  storage_gb: number
  released_year: number
  has_5g: boolean
  has_nfc: boolean
  gray_market_risk: 'low' | 'medium' | 'high'
  local_support_quality: 'good' | 'fair' | 'poor'
}): TestPhone {
  const brandRecord = brandByInput(input.brand)

  return {
    id: input.id,
    brand_id: brandRecord.id,
    brand_name: brandRecord.name,
    brand_slug: input.brand,
    brand_logo_url: null,
    name: input.name,
    slug: input.slug,
    os_type: input.os_type,
    os_version: null,
    display_size_inches: null,
    display_type: null,
    display_resolution: null,
    refresh_rate_hz: input.slug.includes('13c') ? 90 : 120,
    chipset: null,
    cpu_cores: null,
    cpu_description: null,
    gpu: null,
    ram_gb: input.ram_gb,
    storage_gb: input.storage_gb,
    has_expandable_storage: input.os_type === 'android',
    main_camera_mp: input.scores.camera >= 8 ? 50 : 13,
    camera_setup: null,
    selfie_camera_mp: input.scores.camera >= 8 ? 32 : 8,
    has_4k_video: input.scores.camera >= 8,
    battery_mah: input.os_type === 'ios' ? 3600 : 5000,
    charging_speed_w: input.os_type === 'ios' ? 27 : 45,
    has_wireless_charging: input.os_type === 'ios' || input.price > 900_000,
    build_material: null,
    weight_grams: null,
    has_ip_rating: input.price > 900_000,
    ip_rating: input.price > 900_000 ? 'IP68' : null,
    has_5g: input.has_5g,
    has_nfc: input.has_nfc,
    has_dual_sim: input.os_type === 'android',
    android_updates_years: input.os_type === 'android' ? 4 : null,
    security_updates_years: 5,
    score_battery: input.scores.battery,
    score_camera: input.scores.camera,
    score_performance: input.scores.performance,
    score_build: input.scores.build,
    score_value: input.scores.value,
    gray_market_risk: input.gray_market_risk,
    gray_market_note: null,
    local_support_quality: input.local_support_quality,
    local_support_note: `${brandRecord.name} support context`,
    image_url: null,
    manual_image_url: null,
    manual_image_note: null,
    exclude_from_price_attention: false,
    price_attention_note: null,
    is_active: true,
    is_featured: false,
    showcase_priority: 0,
    released_year: input.released_year,
    source_id: null,
    created_at: now,
    updated_at: now,
    test_price: input.price,
  } as TestPhone & { test_price: number }
}

function brandByInput(slug: string): Brand {
  const match = brands.find((item) => item.slug === slug)
  if (!match) {
    throw new Error(`Missing test brand: ${slug}`)
  }
  return match
}

function brandsSeedId(slug: string): number {
  return slug.split('').reduce((total, char) => total + char.charCodeAt(0), 0)
}

function preferences(
  overrides: Partial<UserPreferences> = {}
): UserPreferences {
  return {
    os_type: 'any',
    brand_preference: 'any',
    budget_max: 10_000_000,
    usage_type: 'general',
    priorities: { battery: 6, camera: 6, performance: 6, build: 6 },
    ranking_mode: 'balanced',
    is_generic: true,
    ...overrides,
  }
}

function filterCatalog({
  osType = 'any',
  budgetMax,
  budgetMin,
  brandSlug,
}: {
  osType?: UserPreferences['os_type']
  budgetMax?: number
  budgetMin?: number
  brandSlug?: string
}): TestPhone[] {
  return catalog.filter((item) => {
    if (osType !== 'any' && item.os_type !== osType) return false
    if (brandSlug && item.brand_slug !== brandSlug) return false
    if (typeof budgetMin === 'number' && item.test_price < budgetMin) {
      return false
    }
    if (typeof budgetMax === 'number' && item.test_price > budgetMax) {
      return false
    }
    return true
  })
}

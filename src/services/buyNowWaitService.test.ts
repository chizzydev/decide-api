import { describe, expect, it } from 'vitest'
import type { EditorialComputationContext, PhoneDetail } from '../types'
import { buyNowWaitService } from './buyNowWaitService'
import { phoneLongevityService } from './phoneLongevityService'
import { repairSupportService } from './repairSupportService'

describe('buyNowWaitService', () => {
  it('does not dismiss a realistic older iPhone when condition and price can still make it sensible', () => {
    const result = buyNowWaitService.getResponse(
      context({
        name: 'iPhone 12',
        slug: 'iphone-12',
        osType: 'ios',
        brandName: 'Apple',
        releasedYear: 2020,
        supportOutlook: 'expired',
        repairOutlook: 'strong',
        pricePosition: 'mid_range',
        grayMarketRisk: 'medium',
      })
    )

    expect(result.verdict.label).toBe('buy_if_needed')
    expect(result.verdict.headline).toBe('Good if this is your budget')
    expect(result.verdict.summary).toContain('newer iPhone is the safer')
    expect(result.reasons.join(' ')).toContain('realistic iPhone tier')
    expect(result.tradeoffs.join(' ')).toContain('Battery health')
  })

  it('tells older iPhone buyers to wait when the tracked price is too rich', () => {
    const result = buyNowWaitService.getResponse(
      context({
        name: 'iPhone 12',
        slug: 'iphone-12',
        osType: 'ios',
        brandName: 'Apple',
        releasedYear: 2020,
        supportOutlook: 'expired',
        repairOutlook: 'strong',
        pricePosition: 'near_high',
        grayMarketRisk: 'medium',
      })
    )

    expect(result.verdict.label).toBe('wait_for_better_price')
    expect(result.verdict.headline).toBe('Wait for a cleaner price')
    expect(result.verdict.summary).toContain('battery, repair, or resale')
  })

  it('still rejects old phones when age, weak repair support, and high market risk stack up', () => {
    const result = buyNowWaitService.getResponse(
      context({
        name: 'Pixel 4',
        slug: 'pixel-4',
        osType: 'android',
        brandName: 'Google',
        releasedYear: 2019,
        supportOutlook: 'expired',
        repairOutlook: 'weak',
        pricePosition: 'mid_range',
        grayMarketRisk: 'high',
      })
    )

    expect(result.verdict.label).toBe('skip')
    expect(result.verdict.tone).toBe('negative')
  })

  it('keeps practical Samsung budget buys in the conversation when local support is decent', () => {
    const result = buyNowWaitService.getResponse(
      context({
        name: 'Samsung Galaxy A32',
        slug: 'samsung-galaxy-a32',
        osType: 'android',
        brandName: 'Samsung',
        releasedYear: 2021,
        supportOutlook: 'expired',
        repairOutlook: 'strong',
        pricePosition: 'mid_range',
        grayMarketRisk: 'low',
      })
    )

    expect(result.verdict.label).toBe('buy_if_needed')
    expect(result.verdict.headline).toBe('Good if it fits your budget')
    expect(result.verdict.summary).toContain('parts')
    expect(result.tradeoffs.join(' ')).toContain('diagnostic')
  })

  it('warns Redmi buyers away from overpaying for aging Android value phones', () => {
    const result = buyNowWaitService.getResponse(
      context({
        name: 'Redmi Note 12',
        slug: 'redmi-note-12',
        osType: 'android',
        brandName: 'Xiaomi',
        releasedYear: 2023,
        supportOutlook: 'limited',
        repairOutlook: 'fair',
        pricePosition: 'near_high',
        grayMarketRisk: 'medium',
      })
    )

    expect(result.verdict.label).toBe('wait_for_better_price')
    expect(result.verdict.headline).toBe('Wait for a cleaner price')
    expect(result.verdict.summary).toContain('newer or safer alternatives')
    expect(result.tradeoffs.join(' ')).toContain('Global ROM')
  })

  it('keeps Apple repair availability separate from iPhone grey-market risk', () => {
    const phone = context({
      name: 'iPhone 12',
      slug: 'iphone-12',
      osType: 'ios',
      brandName: 'Apple',
      releasedYear: 2020,
      supportOutlook: 'expired',
      repairOutlook: 'fair',
      pricePosition: 'near_low',
      grayMarketRisk: 'high',
    }).phone

    expect(repairSupportService.getSignal(phone).outlook).toBe('fair')
  })

  it('does not treat weak official Apple support metadata as weak used-market repairability', () => {
    const phone = {
      ...context({
        name: 'iPhone 12',
        slug: 'iphone-12',
        osType: 'ios',
        brandName: 'Apple',
        releasedYear: 2020,
        supportOutlook: 'limited',
        repairOutlook: 'weak',
        pricePosition: 'near_low',
        grayMarketRisk: 'medium',
      }).phone,
      local_support_quality: 'poor' as const,
    }

    expect(repairSupportService.getSignal(phone).outlook).toBe('strong')
  })

  it('estimates iPhone support runway when catalog rows do not carry explicit support years', () => {
    const phone = {
      ...context({
        name: 'iPhone 12',
        slug: 'iphone-12',
        osType: 'ios',
        brandName: 'Apple',
        releasedYear: 2020,
        supportOutlook: 'unknown',
        repairOutlook: 'fair',
        pricePosition: 'near_low',
        grayMarketRisk: 'medium',
      }).phone,
      security_updates_years: null,
      android_updates_years: null,
    }

    const signal = phoneLongevityService.getSignal(phone)

    expect(signal.support_outlook).toBe('limited')
    expect(signal.summary).toContain('condition and price')
  })
})

const context = (input: {
  name: string
  slug: string
  osType: 'ios' | 'android'
  brandName: string
  releasedYear: number
  supportOutlook: EditorialComputationContext['longevity_signal']['support_outlook']
  repairOutlook: EditorialComputationContext['repair_support_signal']['outlook']
  pricePosition: EditorialComputationContext['price_signal']['price_position']
  grayMarketRisk: PhoneDetail['gray_market_risk']
}): EditorialComputationContext => {
  const phone = {
    id: 1,
    brand_id: 1,
    brand_name: input.brandName,
    brand_logo_url: null,
    name: input.name,
    slug: input.slug,
    os_type: input.osType,
    os_version: null,
    display_size_inches: null,
    display_type: null,
    display_resolution: null,
    refresh_rate_hz: null,
    chipset: null,
    cpu_cores: null,
    cpu_description: null,
    gpu: null,
    ram_gb: null,
    storage_gb: null,
    has_expandable_storage: false,
    main_camera_mp: null,
    camera_setup: null,
    selfie_camera_mp: null,
    has_4k_video: true,
    battery_mah: null,
    charging_speed_w: null,
    has_wireless_charging: input.osType === 'ios',
    build_material: null,
    weight_grams: null,
    has_ip_rating: input.osType === 'ios',
    ip_rating: input.osType === 'ios' ? 'IP68' : null,
    has_5g: input.osType === 'ios',
    has_nfc: true,
    has_dual_sim: input.osType === 'android',
    android_updates_years: input.osType === 'android' ? 3 : null,
    security_updates_years: 5,
    score_battery: 7,
    score_camera: 8,
    score_performance: 8,
    score_build: 8,
    score_value: 7,
    gray_market_risk: input.grayMarketRisk,
    gray_market_note: null,
    local_support_quality: input.repairOutlook === 'weak' ? 'poor' : 'fair',
    local_support_note: null,
    image_url: null,
    manual_image_url: null,
    manual_image_note: null,
    exclude_from_price_attention: false,
    price_attention_note: null,
    is_active: true,
    is_featured: false,
    showcase_priority: 0,
    released_year: input.releasedYear,
    source_id: null,
    created_at: new Date('2026-01-01T00:00:00.000Z'),
    updated_at: new Date('2026-01-01T00:00:00.000Z'),
    prices: [],
    tags: [],
  } satisfies PhoneDetail

  return {
    phone,
    price_signal: {
      current_best_price_ngn: 420000,
      historical_low_price_ngn: 400000,
      historical_high_price_ngn: 520000,
      price_position: input.pricePosition,
      tracked_days: 180,
      tracked_store_count: 2,
      recent_drop_count: 0,
      strongest_recent_drop_ngn: null,
      strongest_recent_drop_percent: null,
      freshest_scraped_at: new Date('2026-01-01T00:00:00.000Z'),
      summary: 'Tracked price summary.',
    },
    longevity_signal: {
      years_since_release: 2026 - input.releasedYear,
      estimated_years_of_support_left: 0,
      support_outlook: input.supportOutlook,
      summary: 'Longevity summary.',
    },
    repair_support_signal: {
      outlook: input.repairOutlook,
      summary: 'Repair summary.',
    },
    resale_value_signal: {
      outlook: input.osType === 'ios' ? 'fair' : 'weak',
      summary: 'Resale summary.',
    },
  }
}

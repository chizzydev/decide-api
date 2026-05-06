import { describe, it, expect } from 'vitest'
import { formatLookupPresentation } from './formatLookupPresentation'
import { PhoneDetail } from '../../types'

const mockPhone: PhoneDetail = {
  id: 1,
  brand_id: 1,
  name: 'iPhone 13 Pro',
  slug: 'iphone-13-pro',
  os_type: 'ios',
  os_version: 'iOS 17',
  display_size_inches: 6.1,
  display_type: 'Super Retina XDR OLED',
  display_resolution: '1170 x 2532',
  refresh_rate_hz: 120,
  chipset: 'Apple A15 Bionic',
  cpu_cores: 6,
  cpu_description: 'Hexa-core',
  gpu: 'Apple GPU',
  ram_gb: 6,
  storage_gb: 128,
  has_expandable_storage: false,
  main_camera_mp: 12,
  camera_setup: 'Triple camera',
  selfie_camera_mp: 12,
  has_4k_video: true,
  battery_mah: 3095,
  charging_speed_w: 20,
  has_wireless_charging: true,
  build_material: 'Glass and stainless steel',
  weight_grams: 204,
  has_ip_rating: true,
  ip_rating: 'IP68',
  has_5g: true,
  has_nfc: true,
  has_dual_sim: true,
  android_updates_years: null,
  security_updates_years: null,
  score_battery: 8,
  score_camera: 9,
  score_performance: 9,
  score_build: 9,
  score_value: 6,
  gray_market_risk: 'low',
  gray_market_note: null,
  local_support_quality: 'good',
  local_support_note: null,
  image_url: '/images/phones/iphone-13-pro.jpg',
  manual_image_url: null,
  manual_image_note: null,
  is_active: true,
  is_featured: true,
  exclude_from_price_attention: false,
  price_attention_note: null,
  showcase_priority: 80,
  released_year: 2021,
  source_id: null,
  created_at: new Date(),
  updated_at: new Date(),
  brand_name: 'Apple',
  brand_logo_url: null,
  prices: [
    {
      id: 1,
      phone_id: 1,
      store: 'slot',
      price_ngn: 850000,
      url: 'https://example.com',
      in_stock: true,
      scraped_at: new Date(),
    },
  ],
  tags: ['Flagship', 'Premium'],
}

describe('formatLookupPresentation', () => {
  it('returns a standardized lookup presentation', () => {
    const result = formatLookupPresentation(mockPhone)

    expect(result.mode).toBe('lookup')
    expect(result.title).toBe('iPhone 13 Pro')
    expect(result.summary).toContain('available from')
    expect(result.primary_phone?.slug).toBe('iphone-13-pro')
    expect(result.actions.length).toBeGreaterThan(0)
  })
})

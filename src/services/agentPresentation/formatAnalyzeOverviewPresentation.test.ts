import { describe, it, expect } from 'vitest'
import { formatAnalyzeOverviewPresentation } from './formatAnalyzeOverviewPresentation'
import { PhoneDetail } from '../../types'

const mockPhone: PhoneDetail = {
  id: 2,
  brand_id: 2,
  name: 'Redmi Note 13',
  slug: 'redmi-note-13',
  os_type: 'android',
  os_version: 'Android 14',
  display_size_inches: 6.67,
  display_type: 'AMOLED',
  display_resolution: '1080 x 2400',
  refresh_rate_hz: 120,
  chipset: 'Snapdragon 685',
  cpu_cores: 8,
  cpu_description: 'Octa-core',
  gpu: 'Adreno',
  ram_gb: 8,
  storage_gb: 256,
  has_expandable_storage: true,
  main_camera_mp: 108,
  camera_setup: 'Triple camera',
  selfie_camera_mp: 16,
  has_4k_video: false,
  battery_mah: 5000,
  charging_speed_w: 33,
  has_wireless_charging: false,
  build_material: 'Plastic',
  weight_grams: 188,
  has_ip_rating: false,
  ip_rating: null,
  has_5g: false,
  has_nfc: true,
  has_dual_sim: true,
  android_updates_years: 3,
  security_updates_years: 4,
  score_battery: 8,
  score_camera: 8,
  score_performance: 7,
  score_build: 6,
  score_value: 8,
  gray_market_risk: 'low',
  gray_market_note: 'Common in local market',
  local_support_quality: 'fair',
  local_support_note: 'Repairs are generally available',
  image_url: '/images/phones/redmi-note-13.jpg',
  manual_image_url: null,
  manual_image_note: null,
  is_active: true,
  is_featured: false,
  exclude_from_price_attention: false,
  price_attention_note: null,
  showcase_priority: 0,
  released_year: 2024,
  source_id: null,
  created_at: new Date(),
  updated_at: new Date(),
  brand_name: 'Xiaomi',
  brand_logo_url: null,
  prices: [
    {
      id: 2,
      phone_id: 2,
      store: 'jumia',
      price_ngn: 285000,
      url: 'https://example.com',
      in_stock: true,
      scraped_at: new Date(),
    },
  ],
  tags: ['Value Pick'],
}

describe('formatAnalyzeOverviewPresentation', () => {
  it('returns a genuine overview presentation', () => {
    const result = formatAnalyzeOverviewPresentation(mockPhone)

    expect(result.mode).toBe('analyze')
    expect(result.title).toContain('overview')
    expect(result.summary).toContain('overview focuses on the phone itself')
    expect(result.breakdown).toBeTruthy()
    expect(result.reasons.length).toBeGreaterThan(0)
  })
})

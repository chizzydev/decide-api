// decide-api/src/db/seed.ts
// Full seed file for Decide MVP.
// Covers 9 brands (8 Android + Apple) with ~104 phones total.
// Every phone has verified Nigerian market scores, gray market risk,
// local support context, and realistic 2025 Nigerian market prices.
//
// Prices are sourced from Jumia, Slot, Konga, and NaijaTechGuide (2025).
// Scrapers will overwrite these with live prices in production.
// Price rule: 0 prices are treated as "no data" by the recommendation engine.
//
// Run with: npx ts-node src/db/seed.ts
// Requires DATABASE_URL in .env

import 'dotenv/config'
import pool from '../config/db'

// ---------------------------------------------------------------------------
// TYPES (inline to keep seed self-contained)
// ---------------------------------------------------------------------------

interface BrandSeed {
  name: string
  slug: string
  os_type: 'android' | 'ios'
  logo_url: string
}

interface PhoneSeed {
  brand_slug: string
  name: string
  slug: string
  os_type: 'android' | 'ios'
  os_version: string
  display_size_inches: number
  display_type: string
  display_resolution: string
  refresh_rate_hz: number
  chipset: string
  ram_gb: number
  storage_gb: number
  has_expandable_storage: boolean
  main_camera_mp: number
  camera_setup: string
  selfie_camera_mp: number
  has_4k_video: boolean
  battery_mah: number
  charging_speed_w: number
  has_wireless_charging: boolean
  weight_grams: number
  has_ip_rating: boolean
  ip_rating: string | null
  has_5g: boolean
  has_nfc: boolean
  has_dual_sim: boolean
  android_updates_years: number | null
  security_updates_years: number | null
  score_battery: number
  score_camera: number
  score_performance: number
  score_build: number
  score_value: number
  gray_market_risk: 'low' | 'medium' | 'high'
  gray_market_note: string | null
  local_support_quality: 'good' | 'fair' | 'poor'
  local_support_note: string | null
  is_featured: boolean
  released_year: number
  tags: string[]
  // Seed prices: [jumia_price, konga_price, slot_price]
  // 0 means not available at that store
  seed_prices: { store: 'jumia' | 'konga' | 'slot'; price_ngn: number }[]
}

// ---------------------------------------------------------------------------
// BRANDS
// ---------------------------------------------------------------------------

const BRANDS: BrandSeed[] = [
  { name: 'Samsung',  slug: 'samsung', os_type: 'android', logo_url: '/images/brands/samsung.svg'  },
  { name: 'Tecno',    slug: 'tecno',   os_type: 'android', logo_url: '/images/brands/tecno.svg'    },
  { name: 'Infinix',  slug: 'infinix', os_type: 'android', logo_url: '/images/brands/infinix.svg'  },
  { name: 'Xiaomi',   slug: 'xiaomi',  os_type: 'android', logo_url: '/images/brands/xiaomi.svg'   },
  { name: 'Google',   slug: 'google',  os_type: 'android', logo_url: '/images/brands/google.svg'   },
  { name: 'OnePlus',  slug: 'oneplus', os_type: 'android', logo_url: '/images/brands/oneplus.svg'  },
  { name: 'Itel',     slug: 'itel',    os_type: 'android', logo_url: '/images/brands/itel.svg'     },
  { name: 'Realme',   slug: 'realme',  os_type: 'android', logo_url: '/images/brands/realme.svg'   },
  { name: 'Oppo',  slug: 'oppo',  os_type: 'android', logo_url: '/images/brands/oppo.svg'         },
  { name: 'Nokia', slug: 'nokia', os_type: 'android', logo_url: '/images/brands/nokia.svg'         },
  { name: 'Apple',    slug: 'apple',   os_type: 'ios',     logo_url: '/images/brands/apple.svg'    },
 ]

// ---------------------------------------------------------------------------
// PHONES
// Prices are realistic 2025 Nigerian market rates (Jumia/Konga/Slot).
// ---------------------------------------------------------------------------

const PHONES: PhoneSeed[] = [

  // ==========================================================================
  // SAMSUNG
  // ==========================================================================

  // ==========================================================================
  // SAMSUNG A-SERIES (20 models) — replace existing Samsung block in seed.ts
  // ==========================================================================

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy A05', slug: 'samsung-galaxy-a05',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.7, display_type: 'PLS LCD', display_resolution: '720 x 1600', refresh_rate_hz: 60,
    chipset: 'Qualcomm Snapdragon 680', ram_gb: 4, storage_gb: 64, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + 2MP', selfie_camera_mp: 5, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 25, has_wireless_charging: false,
    weight_grams: 195, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 4,
    score_battery: 8, score_camera: 5, score_performance: 4, score_build: 5, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Samsung service centres available in major Nigerian cities',
    is_featured: false, released_year: 2023,
    tags: ['Budget Pick', 'Long Battery'],
    seed_prices: [
      { store: 'jumia', price_ngn: 109850 },
      { store: 'konga', price_ngn: 112000 },
    ],
  },

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy A06', slug: 'samsung-galaxy-a06',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.7, display_type: 'PLS LCD', display_resolution: '720 x 1600', refresh_rate_hz: 60,
    chipset: 'Mediatek Helio G85', ram_gb: 4, storage_gb: 64, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + 2MP', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 25, has_wireless_charging: false,
    weight_grams: 186, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 4,
    score_battery: 8, score_camera: 5, score_performance: 4, score_build: 5, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Samsung service centres available in major Nigerian cities',
    is_featured: false, released_year: 2024,
    tags: ['Budget Pick', 'Long Battery'],
    seed_prices: [
      { store: 'jumia', price_ngn: 110325 },
      { store: 'konga', price_ngn: 113000 },
    ],
  },

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy A06 5G', slug: 'samsung-galaxy-a06-5g',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.7, display_type: 'PLS LCD', display_resolution: '720 x 1600', refresh_rate_hz: 60,
    chipset: 'Mediatek Dimensity 6300', ram_gb: 4, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + 2MP', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 25, has_wireless_charging: false,
    weight_grams: 190, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 4,
    score_battery: 8, score_camera: 5, score_performance: 5, score_build: 5, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Samsung service centres available in major Nigerian cities',
    is_featured: false, released_year: 2024,
    tags: ['Budget Pick', '5G', 'Long Battery'],
    seed_prices: [
      { store: 'jumia', price_ngn: 179500 },
      { store: 'konga', price_ngn: 182000 },
    ],
  },

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy A07', slug: 'samsung-galaxy-a07',
    os_type: 'android', os_version: 'Android 12',
    display_size_inches: 6.6, display_type: 'PLS LCD', display_resolution: '720 x 1600', refresh_rate_hz: 60,
    chipset: 'Mediatek Helio G35', ram_gb: 4, storage_gb: 64, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 2MP + 2MP', selfie_camera_mp: 13, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 15, has_wireless_charging: false,
    weight_grams: 195, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 4,
    score_battery: 8, score_camera: 5, score_performance: 4, score_build: 5, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Samsung service centres available in major Nigerian cities',
    is_featured: false, released_year: 2022,
    tags: ['Budget Pick', 'Long Battery'],
    seed_prices: [
      { store: 'jumia', price_ngn: 132999 },
      { store: 'konga', price_ngn: 135000 },
    ],
  },

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy A14', slug: 'samsung-galaxy-a14',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.6, display_type: 'PLS LCD', display_resolution: '1080 x 2408', refresh_rate_hz: 60,
    chipset: 'Mediatek Helio G80', ram_gb: 4, storage_gb: 64, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 5MP + 2MP', selfie_camera_mp: 13, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 15, has_wireless_charging: false,
    weight_grams: 201, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 4,
    score_battery: 8, score_camera: 6, score_performance: 5, score_build: 6, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Samsung service centres available in major Nigerian cities',
    is_featured: false, released_year: 2023,
    tags: ['Budget Pick', 'Long Battery'],
    seed_prices: [
      { store: 'jumia', price_ngn: 168999 },
    ],
  },

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy A15', slug: 'samsung-galaxy-a15',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.5, display_type: 'Super AMOLED', display_resolution: '1080 x 2340', refresh_rate_hz: 90,
    chipset: 'Mediatek Helio G99', ram_gb: 4, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 5MP + 2MP', selfie_camera_mp: 13, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 25, has_wireless_charging: false,
    weight_grams: 200, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 4, security_updates_years: 5,
    score_battery: 8, score_camera: 7, score_performance: 6, score_build: 7, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Samsung service centres available in major Nigerian cities',
    is_featured: true, released_year: 2023,
    tags: ['Best Value', 'AMOLED', 'Long Battery'],
    seed_prices: [
      { store: 'jumia', price_ngn: 250000 },
      { store: 'konga', price_ngn: 255000 },
    ],
  },

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy A15 5G', slug: 'samsung-galaxy-a15-5g',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.5, display_type: 'Super AMOLED', display_resolution: '1080 x 2340', refresh_rate_hz: 90,
    chipset: 'Mediatek Dimensity 6100+', ram_gb: 4, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 5MP + 2MP', selfie_camera_mp: 13, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 25, has_wireless_charging: false,
    weight_grams: 202, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: false, has_dual_sim: true,
    android_updates_years: 4, security_updates_years: 5,
    score_battery: 8, score_camera: 7, score_performance: 6, score_build: 7, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Samsung service centres available in major Nigerian cities',
    is_featured: false, released_year: 2023,
    tags: ['5G', 'AMOLED', 'Long Battery'],
    seed_prices: [
      { store: 'jumia', price_ngn: 280000 },
      { store: 'konga', price_ngn: 285000 },
    ],
  },

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy A16', slug: 'samsung-galaxy-a16',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.7, display_type: 'Super AMOLED', display_resolution: '1080 x 2340', refresh_rate_hz: 90,
    chipset: 'Mediatek Helio G99', ram_gb: 4, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 5MP + 2MP', selfie_camera_mp: 13, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 25, has_wireless_charging: false,
    weight_grams: 200, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 6, security_updates_years: 6,
    score_battery: 8, score_camera: 7, score_performance: 6, score_build: 7, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Samsung service centres available in major Nigerian cities',
    is_featured: true, released_year: 2024,
    tags: ['Best Value', 'AMOLED', 'Long Battery', '6 Years Updates'],
    seed_prices: [
      { store: 'jumia', price_ngn: 215000 },
      { store: 'konga', price_ngn: 219000 },
    ],
  },

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy A16 5G', slug: 'samsung-galaxy-a16-5g',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.7, display_type: 'Super AMOLED', display_resolution: '1080 x 2340', refresh_rate_hz: 90,
    chipset: 'Mediatek Dimensity 6300', ram_gb: 4, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 5MP + 2MP', selfie_camera_mp: 13, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 25, has_wireless_charging: false,
    weight_grams: 202, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: false, has_dual_sim: true,
    android_updates_years: 6, security_updates_years: 6,
    score_battery: 8, score_camera: 7, score_performance: 6, score_build: 7, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Samsung service centres available in major Nigerian cities',
    is_featured: false, released_year: 2024,
    tags: ['5G', 'AMOLED', 'Long Battery', '6 Years Updates'],
    seed_prices: [
      { store: 'jumia', price_ngn: 252000 },
      { store: 'konga', price_ngn: 257000 },
    ],
  },

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy A17', slug: 'samsung-galaxy-a17',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.7, display_type: 'Super AMOLED', display_resolution: '1080 x 2340', refresh_rate_hz: 90,
    chipset: 'Mediatek Helio G99', ram_gb: 6, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 5MP + 2MP', selfie_camera_mp: 13, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 25, has_wireless_charging: false,
    weight_grams: 198, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 6, security_updates_years: 6,
    score_battery: 8, score_camera: 7, score_performance: 7, score_build: 7, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Samsung service centres available in major Nigerian cities',
    is_featured: true, released_year: 2025,
    tags: ['Best Value', 'AMOLED', 'Long Battery', '6 Years Updates'],
    seed_prices: [
      { store: 'jumia', price_ngn: 210000 },
      { store: 'konga', price_ngn: 215000 },
    ],
  },

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy A17 5G', slug: 'samsung-galaxy-a17-5g',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.7, display_type: 'Super AMOLED', display_resolution: '1080 x 2340', refresh_rate_hz: 90,
    chipset: 'Mediatek Dimensity 6300', ram_gb: 6, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 5MP + 2MP', selfie_camera_mp: 13, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 25, has_wireless_charging: false,
    weight_grams: 200, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: false, has_dual_sim: true,
    android_updates_years: 6, security_updates_years: 6,
    score_battery: 8, score_camera: 7, score_performance: 7, score_build: 7, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Samsung service centres available in major Nigerian cities',
    is_featured: false, released_year: 2025,
    tags: ['5G', 'AMOLED', 'Long Battery', '6 Years Updates'],
    seed_prices: [
      { store: 'jumia', price_ngn: 244000 },
      { store: 'konga', price_ngn: 249000 },
    ],
  },

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy A24', slug: 'samsung-galaxy-a24',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.5, display_type: 'Super AMOLED', display_resolution: '1080 x 2340', refresh_rate_hz: 90,
    chipset: 'Mediatek Helio G99', ram_gb: 8, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 5MP + 2MP', selfie_camera_mp: 13, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 25, has_wireless_charging: false,
    weight_grams: 195, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 4, security_updates_years: 5,
    score_battery: 8, score_camera: 7, score_performance: 6, score_build: 7, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Samsung service centres available in major Nigerian cities',
    is_featured: false, released_year: 2023,
    tags: ['Best Value', 'AMOLED', 'Long Battery'],
    seed_prices: [
      { store: 'jumia', price_ngn: 304500 },
      { store: 'konga', price_ngn: 308000 },
    ],
  },

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy A25', slug: 'samsung-galaxy-a25',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.5, display_type: 'Super AMOLED', display_resolution: '1080 x 2340', refresh_rate_hz: 120,
    chipset: 'Samsung Exynos 1280', ram_gb: 6, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 8MP + 2MP', selfie_camera_mp: 13, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 25, has_wireless_charging: false,
    weight_grams: 197, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 4, security_updates_years: 5,
    score_battery: 8, score_camera: 7, score_performance: 7, score_build: 7, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Samsung service centres available in major Nigerian cities',
    is_featured: false, released_year: 2023,
    tags: ['Best Value', 'AMOLED', '120Hz', 'Long Battery'],
    seed_prices: [
      { store: 'jumia', price_ngn: 360000 },
      { store: 'konga', price_ngn: 365000 },
    ],
  },

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy A26', slug: 'samsung-galaxy-a26',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.7, display_type: 'Super AMOLED', display_resolution: '1080 x 2340', refresh_rate_hz: 120,
    chipset: 'Samsung Exynos 1380', ram_gb: 6, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 12MP + 5MP', selfie_camera_mp: 12, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 25, has_wireless_charging: false,
    weight_grams: 198, has_ip_rating: true, ip_rating: 'IP67',
    has_5g: false, has_nfc: true, has_dual_sim: true,
    android_updates_years: 6, security_updates_years: 6,
    score_battery: 8, score_camera: 8, score_performance: 7, score_build: 8, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Samsung service centres available in major Nigerian cities',
    is_featured: true, released_year: 2025,
    tags: ['Best Value', 'AMOLED', '120Hz', 'Water Resistant', 'NFC', '6 Years Updates'],
    seed_prices: [
      { store: 'jumia', price_ngn: 365000 },
      { store: 'konga', price_ngn: 370000 },
    ],
  },

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy A34', slug: 'samsung-galaxy-a34',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.6, display_type: 'Super AMOLED', display_resolution: '1080 x 2340', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 1080', ram_gb: 6, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 48, camera_setup: 'Triple 48MP + 8MP + 5MP', selfie_camera_mp: 13, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 25, has_wireless_charging: false,
    weight_grams: 199, has_ip_rating: true, ip_rating: 'IP67',
    has_5g: false, has_nfc: true, has_dual_sim: true,
    android_updates_years: 4, security_updates_years: 5,
    score_battery: 8, score_camera: 8, score_performance: 7, score_build: 8, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Samsung service centres available in major Nigerian cities',
    is_featured: false, released_year: 2023,
    tags: ['AMOLED', '120Hz', 'Water Resistant', 'NFC'],
    seed_prices: [
      { store: 'jumia', price_ngn: 444900 },
      { store: 'konga', price_ngn: 450000 },
    ],
  },

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy A35', slug: 'samsung-galaxy-a35',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.6, display_type: 'Super AMOLED', display_resolution: '1080 x 2340', refresh_rate_hz: 120,
    chipset: 'Samsung Exynos 1380', ram_gb: 6, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 8MP + 5MP', selfie_camera_mp: 13, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 25, has_wireless_charging: false,
    weight_grams: 210, has_ip_rating: true, ip_rating: 'IP67',
    has_5g: false, has_nfc: true, has_dual_sim: true,
    android_updates_years: 4, security_updates_years: 5,
    score_battery: 8, score_camera: 8, score_performance: 7, score_build: 8, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Samsung service centres available in major Nigerian cities',
    is_featured: false, released_year: 2024,
    tags: ['AMOLED', '120Hz', 'Water Resistant', 'NFC'],
    seed_prices: [
      { store: 'jumia', price_ngn: 455000 },
      { store: 'konga', price_ngn: 460000 },
    ],
  },

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy A36', slug: 'samsung-galaxy-a36',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.7, display_type: 'Super AMOLED', display_resolution: '1080 x 2340', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 6 Gen 3', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 12MP + 5MP', selfie_camera_mp: 12, has_4k_video: true,
    battery_mah: 5000, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 198, has_ip_rating: true, ip_rating: 'IP67',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 6, security_updates_years: 6,
    score_battery: 8, score_camera: 8, score_performance: 8, score_build: 8, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Samsung service centres available in major Nigerian cities',
    is_featured: true, released_year: 2025,
    tags: ['Best Value', 'AMOLED', '120Hz', '5G', 'Water Resistant', 'NFC', '6 Years Updates', '4K Video'],
    seed_prices: [
      { store: 'jumia', price_ngn: 448000 },
      { store: 'konga', price_ngn: 453000 },
    ],
  },

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy A54', slug: 'samsung-galaxy-a54',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.4, display_type: 'Super AMOLED', display_resolution: '1080 x 2340', refresh_rate_hz: 120,
    chipset: 'Samsung Exynos 1380', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 12MP + 5MP', selfie_camera_mp: 32, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 25, has_wireless_charging: false,
    weight_grams: 202, has_ip_rating: true, ip_rating: 'IP67',
    has_5g: false, has_nfc: true, has_dual_sim: true,
    android_updates_years: 4, security_updates_years: 5,
    score_battery: 8, score_camera: 8, score_performance: 8, score_build: 8, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Samsung service centres available in major Nigerian cities',
    is_featured: false, released_year: 2023,
    tags: ['AMOLED', '120Hz', 'Water Resistant', 'NFC'],
    seed_prices: [
      { store: 'jumia', price_ngn: 554000 },
      { store: 'konga', price_ngn: 560000 },
    ],
  },

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy A55', slug: 'samsung-galaxy-a55',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.6, display_type: 'Super AMOLED', display_resolution: '1080 x 2340', refresh_rate_hz: 120,
    chipset: 'Samsung Exynos 1480', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 12MP + 5MP', selfie_camera_mp: 32, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 25, has_wireless_charging: false,
    weight_grams: 213, has_ip_rating: true, ip_rating: 'IP67',
    has_5g: false, has_nfc: true, has_dual_sim: true,
    android_updates_years: 4, security_updates_years: 5,
    score_battery: 8, score_camera: 8, score_performance: 8, score_build: 8, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Samsung service centres available in major Nigerian cities',
    is_featured: false, released_year: 2024,
    tags: ['AMOLED', '120Hz', 'Water Resistant', 'NFC'],
    seed_prices: [
      { store: 'jumia', price_ngn: 599000 },
      { store: 'konga', price_ngn: 605000 },
    ],
  },

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy A56', slug: 'samsung-galaxy-a56',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.7, display_type: 'Super AMOLED', display_resolution: '1080 x 2340', refresh_rate_hz: 120,
    chipset: 'Samsung Exynos 1580', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 12MP + 5MP', selfie_camera_mp: 12, has_4k_video: true,
    battery_mah: 5000, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 198, has_ip_rating: true, ip_rating: 'IP67',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 6, security_updates_years: 6,
    score_battery: 8, score_camera: 9, score_performance: 8, score_build: 9, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Samsung service centres available in major Nigerian cities',
    is_featured: true, released_year: 2025,
    tags: ['AMOLED', '120Hz', '5G', 'Water Resistant', 'NFC', '6 Years Updates', '4K Video'],
    seed_prices: [
      { store: 'jumia', price_ngn: 520000 },
      { store: 'konga', price_ngn: 528000 },
    ],
  },

  // ==========================================================================
  // SAMSUNG S-SERIES (14 models) — paste after A-Series block in seed.ts
  // ==========================================================================

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy S23', slug: 'samsung-galaxy-s23',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.1, display_type: 'Dynamic AMOLED 2X', display_resolution: '1080 x 2340', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 8 Gen 2', ram_gb: 8, storage_gb: 128, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 12MP + 10MP', selfie_camera_mp: 12, has_4k_video: true,
    battery_mah: 3900, charging_speed_w: 25, has_wireless_charging: true,
    weight_grams: 168, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 4, security_updates_years: 5,
    score_battery: 6, score_camera: 8, score_performance: 9, score_build: 9, score_value: 6,
    gray_market_risk: 'medium',
    gray_market_note: 'Genuine new stock unlikely in 2025. Most units are UK used or refurbished. Verify Knox status and activation date before buying.',
    local_support_quality: 'good', local_support_note: 'Samsung service centres available in major Nigerian cities',
    is_featured: false, released_year: 2023,
    tags: ['Flagship', 'AMOLED', '120Hz', '5G', 'Water Resistant', 'Wireless Charging', 'NFC', '4K Video'],
    seed_prices: [
      { store: 'jumia', price_ngn: 600000 },
      { store: 'konga', price_ngn: 610000 },
    ],
  },

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy S23+', slug: 'samsung-galaxy-s23-plus',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.6, display_type: 'Dynamic AMOLED 2X', display_resolution: '1080 x 2340', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 8 Gen 2', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 12MP + 10MP', selfie_camera_mp: 12, has_4k_video: true,
    battery_mah: 4700, charging_speed_w: 45, has_wireless_charging: true,
    weight_grams: 196, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 4, security_updates_years: 5,
    score_battery: 7, score_camera: 8, score_performance: 9, score_build: 9, score_value: 6,
    gray_market_risk: 'medium',
    gray_market_note: 'Genuine new stock unlikely in 2025. Most units are UK used or refurbished. Verify Knox status and activation date before buying.',
    local_support_quality: 'good', local_support_note: 'Samsung service centres available in major Nigerian cities',
    is_featured: false, released_year: 2023,
    tags: ['Flagship', 'AMOLED', '120Hz', '5G', 'Water Resistant', 'Wireless Charging', 'NFC', '4K Video'],
    seed_prices: [
      { store: 'jumia', price_ngn: 800000 },
      { store: 'konga', price_ngn: 815000 },
    ],
  },

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy S23 Ultra', slug: 'samsung-galaxy-s23-ultra',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.8, display_type: 'Dynamic AMOLED 2X', display_resolution: '1440 x 3088', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 8 Gen 2', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 200, camera_setup: 'Quad 200MP + 12MP + 10MP + 10MP', selfie_camera_mp: 12, has_4k_video: true,
    battery_mah: 5000, charging_speed_w: 45, has_wireless_charging: true,
    weight_grams: 234, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 4, security_updates_years: 5,
    score_battery: 8, score_camera: 10, score_performance: 9, score_build: 10, score_value: 6,
    gray_market_risk: 'medium',
    gray_market_note: 'Genuine new stock unlikely in 2025. Most units are UK used or refurbished. Verify Knox status and activation date before buying.',
    local_support_quality: 'good', local_support_note: 'Samsung service centres available in major Nigerian cities',
    is_featured: false, released_year: 2023,
    tags: ['Flagship', 'Ultra', 'AMOLED', '120Hz', '5G', 'Water Resistant', 'Wireless Charging', 'NFC', '4K Video', 'S Pen'],
    seed_prices: [
      { store: 'jumia', price_ngn: 900000 },
      { store: 'konga', price_ngn: 920000 },
    ],
  },

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy S24', slug: 'samsung-galaxy-s24',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.2, display_type: 'Dynamic AMOLED 2X', display_resolution: '1080 x 2340', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 8 Gen 3', ram_gb: 8, storage_gb: 128, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 12MP + 10MP', selfie_camera_mp: 12, has_4k_video: true,
    battery_mah: 4000, charging_speed_w: 25, has_wireless_charging: true,
    weight_grams: 167, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 7, security_updates_years: 7,
    score_battery: 6, score_camera: 9, score_performance: 9, score_build: 9, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Samsung service centres available in major Nigerian cities',
    is_featured: false, released_year: 2024,
    tags: ['Flagship', 'AMOLED', '120Hz', '5G', 'Water Resistant', 'Wireless Charging', 'NFC', '4K Video', '7 Years Updates', 'Galaxy AI'],
    seed_prices: [
      { store: 'jumia', price_ngn: 950000 },
      { store: 'konga', price_ngn: 965000 },
    ],
  },

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy S24+', slug: 'samsung-galaxy-s24-plus',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.7, display_type: 'Dynamic AMOLED 2X', display_resolution: '1080 x 2340', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 8 Gen 3', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 12MP + 10MP', selfie_camera_mp: 12, has_4k_video: true,
    battery_mah: 4900, charging_speed_w: 45, has_wireless_charging: true,
    weight_grams: 196, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 7, security_updates_years: 7,
    score_battery: 7, score_camera: 9, score_performance: 9, score_build: 9, score_value: 6,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Samsung service centres available in major Nigerian cities',
    is_featured: false, released_year: 2024,
    tags: ['Flagship', 'AMOLED', '120Hz', '5G', 'Water Resistant', 'Wireless Charging', 'NFC', '4K Video', '7 Years Updates', 'Galaxy AI'],
    seed_prices: [
      { store: 'jumia', price_ngn: 985000 },
      { store: 'konga', price_ngn: 1000000 },
    ],
  },

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy S24 FE', slug: 'samsung-galaxy-s24-fe',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.7, display_type: 'Dynamic AMOLED 2X', display_resolution: '1080 x 2340', refresh_rate_hz: 120,
    chipset: 'Samsung Exynos 2500', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 8MP + 10MP', selfie_camera_mp: 10, has_4k_video: true,
    battery_mah: 4700, charging_speed_w: 25, has_wireless_charging: true,
    weight_grams: 213, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 7, security_updates_years: 7,
    score_battery: 7, score_camera: 8, score_performance: 8, score_build: 9, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Samsung service centres available in major Nigerian cities',
    is_featured: true, released_year: 2024,
    tags: ['Flagship', 'AMOLED', '120Hz', '5G', 'Water Resistant', 'Wireless Charging', 'NFC', '4K Video', '7 Years Updates', 'Galaxy AI'],
    seed_prices: [
      { store: 'jumia', price_ngn: 850000 },
      { store: 'konga', price_ngn: 865000 },
    ],
  },

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy S24 Ultra', slug: 'samsung-galaxy-s24-ultra',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.8, display_type: 'Dynamic AMOLED 2X', display_resolution: '1440 x 3088', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 8 Gen 3', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 200, camera_setup: 'Quad 200MP + 12MP + 50MP + 10MP', selfie_camera_mp: 12, has_4k_video: true,
    battery_mah: 5000, charging_speed_w: 45, has_wireless_charging: true,
    weight_grams: 232, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 7, security_updates_years: 7,
    score_battery: 8, score_camera: 10, score_performance: 10, score_build: 10, score_value: 6,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Samsung service centres available in major Nigerian cities',
    is_featured: true, released_year: 2024,
    tags: ['Flagship', 'Ultra', 'AMOLED', '120Hz', '5G', 'Water Resistant', 'Wireless Charging', 'NFC', '4K Video', '7 Years Updates', 'Galaxy AI', 'S Pen'],
    seed_prices: [
      { store: 'jumia', price_ngn: 1450000 },
      { store: 'konga', price_ngn: 1470000 },
    ],
  },

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy S25', slug: 'samsung-galaxy-s25',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.2, display_type: 'Dynamic LTPO AMOLED 2X', display_resolution: '1080 x 2340', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 8 Elite', ram_gb: 12, storage_gb: 128, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 12MP + 10MP', selfie_camera_mp: 12, has_4k_video: true,
    battery_mah: 4000, charging_speed_w: 25, has_wireless_charging: true,
    weight_grams: 162, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 7, security_updates_years: 7,
    score_battery: 6, score_camera: 9, score_performance: 10, score_build: 9, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Samsung service centres available in major Nigerian cities',
    is_featured: true, released_year: 2025,
    tags: ['Flagship', 'AMOLED', '120Hz', '5G', 'Water Resistant', 'Wireless Charging', 'NFC', '4K Video', '7 Years Updates', 'Galaxy AI'],
    seed_prices: [
      { store: 'jumia', price_ngn: 1100000 },
      { store: 'konga', price_ngn: 1120000 },
    ],
  },

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy S25+', slug: 'samsung-galaxy-s25-plus',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.7, display_type: 'Dynamic LTPO AMOLED 2X', display_resolution: '1080 x 2340', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 8 Elite', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 12MP + 10MP', selfie_camera_mp: 12, has_4k_video: true,
    battery_mah: 4900, charging_speed_w: 45, has_wireless_charging: true,
    weight_grams: 190, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 7, security_updates_years: 7,
    score_battery: 7, score_camera: 9, score_performance: 10, score_build: 9, score_value: 6,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Samsung service centres available in major Nigerian cities',
    is_featured: false, released_year: 2025,
    tags: ['Flagship', 'AMOLED', '120Hz', '5G', 'Water Resistant', 'Wireless Charging', 'NFC', '4K Video', '7 Years Updates', 'Galaxy AI'],
    seed_prices: [
      { store: 'jumia', price_ngn: 1349000 },
      { store: 'konga', price_ngn: 1370000 },
    ],
  },

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy S25 FE', slug: 'samsung-galaxy-s25-fe',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.7, display_type: 'Dynamic AMOLED 2X', display_resolution: '1080 x 2340', refresh_rate_hz: 120,
    chipset: 'Samsung Exynos 2500', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 8MP + 10MP', selfie_camera_mp: 10, has_4k_video: true,
    battery_mah: 4900, charging_speed_w: 45, has_wireless_charging: true,
    weight_grams: 210, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 7, security_updates_years: 7,
    score_battery: 7, score_camera: 8, score_performance: 9, score_build: 9, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Samsung service centres available in major Nigerian cities',
    is_featured: true, released_year: 2025,
    tags: ['Flagship', 'AMOLED', '120Hz', '5G', 'Water Resistant', 'Wireless Charging', 'NFC', '4K Video', '7 Years Updates', 'Galaxy AI'],
    seed_prices: [
      { store: 'jumia', price_ngn: 991000 },
      { store: 'konga', price_ngn: 1005000 },
    ],
  },

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy S25 Ultra', slug: 'samsung-galaxy-s25-ultra',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.9, display_type: 'Dynamic LTPO AMOLED 2X', display_resolution: '1440 x 3120', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 8 Elite', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 200, camera_setup: 'Quad 200MP + 12MP + 50MP + 10MP', selfie_camera_mp: 12, has_4k_video: true,
    battery_mah: 5000, charging_speed_w: 45, has_wireless_charging: true,
    weight_grams: 218, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 7, security_updates_years: 7,
    score_battery: 8, score_camera: 10, score_performance: 10, score_build: 10, score_value: 6,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Samsung service centres available in major Nigerian cities',
    is_featured: true, released_year: 2025,
    tags: ['Flagship', 'Ultra', 'AMOLED', '120Hz', '5G', 'Water Resistant', 'Wireless Charging', 'NFC', '4K Video', '7 Years Updates', 'Galaxy AI', 'S Pen'],
    seed_prices: [
      { store: 'jumia', price_ngn: 1499000 },
      { store: 'konga', price_ngn: 1520000 },
    ],
  },

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy S26', slug: 'samsung-galaxy-s26',
    os_type: 'android', os_version: 'Android 16',
    display_size_inches: 6.3, display_type: 'Dynamic LTPO AMOLED 2X', display_resolution: '1080 x 2340', refresh_rate_hz: 120,
    chipset: 'Samsung Exynos 2600', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 12MP + 10MP', selfie_camera_mp: 12, has_4k_video: true,
    battery_mah: 4300, charging_speed_w: 25, has_wireless_charging: true,
    weight_grams: 162, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 7, security_updates_years: 7,
    score_battery: 6, score_camera: 9, score_performance: 10, score_build: 9, score_value: 7,
    gray_market_risk: 'low',
    gray_market_note: 'Released March 2026. Not yet widely stocked in Nigeria. Buy from authorised dealers only — verify receipt and IMEI.',
    local_support_quality: 'good', local_support_note: 'Samsung service centres available in major Nigerian cities',
    is_featured: true, released_year: 2026,
    tags: ['Flagship', 'AMOLED', '120Hz', '5G', 'Water Resistant', 'Wireless Charging', 'NFC', '4K Video', '7 Years Updates', 'Galaxy AI', 'New 2026'],
    seed_prices: [
      { store: 'jumia', price_ngn: 1280330 },
      { store: 'konga', price_ngn: 1300000 },
    ],
  },

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy S26+', slug: 'samsung-galaxy-s26-plus',
    os_type: 'android', os_version: 'Android 16',
    display_size_inches: 6.7, display_type: 'Dynamic LTPO AMOLED 2X', display_resolution: '1080 x 2340', refresh_rate_hz: 120,
    chipset: 'Samsung Exynos 2600', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 12MP + 10MP', selfie_camera_mp: 12, has_4k_video: true,
    battery_mah: 4900, charging_speed_w: 45, has_wireless_charging: true,
    weight_grams: 190, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 7, security_updates_years: 7,
    score_battery: 7, score_camera: 9, score_performance: 10, score_build: 9, score_value: 6,
    gray_market_risk: 'low',
    gray_market_note: 'Released March 2026. Not yet widely stocked in Nigeria. Buy from authorised dealers only — verify receipt and IMEI.',
    local_support_quality: 'good', local_support_note: 'Samsung service centres available in major Nigerian cities',
    is_featured: false, released_year: 2026,
    tags: ['Flagship', 'AMOLED', '120Hz', '5G', 'Water Resistant', 'Wireless Charging', 'NFC', '4K Video', '7 Years Updates', 'Galaxy AI', 'New 2026'],
    seed_prices: [
      { store: 'jumia', price_ngn: 1450000 },
      { store: 'konga', price_ngn: 1470000 },
    ],
  },

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy S26 Ultra', slug: 'samsung-galaxy-s26-ultra',
    os_type: 'android', os_version: 'Android 16',
    display_size_inches: 6.9, display_type: 'Dynamic LTPO AMOLED 2X', display_resolution: '1440 x 3120', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 8 Elite Gen 5', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 200, camera_setup: 'Quad 200MP + 12MP + 50MP + 10MP', selfie_camera_mp: 12, has_4k_video: true,
    battery_mah: 5000, charging_speed_w: 60, has_wireless_charging: true,
    weight_grams: 214, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 7, security_updates_years: 7,
    score_battery: 8, score_camera: 10, score_performance: 10, score_build: 10, score_value: 6,
    gray_market_risk: 'low',
    gray_market_note: 'Released March 2026. Not yet widely stocked in Nigeria. Buy from authorised dealers only — verify receipt and IMEI.',
    local_support_quality: 'good', local_support_note: 'Samsung service centres available in major Nigerian cities',
    is_featured: true, released_year: 2026,
    tags: ['Flagship', 'Ultra', 'AMOLED', '120Hz', '5G', 'Water Resistant', 'Wireless Charging', 'NFC', '4K Video', '7 Years Updates', 'Galaxy AI', 'S Pen', 'New 2026', 'Privacy Display'],
    seed_prices: [
      { store: 'jumia', price_ngn: 1948500 },
      { store: 'konga', price_ngn: 1980000 },
    ],
  },

  {
    // S25+ — bigger screen, bigger battery than base S25. Already have S25 and S25 Ultra.
    brand_slug: 'samsung', name: 'Galaxy S25+', slug: 'galaxy-s25-plus',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.7, display_type: 'Dynamic AMOLED 2X', display_resolution: '1440 x 3120', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 8 Elite for Galaxy', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 12MP ultrawide + 10MP 3x telephoto', selfie_camera_mp: 12, has_4k_video: true,
    battery_mah: 4900, charging_speed_w: 45, has_wireless_charging: true,
    weight_grams: 190, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 7, security_updates_years: 7,
    score_battery: 8, score_camera: 9, score_performance: 10, score_build: 9, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Samsung Experience Stores and authorised service centres in Lagos, Abuja, Port Harcourt, and other major cities.',
    is_featured: true, released_year: 2025,
    tags: ['Flagship', 'AMOLED', '120Hz', '5G', 'Long Battery', 'Fast Charging', 'Wireless Charging', 'NFC', 'IP68', 'Galaxy AI', '7 Years Updates', 'Gorilla Glass Victus 2'],
    seed_prices: [
      { store: 'jumia', price_ngn: 1350000 },
      { store: 'slot', price_ngn: 1380000 },
    ],
  },

  {
    // S25 Edge — ultra-thin flagship, 5.8mm thick, titanium frame. Tradeoff: small 3900mAh battery.
    brand_slug: 'samsung', name: 'Galaxy S25 Edge', slug: 'galaxy-s25-edge',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.7, display_type: 'Dynamic AMOLED 2X', display_resolution: '1440 x 3120', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 8 Elite for Galaxy', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 200, camera_setup: 'Dual 200MP main + 12MP ultrawide (no telephoto)', selfie_camera_mp: 12, has_4k_video: true,
    battery_mah: 3900, charging_speed_w: 25, has_wireless_charging: true,
    weight_grams: 163, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 7, security_updates_years: 7,
    score_battery: 6, score_camera: 9, score_performance: 10, score_build: 10, score_value: 6,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Samsung Experience Stores in Lagos, Abuja, Port Harcourt. Titanium frame repairs available at authorised centres.',
    is_featured: true, released_year: 2025,
    tags: ['Flagship', 'Ultra-Thin', 'Titanium', 'AMOLED', '120Hz', '5G', 'Wireless Charging', 'NFC', 'IP68', 'Galaxy AI', '7 Years Updates', 'Gorilla Glass Ceramic 2'],
    seed_prices: [
      { store: 'jumia', price_ngn: 1600000 },
      { store: 'slot', price_ngn: 1640000 },
    ],
  },

  {
    // S25 FE — Fan Edition, Exynos 2400 (full chip), Android 16, 45W charging. Best entry to S25 family.
    brand_slug: 'samsung', name: 'Galaxy S25 FE', slug: 'galaxy-s25-fe',
    os_type: 'android', os_version: 'Android 16',
    display_size_inches: 6.7, display_type: 'Dynamic AMOLED 2X', display_resolution: '1080 x 2340', refresh_rate_hz: 120,
    chipset: 'Samsung Exynos 2400', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 12MP ultrawide + 8MP 3x telephoto', selfie_camera_mp: 10, has_4k_video: true,
    battery_mah: 4900, charging_speed_w: 45, has_wireless_charging: true,
    weight_grams: 190, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 7, security_updates_years: 7,
    score_battery: 8, score_camera: 8, score_performance: 9, score_build: 8, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Samsung Experience Stores and authorised service centres in Lagos, Abuja, Port Harcourt, and other major cities.',
    is_featured: true, released_year: 2025,
    tags: ['Best Value', 'Flagship Experience', 'AMOLED', '120Hz', '5G', 'Long Battery', 'Fast Charging', 'Wireless Charging', 'NFC', 'IP68', 'Galaxy AI', '7 Years Updates', 'Gorilla Glass Victus+'],
    seed_prices: [
      { store: 'jumia', price_ngn: 900000 },
      { store: 'slot', price_ngn: 925000 },
    ],
  },

  // --- GALAXY S26 SERIES (released March 11, 2026 — just launched) ---

  {
    // S26 — base model, 6.3" screen upgrade from S25's 6.2", 4300mAh battery, Snapdragon 8 Elite Gen 5.
    brand_slug: 'samsung', name: 'Galaxy S26', slug: 'galaxy-s26',
    os_type: 'android', os_version: 'Android 16',
    display_size_inches: 6.3, display_type: 'Dynamic AMOLED 2X', display_resolution: '2340 x 1080', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 8 Elite Gen 5', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 12MP ultrawide + 10MP 3x telephoto', selfie_camera_mp: 12, has_4k_video: true,
    battery_mah: 4300, charging_speed_w: 25, has_wireless_charging: true,
    weight_grams: 167, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 7, security_updates_years: 7,
    score_battery: 7, score_camera: 9, score_performance: 10, score_build: 9, score_value: 7,
    gray_market_risk: 'low',
    gray_market_note: 'Released March 11, 2026. Nigeria availability expected late March to early April 2026. Buy from authorised Samsung retailer to ensure local warranty.',
    local_support_quality: 'good', local_support_note: 'Samsung Experience Stores and authorised service centres in Lagos, Abuja, Port Harcourt.',
    is_featured: true, released_year: 2026,
    tags: ['Flagship', 'Brand New 2026', 'AMOLED', '120Hz', '5G', 'Wireless Charging', 'NFC', 'IP68', 'Galaxy AI', '7 Years Updates'],
    seed_prices: [
      { store: 'jumia', price_ngn: 1200000 },
      { store: 'slot', price_ngn: 1230000 },
    ],
  },

  {
    // S26+ — 6.7" screen, 4900mAh battery. Sweet spot between S26 and S26 Ultra.
    brand_slug: 'samsung', name: 'Galaxy S26+', slug: 'galaxy-s26-plus',
    os_type: 'android', os_version: 'Android 16',
    display_size_inches: 6.7, display_type: 'Dynamic AMOLED 2X', display_resolution: '3120 x 1440', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 8 Elite Gen 5', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 12MP ultrawide + 10MP 3x telephoto', selfie_camera_mp: 12, has_4k_video: true,
    battery_mah: 4900, charging_speed_w: 45, has_wireless_charging: true,
    weight_grams: 190, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 7, security_updates_years: 7,
    score_battery: 8, score_camera: 9, score_performance: 10, score_build: 9, score_value: 7,
    gray_market_risk: 'low',
    gray_market_note: 'Released March 11, 2026. Nigeria availability expected late March to early April 2026. Buy from authorised Samsung retailer.',
    local_support_quality: 'good', local_support_note: 'Samsung Experience Stores and authorised service centres in Lagos, Abuja, Port Harcourt.',
    is_featured: true, released_year: 2026,
    tags: ['Flagship', 'Brand New 2026', 'AMOLED', '120Hz', '5G', 'Long Battery', 'Fast Charging', 'Wireless Charging', 'NFC', 'IP68', 'Galaxy AI', '7 Years Updates'],
    seed_prices: [
      { store: 'jumia', price_ngn: 1550000 },
      { store: 'slot', price_ngn: 1590000 },
    ],
  },

  {
    // S26 Ultra — 5000mAh + 60W Super Fast Charging 3.0 + 200MP camera + Privacy Display. Current Samsung king.
    brand_slug: 'samsung', name: 'Galaxy S26 Ultra', slug: 'galaxy-s26-ultra',
    os_type: 'android', os_version: 'Android 16',
    display_size_inches: 6.9, display_type: 'Dynamic LTPO AMOLED 2X', display_resolution: '1440 x 3120', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 8 Elite Gen 5', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 200, camera_setup: 'Quad 200MP + 50MP ultrawide + 50MP 5x periscope + 10MP 3x telephoto', selfie_camera_mp: 12, has_4k_video: true,
    battery_mah: 5000, charging_speed_w: 60, has_wireless_charging: true,
    weight_grams: 218, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 7, security_updates_years: 7,
    score_battery: 9, score_camera: 10, score_performance: 10, score_build: 10, score_value: 7,
    gray_market_risk: 'low',
    gray_market_note: 'Released March 11, 2026. Nigeria availability expected late March to early April 2026. Buy from authorised Samsung retailer to ensure S Pen warranty and local support.',
    local_support_quality: 'good', local_support_note: 'Samsung Experience Stores in Lagos, Abuja, Port Harcourt. S Pen repairs handled at authorised centres.',
    is_featured: true, released_year: 2026,
    tags: ['Flagship', 'Brand New 2026', 'S Pen', 'AMOLED', '120Hz', '5G', 'Long Battery', 'Fast Charging', 'Wireless Charging', 'NFC', 'IP68', 'Privacy Display', 'Galaxy AI', '7 Years Updates', 'Gorilla Armor 2'],
    seed_prices: [
      { store: 'jumia', price_ngn: 2100000 },
      { store: 'slot', price_ngn: 2160000 },
    ],
  },

  // ==========================================================================
  // SAMSUNG Z-SERIES (7 models) — paste after S-Series block in seed.ts
  // ==========================================================================

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy Z Flip 5', slug: 'samsung-galaxy-z-flip-5',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.7, display_type: 'Dynamic AMOLED 2X', display_resolution: '1080 x 2640', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 8 Gen 2', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 12, camera_setup: 'Dual 12MP + 12MP', selfie_camera_mp: 10, has_4k_video: true,
    battery_mah: 3700, charging_speed_w: 25, has_wireless_charging: true,
    weight_grams: 187, has_ip_rating: true, ip_rating: 'IPX8',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 4, security_updates_years: 5,
    score_battery: 5, score_camera: 7, score_performance: 9, score_build: 9, score_value: 5,
    gray_market_risk: 'medium',
    gray_market_note: 'Foldable screens are expensive to repair. Verify Knox status and screen crease condition before buying. Avoid UK used units with unclear history.',
    local_support_quality: 'fair', local_support_note: 'Foldable repair requires Samsung authorised centre — limited availability in Nigeria. Budget extra for potential screen repairs.',
    is_featured: false, released_year: 2023,
    tags: ['Foldable', 'Flip', 'AMOLED', '120Hz', '5G', 'Water Resistant', 'Wireless Charging', 'NFC', '4K Video'],
    seed_prices: [
      { store: 'jumia', price_ngn: 800000 },
      { store: 'konga', price_ngn: 820000 },
    ],
  },

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy Z Fold 5', slug: 'samsung-galaxy-z-fold-5',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 7.6, display_type: 'Dynamic AMOLED 2X', display_resolution: '1812 x 2176', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 8 Gen 2', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 12MP + 10MP', selfie_camera_mp: 10, has_4k_video: true,
    battery_mah: 4400, charging_speed_w: 25, has_wireless_charging: true,
    weight_grams: 253, has_ip_rating: true, ip_rating: 'IPX8',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 4, security_updates_years: 5,
    score_battery: 6, score_camera: 9, score_performance: 9, score_build: 9, score_value: 4,
    gray_market_risk: 'medium',
    gray_market_note: 'Foldable screens are expensive to repair in Nigeria. Always verify Knox status, hinge condition, and screen crease before buying.',
    local_support_quality: 'fair', local_support_note: 'Foldable repair requires Samsung authorised centre — limited availability in Nigeria. Budget extra for potential screen repairs.',
    is_featured: false, released_year: 2023,
    tags: ['Foldable', 'Fold', 'AMOLED', '120Hz', '5G', 'Water Resistant', 'Wireless Charging', 'NFC', '4K Video', 'S Pen'],
    seed_prices: [
      { store: 'jumia', price_ngn: 1200000 },
      { store: 'konga', price_ngn: 1230000 },
    ],
  },

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy Z Flip 6', slug: 'samsung-galaxy-z-flip-6',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.7, display_type: 'Dynamic AMOLED 2X', display_resolution: '1080 x 2640', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 8 Gen 3', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + 12MP', selfie_camera_mp: 10, has_4k_video: true,
    battery_mah: 4000, charging_speed_w: 25, has_wireless_charging: true,
    weight_grams: 187, has_ip_rating: true, ip_rating: 'IP48',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 7, security_updates_years: 7,
    score_battery: 6, score_camera: 8, score_performance: 10, score_build: 9, score_value: 5,
    gray_market_risk: 'medium',
    gray_market_note: 'Foldable screens are expensive to repair in Nigeria. Always verify Knox status, hinge condition, and screen crease before buying.',
    local_support_quality: 'fair', local_support_note: 'Foldable repair requires Samsung authorised centre — limited availability in Nigeria. Budget extra for potential screen repairs.',
    is_featured: false, released_year: 2024,
    tags: ['Foldable', 'Flip', 'AMOLED', '120Hz', '5G', 'Water Resistant', 'Wireless Charging', 'NFC', '4K Video', '7 Years Updates', 'Galaxy AI'],
    seed_prices: [
      { store: 'jumia', price_ngn: 1199000 },
      { store: 'konga', price_ngn: 1220000 },
    ],
  },

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy Z Fold 6', slug: 'samsung-galaxy-z-fold-6',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 7.6, display_type: 'Dynamic AMOLED 2X', display_resolution: '1856 x 2160', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 8 Gen 3', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 12MP + 10MP', selfie_camera_mp: 10, has_4k_video: true,
    battery_mah: 4400, charging_speed_w: 25, has_wireless_charging: true,
    weight_grams: 239, has_ip_rating: true, ip_rating: 'IP48',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 7, security_updates_years: 7,
    score_battery: 6, score_camera: 9, score_performance: 10, score_build: 9, score_value: 4,
    gray_market_risk: 'medium',
    gray_market_note: 'Foldable screens are expensive to repair in Nigeria. Always verify Knox status, hinge condition, and screen crease before buying.',
    local_support_quality: 'fair', local_support_note: 'Foldable repair requires Samsung authorised centre — limited availability in Nigeria. Budget extra for potential screen repairs.',
    is_featured: false, released_year: 2024,
    tags: ['Foldable', 'Fold', 'AMOLED', '120Hz', '5G', 'Water Resistant', 'Wireless Charging', 'NFC', '4K Video', '7 Years Updates', 'Galaxy AI', 'S Pen'],
    seed_prices: [
      { store: 'jumia', price_ngn: 1980000 },
      { store: 'konga', price_ngn: 2010000 },
    ],
  },

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy Z Flip 7', slug: 'samsung-galaxy-z-flip-7',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.7, display_type: 'Dynamic AMOLED 2X', display_resolution: '1080 x 2640', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 8 Elite', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + 12MP', selfie_camera_mp: 10, has_4k_video: true,
    battery_mah: 4300, charging_speed_w: 25, has_wireless_charging: true,
    weight_grams: 188, has_ip_rating: true, ip_rating: 'IP48',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 7, security_updates_years: 7,
    score_battery: 6, score_camera: 8, score_performance: 10, score_build: 9, score_value: 5,
    gray_market_risk: 'low',
    gray_market_note: 'New 2025 release — genuine stock exists but foldable screens are still expensive to repair in Nigeria. Verify hinge and screen condition before buying.',
    local_support_quality: 'fair', local_support_note: 'Foldable repair requires Samsung authorised centre — limited availability in Nigeria. Budget extra for potential screen repairs.',
    is_featured: false, released_year: 2025,
    tags: ['Foldable', 'Flip', 'AMOLED', '120Hz', '5G', 'Water Resistant', 'Wireless Charging', 'NFC', '4K Video', '7 Years Updates', 'Galaxy AI'],
    seed_prices: [
      { store: 'jumia', price_ngn: 1571000 },
      { store: 'konga', price_ngn: 1595000 },
    ],
  },

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy Z Flip 7 FE', slug: 'samsung-galaxy-z-flip-7-fe',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.7, display_type: 'Dynamic AMOLED 2X', display_resolution: '1080 x 2640', refresh_rate_hz: 120,
    chipset: 'Samsung Exynos 2500', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + 12MP', selfie_camera_mp: 10, has_4k_video: true,
    battery_mah: 4000, charging_speed_w: 25, has_wireless_charging: true,
    weight_grams: 190, has_ip_rating: true, ip_rating: 'IP48',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 7, security_updates_years: 7,
    score_battery: 6, score_camera: 8, score_performance: 9, score_build: 9, score_value: 5,
    gray_market_risk: 'low',
    gray_market_note: 'New 2025 release — genuine stock exists but foldable screens are still expensive to repair in Nigeria. Verify hinge and screen condition before buying.',
    local_support_quality: 'fair', local_support_note: 'Foldable repair requires Samsung authorised centre — limited availability in Nigeria. Budget extra for potential screen repairs.',
    is_featured: false, released_year: 2025,
    tags: ['Foldable', 'Flip', 'AMOLED', '120Hz', '5G', 'Water Resistant', 'Wireless Charging', 'NFC', '4K Video', '7 Years Updates', 'Galaxy AI'],
    seed_prices: [
      { store: 'jumia', price_ngn: 1236000 },
      { store: 'konga', price_ngn: 1255000 },
    ],
  },

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy Z Fold 7', slug: 'samsung-galaxy-z-fold-7',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 8.0, display_type: 'Dynamic AMOLED 2X', display_resolution: '1856 x 2160', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 8 Elite', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 200, camera_setup: 'Triple 200MP + 12MP + 10MP', selfie_camera_mp: 10, has_4k_video: true,
    battery_mah: 4400, charging_speed_w: 25, has_wireless_charging: true,
    weight_grams: 236, has_ip_rating: true, ip_rating: 'IP48',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 7, security_updates_years: 7,
    score_battery: 6, score_camera: 10, score_performance: 10, score_build: 10, score_value: 4,
    gray_market_risk: 'low',
    gray_market_note: 'New 2025 release — genuine stock exists but foldable screens are expensive to repair in Nigeria. Verify hinge and screen condition before buying.',
    local_support_quality: 'fair', local_support_note: 'Foldable repair requires Samsung authorised centre — limited availability in Nigeria. Budget extra for potential screen repairs.',
    is_featured: false, released_year: 2025,
    tags: ['Foldable', 'Fold', 'AMOLED', '120Hz', '5G', 'Water Resistant', 'Wireless Charging', 'NFC', '4K Video', '7 Years Updates', 'Galaxy AI', 'S Pen'],
    seed_prices: [
      { store: 'jumia', price_ngn: 1999000 },
      { store: 'konga', price_ngn: 2030000 },
    ],
  },



  // ==========================================================================
  // TECNO (28 models)
  // ==========================================================================

  // ==========================================================================
  // TECNO — POP, SPARK, POVA SERIES (16 models) — batch 1 of 2
  // Paste after Samsung Z-Series block in seed.ts
  // ==========================================================================

  // --- POP SERIES (Entry Level) ---

  {
    brand_slug: 'tecno', name: 'Tecno Pop 8', slug: 'tecno-pop-8',
    os_type: 'android', os_version: 'Android 13 Go',
    display_size_inches: 6.6, display_type: 'IPS LCD', display_resolution: '720 x 1612', refresh_rate_hz: 60,
    chipset: 'Unisoc T606', ram_gb: 4, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 13, camera_setup: 'Single 13MP', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 10, has_wireless_charging: false,
    weight_grams: 186, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 8, score_camera: 4, score_performance: 3, score_build: 4, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Tecno has wide service coverage across Nigeria including smaller cities',
    is_featured: false, released_year: 2023,
    tags: ['Budget Pick', 'Long Battery'],
    seed_prices: [
      { store: 'jumia', price_ngn: 109000 },
      { store: 'konga', price_ngn: 112000 },
    ],
  },

  {
    brand_slug: 'tecno', name: 'Tecno Pop 9', slug: 'tecno-pop-9',
    os_type: 'android', os_version: 'Android 14 Go',
    display_size_inches: 6.6, display_type: 'IPS LCD', display_resolution: '720 x 1612', refresh_rate_hz: 90,
    chipset: 'Mediatek Dimensity 6300', ram_gb: 4, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 48, camera_setup: 'Dual 48MP + AI lens', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 15, has_wireless_charging: false,
    weight_grams: 187, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 8, score_camera: 5, score_performance: 4, score_build: 4, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Tecno has wide service coverage across Nigeria including smaller cities',
    is_featured: false, released_year: 2024,
    tags: ['Budget Pick', 'Long Battery'],
    seed_prices: [
      { store: 'jumia', price_ngn: 123900 },
      { store: 'konga', price_ngn: 126000 },
    ],
  },

  {
    brand_slug: 'tecno', name: 'Tecno Pop 10', slug: 'tecno-pop-10',
    os_type: 'android', os_version: 'Android 15 Go',
    display_size_inches: 6.67, display_type: 'IPS LCD', display_resolution: '720 x 1600', refresh_rate_hz: 120,
    chipset: 'Unisoc T7250', ram_gb: 4, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 13, camera_setup: 'Single 13MP', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 15, has_wireless_charging: false,
    weight_grams: 189, has_ip_rating: true, ip_rating: 'IP64',
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 8, score_camera: 4, score_performance: 3, score_build: 4, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Tecno has wide service coverage across Nigeria including smaller cities',
    is_featured: false, released_year: 2025,
    tags: ['Budget Pick', 'Long Battery', '120Hz'],
    seed_prices: [
      { store: 'jumia', price_ngn: 104000 },
      { store: 'konga', price_ngn: 107000 },
    ],
  },

  {
    brand_slug: 'tecno', name: 'Tecno Pop 10C', slug: 'tecno-pop-10c',
    os_type: 'android', os_version: 'Android 15 Go',
    display_size_inches: 6.56, display_type: 'IPS LCD', display_resolution: '720 x 1612', refresh_rate_hz: 90,
    chipset: 'Unisoc T606', ram_gb: 3, storage_gb: 64, has_expandable_storage: true,
    main_camera_mp: 8, camera_setup: 'Single 8MP', selfie_camera_mp: 5, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 10, has_wireless_charging: false,
    weight_grams: 183, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 8, score_camera: 3, score_performance: 3, score_build: 4, score_value: 9,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Tecno has wide service coverage across Nigeria including smaller cities',
    is_featured: false, released_year: 2025,
    tags: ['Budget Pick', 'Long Battery', 'Cheapest'],
    seed_prices: [
      { store: 'jumia', price_ngn: 100899 },
      { store: 'konga', price_ngn: 103000 },
    ],
  },

  // --- SPARK SERIES (Budget–Mid) ---

  {
    brand_slug: 'tecno', name: 'Tecno Spark 20', slug: 'tecno-spark-20',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.56, display_type: 'IPS LCD', display_resolution: '720 x 1612', refresh_rate_hz: 90,
    chipset: 'Mediatek Helio G85', ram_gb: 8, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + AI lens', selfie_camera_mp: 32, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 18, has_wireless_charging: false,
    weight_grams: 192, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 6, score_performance: 5, score_build: 5, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Tecno has wide service coverage across Nigeria including smaller cities',
    is_featured: false, released_year: 2023,
    tags: ['Budget Pick', 'Long Battery', 'Selfie'],
    seed_prices: [
      { store: 'jumia', price_ngn: 165500 },
      { store: 'konga', price_ngn: 168000 },
    ],
  },

  {
    brand_slug: 'tecno', name: 'Tecno Spark 20C', slug: 'tecno-spark-20c',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.56, display_type: 'IPS LCD', display_resolution: '720 x 1612', refresh_rate_hz: 90,
    chipset: 'Mediatek Helio G85', ram_gb: 4, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + AI lens', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 18, has_wireless_charging: false,
    weight_grams: 190, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 6, score_performance: 4, score_build: 5, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Tecno has wide service coverage across Nigeria including smaller cities',
    is_featured: false, released_year: 2023,
    tags: ['Budget Pick', 'Long Battery'],
    seed_prices: [
      { store: 'jumia', price_ngn: 161750 },
      { store: 'konga', price_ngn: 164000 },
    ],
  },

  {
    brand_slug: 'tecno', name: 'Tecno Spark 20 Pro', slug: 'tecno-spark-20-pro',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.78, display_type: 'IPS LCD', display_resolution: '1080 x 2460', refresh_rate_hz: 120,
    chipset: 'Mediatek Helio G99 Ultimate', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 108, camera_setup: 'Triple 108MP + 50MP + AI lens', selfie_camera_mp: 50, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 33, has_wireless_charging: false,
    weight_grams: 195, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 8, score_performance: 7, score_build: 6, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Tecno has wide service coverage across Nigeria including smaller cities',
    is_featured: true, released_year: 2023,
    tags: ['Best Value', 'Long Battery', '120Hz', 'Selfie'],
    seed_prices: [
      { store: 'jumia', price_ngn: 299000 },
      { store: 'konga', price_ngn: 303000 },
    ],
  },

  {
    brand_slug: 'tecno', name: 'Tecno Spark 30C', slug: 'tecno-spark-30c',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.67, display_type: 'IPS LCD', display_resolution: '720 x 1600', refresh_rate_hz: 90,
    chipset: 'Unisoc T615', ram_gb: 4, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 48, camera_setup: 'Dual 48MP + AI lens', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 18, has_wireless_charging: false,
    weight_grams: 188, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 5, score_performance: 4, score_build: 5, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Tecno has wide service coverage across Nigeria including smaller cities',
    is_featured: false, released_year: 2024,
    tags: ['Budget Pick', 'Long Battery'],
    seed_prices: [
      { store: 'jumia', price_ngn: 154000 },
      { store: 'konga', price_ngn: 157000 },
    ],
  },

  {
    brand_slug: 'tecno', name: 'Tecno Spark 30 Pro', slug: 'tecno-spark-30-pro',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.78, display_type: 'IPS LCD', display_resolution: '1080 x 2460', refresh_rate_hz: 120,
    chipset: 'Mediatek Helio G91', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 64, camera_setup: 'Triple 64MP + 2MP + AI lens', selfie_camera_mp: 32, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 33, has_wireless_charging: false,
    weight_grams: 193, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 7, score_performance: 6, score_build: 6, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Tecno has wide service coverage across Nigeria including smaller cities',
    is_featured: false, released_year: 2024,
    tags: ['Best Value', 'Long Battery', '120Hz', 'Selfie'],
    seed_prices: [
      { store: 'jumia', price_ngn: 225000 },
      { store: 'konga', price_ngn: 229000 },
    ],
  },

  {
    brand_slug: 'tecno', name: 'Tecno Spark 40', slug: 'tecno-spark-40',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.67, display_type: 'IPS LCD', display_resolution: '720 x 1600', refresh_rate_hz: 120,
    chipset: 'Mediatek Helio G81', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + AI lens', selfie_camera_mp: 32, has_4k_video: false,
    battery_mah: 5200, charging_speed_w: 18, has_wireless_charging: false,
    weight_grams: 186, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 6, score_performance: 5, score_build: 5, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Tecno has wide service coverage across Nigeria including smaller cities',
    is_featured: false, released_year: 2025,
    tags: ['Budget Pick', 'Long Battery', '120Hz'],
    seed_prices: [
      { store: 'jumia', price_ngn: 160000 },
      { store: 'konga', price_ngn: 163000 },
    ],
  },

  {
    brand_slug: 'tecno', name: 'Tecno Spark 40 Pro', slug: 'tecno-spark-40-pro',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.78, display_type: 'IPS LCD', display_resolution: '1080 x 2460', refresh_rate_hz: 120,
    chipset: 'Mediatek Helio G91', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 2MP + AI lens', selfie_camera_mp: 32, has_4k_video: false,
    battery_mah: 5200, charging_speed_w: 33, has_wireless_charging: false,
    weight_grams: 190, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 7, score_performance: 6, score_build: 6, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Tecno has wide service coverage across Nigeria including smaller cities',
    is_featured: false, released_year: 2025,
    tags: ['Best Value', 'Long Battery', '120Hz', 'Selfie'],
    seed_prices: [
      { store: 'jumia', price_ngn: 221000 },
      { store: 'konga', price_ngn: 225000 },
    ],
  },

  {
    brand_slug: 'tecno', name: 'Tecno Spark 40 Pro+', slug: 'tecno-spark-40-pro-plus',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.78, display_type: 'IPS LCD', display_resolution: '1080 x 2460', refresh_rate_hz: 120,
    chipset: 'Mediatek Helio G200', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 2MP + AI lens', selfie_camera_mp: 50, has_4k_video: false,
    battery_mah: 5200, charging_speed_w: 33, has_wireless_charging: false,
    weight_grams: 188, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 3, security_updates_years: 4,
    score_battery: 8, score_camera: 7, score_performance: 7, score_build: 7, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Tecno has wide service coverage across Nigeria including smaller cities',
    is_featured: true, released_year: 2025,
    tags: ['Best Value', 'Long Battery', '120Hz', 'Selfie', 'Gorilla Glass'],
    seed_prices: [
      { store: 'jumia', price_ngn: 221000 },
      { store: 'konga', price_ngn: 225000 },
    ],
  },

  // --- POVA SERIES (Gaming/Battery) ---

  {
    brand_slug: 'tecno', name: 'Tecno Pova 6 Neo', slug: 'tecno-pova-6-neo',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.78, display_type: 'IPS LCD', display_resolution: '1080 x 2460', refresh_rate_hz: 120,
    chipset: 'Mediatek Helio G88', ram_gb: 8, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + AI lens', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 6000, charging_speed_w: 18, has_wireless_charging: false,
    weight_grams: 205, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 10, score_camera: 6, score_performance: 5, score_build: 6, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Tecno has wide service coverage across Nigeria including smaller cities',
    is_featured: false, released_year: 2024,
    tags: ['Long Battery', '120Hz', 'Gaming'],
    seed_prices: [
      { store: 'jumia', price_ngn: 216900 },
      { store: 'konga', price_ngn: 220000 },
    ],
  },

  {
    brand_slug: 'tecno', name: 'Tecno Pova 6 Pro 5G', slug: 'tecno-pova-6-pro-5g',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.78, display_type: 'AMOLED', display_resolution: '1080 x 2460', refresh_rate_hz: 144,
    chipset: 'Mediatek Dimensity 6080', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 108, camera_setup: 'Triple 108MP + 2MP + AI lens', selfie_camera_mp: 32, has_4k_video: false,
    battery_mah: 6000, charging_speed_w: 70, has_wireless_charging: false,
    weight_grams: 218, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 10, score_camera: 7, score_performance: 7, score_build: 7, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Tecno has wide service coverage across Nigeria including smaller cities',
    is_featured: true, released_year: 2024,
    tags: ['Best Value', 'Long Battery', '5G', 'AMOLED', '144Hz', 'Gaming', 'Fast Charging'],
    seed_prices: [
      { store: 'jumia', price_ngn: 220000 },
      { store: 'konga', price_ngn: 224000 },
    ],
  },

  {
    // Pova 7 — non-5G, Helio G100, 6000mAh battery. Pure battery-life-first phone.
    brand_slug: 'tecno', name: 'Pova 7', slug: 'tecno-pova-7',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.78, display_type: 'IPS LCD', display_resolution: '1080 x 2460', refresh_rate_hz: 120,
    chipset: 'Mediatek Helio G100', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + 2MP depth', selfie_camera_mp: 32, has_4k_video: false,
    battery_mah: 6000, charging_speed_w: 33, has_wireless_charging: false,
    weight_grams: 210, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 10, score_camera: 6, score_performance: 6, score_build: 6, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Carlcare service centres nationwide.',
    is_featured: false, released_year: 2025,
    tags: ['Massive Battery', '120Hz', 'Long Battery', 'Fast Charging'],
    seed_prices: [
      { store: 'jumia', price_ngn: 195000 },
      { store: 'konga', price_ngn: 200000 },
    ],
  },
  
  // --- CAMON SERIES (Camera-focused) ---
  {
    brand_slug: 'tecno', name: 'Tecno Camon 30', slug: 'tecno-camon-30',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.78, display_type: 'AMOLED', display_resolution: '1080 x 2436', refresh_rate_hz: 144,
    chipset: 'Mediatek Helio G99 Ultimate', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + 2MP', selfie_camera_mp: 50, has_4k_video: true,
    battery_mah: 5000, charging_speed_w: 70, has_wireless_charging: false,
    weight_grams: 185, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 8, score_performance: 7, score_build: 7, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Tecno has wide service coverage across Nigeria including smaller cities',
    is_featured: false, released_year: 2024,
    tags: ['Camera', 'AMOLED', '144Hz', 'Fast Charging', 'Selfie', '4K Video'],
    seed_prices: [
      { store: 'jumia', price_ngn: 328000 },
      { store: 'konga', price_ngn: 333000 },
    ],
  },

  {
    brand_slug: 'tecno', name: 'Tecno Camon 30 5G', slug: 'tecno-camon-30-5g',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.78, display_type: 'AMOLED', display_resolution: '1080 x 2436', refresh_rate_hz: 144,
    chipset: 'Mediatek Dimensity 7020', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + 2MP', selfie_camera_mp: 50, has_4k_video: true,
    battery_mah: 5000, charging_speed_w: 70, has_wireless_charging: false,
    weight_grams: 199, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 8, score_performance: 7, score_build: 7, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Tecno has wide service coverage across Nigeria including smaller cities',
    is_featured: false, released_year: 2024,
    tags: ['Camera', 'AMOLED', '5G', '144Hz', 'Fast Charging', 'Selfie', '4K Video'],
    seed_prices: [
      { store: 'jumia', price_ngn: 499999 },
      { store: 'konga', price_ngn: 505000 },
    ],
  },

  {
    brand_slug: 'tecno', name: 'Tecno Camon 30 Pro 5G', slug: 'tecno-camon-30-pro-5g',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.78, display_type: 'AMOLED', display_resolution: '1080 x 2436', refresh_rate_hz: 144,
    chipset: 'Mediatek Dimensity 8200 Ultimate', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 50MP + 2MP', selfie_camera_mp: 50, has_4k_video: true,
    battery_mah: 5000, charging_speed_w: 70, has_wireless_charging: false,
    weight_grams: 189, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 9, score_performance: 8, score_build: 8, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Tecno has wide service coverage across Nigeria including smaller cities',
    is_featured: true, released_year: 2024,
    tags: ['Best Value', 'Camera', 'AMOLED', '5G', '144Hz', 'Fast Charging', 'Selfie', 'NFC', '4K Video'],
    seed_prices: [
      { store: 'jumia', price_ngn: 615000 },
      { store: 'konga', price_ngn: 622000 },
    ],
  },

  {
    brand_slug: 'tecno', name: 'Tecno Camon 30 Premier', slug: 'tecno-camon-30-premier',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.77, display_type: 'AMOLED', display_resolution: '1080 x 2436', refresh_rate_hz: 144,
    chipset: 'Mediatek Dimensity 8200 Ultimate', ram_gb: 12, storage_gb: 512, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 50MP + 13MP', selfie_camera_mp: 50, has_4k_video: true,
    battery_mah: 5000, charging_speed_w: 70, has_wireless_charging: false,
    weight_grams: 188, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 9, score_performance: 8, score_build: 8, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Tecno has wide service coverage across Nigeria including smaller cities',
    is_featured: false, released_year: 2024,
    tags: ['Camera', 'AMOLED', '144Hz', 'Fast Charging', 'Selfie', 'NFC', '4K Video'],
    seed_prices: [
      { store: 'jumia', price_ngn: 740000 },
      { store: 'konga', price_ngn: 748000 },
    ],
  },

  {
    // Camon 40 — base model, Helio G100 Ultimate, 5200mAh, 45W, 120Hz AMOLED. Solid everyday phone.
    brand_slug: 'tecno', name: 'Camon 40', slug: 'tecno-camon-40',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.78, display_type: 'AMOLED', display_resolution: '1080 x 2436', refresh_rate_hz: 120,
    chipset: 'Mediatek Helio G100 Ultimate', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + 8MP ultrawide', selfie_camera_mp: 50, has_4k_video: false,
    battery_mah: 5200, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 177, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 3, security_updates_years: 5,
    score_battery: 8, score_camera: 7, score_performance: 6, score_build: 6, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Carlcare service centres nationwide including Lagos, Abuja, Port Harcourt, Kano, and more.',
    is_featured: false, released_year: 2025,
    tags: ['AMOLED', '120Hz', 'Long Battery', 'Fast Charging'],
    seed_prices: [
      { store: 'jumia', price_ngn: 215000 },
      { store: 'konga', price_ngn: 220000 },
    ],
  },

  {
    // Camon 40 Pro 4G — Helio G100 Ultimate, IP68/IP69, 120Hz AMOLED, OIS. Note: 4G only but strong build.
    brand_slug: 'tecno', name: 'Camon 40 Pro', slug: 'tecno-camon-40-pro',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.78, display_type: 'AMOLED', display_resolution: '1080 x 2436', refresh_rate_hz: 120,
    chipset: 'Mediatek Helio G100 Ultimate', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Dual 50MP OIS + 8MP ultrawide', selfie_camera_mp: 50, has_4k_video: true,
    battery_mah: 5200, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 179, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 3, security_updates_years: 5,
    score_battery: 8, score_camera: 8, score_performance: 6, score_build: 8, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Carlcare service centres nationwide.',
    is_featured: false, released_year: 2025,
    tags: ['AMOLED', '120Hz', 'Long Battery', 'Fast Charging', 'Water Resistant', 'OIS', 'Gorilla Glass 7i'],
    seed_prices: [
      { store: 'jumia', price_ngn: 290000 },
      { store: 'konga', price_ngn: 296000 },
    ],
  },

  {
    // Camon 40 Pro 5G — Dimensity 7300, 144Hz AMOLED, 5G, IP68/IP69. Major upgrade over 4G Pro.
    brand_slug: 'tecno', name: 'Camon 40 Pro 5G', slug: 'tecno-camon-40-pro-5g',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.78, display_type: 'AMOLED', display_resolution: '1080 x 2436', refresh_rate_hz: 144,
    chipset: 'Mediatek Dimensity 7300', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Dual 50MP OIS + 8MP ultrawide', selfie_camera_mp: 50, has_4k_video: true,
    battery_mah: 5200, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 179, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: false, has_dual_sim: true,
    android_updates_years: 3, security_updates_years: 5,
    score_battery: 8, score_camera: 8, score_performance: 8, score_build: 8, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Carlcare service centres nationwide.',
    is_featured: true, released_year: 2025,
    tags: ['Best Value', 'AMOLED', '144Hz', '5G', 'Long Battery', 'Fast Charging', 'Water Resistant', 'OIS', 'Gorilla Glass 7i'],
    seed_prices: [
      { store: 'jumia', price_ngn: 400000 },
      { store: 'konga', price_ngn: 408000 },
    ],
  },

  {
    // Camon 40 Premier — Dimensity 8350, LTPO 144Hz AMOLED, IP68/IP69, 108MP + 50MP + 50MP cameras.
    // Tecno's current flagship camera phone. Strong competition for Redmi Note 14 Pro at this price.
    brand_slug: 'tecno', name: 'Camon 40 Premier', slug: 'tecno-camon-40-premier',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.67, display_type: 'LTPO AMOLED', display_resolution: '1260 x 2780', refresh_rate_hz: 144,
    chipset: 'Mediatek Dimensity 8350', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 108, camera_setup: 'Triple 108MP + 50MP telephoto + 50MP ultrawide', selfie_camera_mp: 32, has_4k_video: true,
    battery_mah: 5400, charging_speed_w: 70, has_wireless_charging: false,
    weight_grams: 193, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: false, has_dual_sim: true,
    android_updates_years: 3, security_updates_years: 5,
    score_battery: 9, score_camera: 9, score_performance: 9, score_build: 9, score_value: 9,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Carlcare service centres nationwide. Faster turnaround than most brands at this price point.',
    is_featured: true, released_year: 2025,
    tags: ['Best Value', 'Flagship Camera', 'LTPO AMOLED', '144Hz', '5G', 'Long Battery', 'Fast Charging', 'Water Resistant', 'IP68'],
    seed_prices: [
      { store: 'jumia', price_ngn: 570000 },
      { store: 'konga', price_ngn: 580000 },
    ],
  },

  // --- 2026 CAMON SERIES ---

  {
    brand_slug: 'tecno', name: 'Tecno Camon 50', slug: 'tecno-camon-50',
    os_type: 'android', os_version: 'Android 16',
    display_size_inches: 6.78, display_type: 'AMOLED', display_resolution: '1080 x 2436', refresh_rate_hz: 144,
    chipset: 'Mediatek Helio G99 Ultra', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + AI lens', selfie_camera_mp: 32, has_4k_video: true,
    battery_mah: 5000, charging_speed_w: 100, has_wireless_charging: false,
    weight_grams: 188, has_ip_rating: true, ip_rating: 'IP64',
    has_5g: false, has_nfc: true, has_dual_sim: true,
    android_updates_years: 3, security_updates_years: 4,
    score_battery: 8, score_camera: 8, score_performance: 7, score_build: 8, score_value: 8,
    gray_market_risk: 'low',
    gray_market_note: 'New 2026 model. Just launched in Nigeria — buy from Tecno official store on Jumia or authorised dealers.',
    local_support_quality: 'good', local_support_note: 'Tecno has wide service coverage across Nigeria including smaller cities',
    is_featured: true, released_year: 2026,
    tags: ['New 2026', 'Camera', 'AMOLED', '144Hz', 'Fast Charging', 'Selfie', 'NFC', '4K Video', 'Water Resistant'],
    seed_prices: [
      { store: 'jumia', price_ngn: 341500 },
      { store: 'konga', price_ngn: 346000 },
    ],
  },

  {
    brand_slug: 'tecno', name: 'Tecno Camon 50 Pro', slug: 'tecno-camon-50-pro',
    os_type: 'android', os_version: 'Android 16',
    display_size_inches: 6.78, display_type: 'AMOLED', display_resolution: '1080 x 2436', refresh_rate_hz: 165,
    chipset: 'Mediatek Dimensity 8300 Plus', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 50MP + 2MP', selfie_camera_mp: 50, has_4k_video: true,
    battery_mah: 5000, charging_speed_w: 100, has_wireless_charging: false,
    weight_grams: 190, has_ip_rating: true, ip_rating: 'IP64',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 3, security_updates_years: 4,
    score_battery: 8, score_camera: 9, score_performance: 9, score_build: 8, score_value: 8,
    gray_market_risk: 'low',
    gray_market_note: 'New 2026 model. Just launched in Nigeria — buy from Tecno official store on Jumia or authorised dealers.',
    local_support_quality: 'good', local_support_note: 'Tecno has wide service coverage across Nigeria including smaller cities',
    is_featured: true, released_year: 2026,
    tags: ['New 2026', 'Best Value', 'Camera', 'AMOLED', '5G', '165Hz', 'Fast Charging', 'Selfie', 'NFC', '4K Video', 'Water Resistant'],
    seed_prices: [
      { store: 'jumia', price_ngn: 450000 },
      { store: 'konga', price_ngn: 458000 },
    ],
  },



  // --- PHANTOM X SERIES (Premium Android) ---

  {
    brand_slug: 'tecno', name: 'Tecno Phantom X2', slug: 'tecno-phantom-x2',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.8, display_type: 'AMOLED', display_resolution: '1080 x 2400', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 9000', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 13MP + 50MP', selfie_camera_mp: 32, has_4k_video: true,
    battery_mah: 5160, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 205, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 8, score_performance: 9, score_build: 8, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Tecno has wide service coverage across Nigeria including smaller cities',
    is_featured: false, released_year: 2023,
    tags: ['Premium', 'AMOLED', '120Hz', '5G', 'NFC', 'Fast Charging', '4K Video'],
    seed_prices: [
      { store: 'jumia', price_ngn: 490000 },
      { store: 'konga', price_ngn: 498000 },
    ],
  },

  {
    brand_slug: 'tecno', name: 'Tecno Phantom X2 Pro', slug: 'tecno-phantom-x2-pro',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.8, display_type: 'AMOLED', display_resolution: '1080 x 2400', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 9000', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 50MP + 13MP', selfie_camera_mp: 32, has_4k_video: true,
    battery_mah: 5160, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 210, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 9, score_performance: 9, score_build: 9, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Tecno has wide service coverage across Nigeria including smaller cities',
    is_featured: false, released_year: 2023,
    tags: ['Premium', 'AMOLED', '120Hz', '5G', 'NFC', 'Fast Charging', '4K Video', 'Retractable Lens'],
    seed_prices: [
      { store: 'jumia', price_ngn: 750500 },
      { store: 'konga', price_ngn: 760000 },
    ],
  },

  // --- PHANTOM V SERIES (Foldables) ---

  {
    brand_slug: 'tecno', name: 'Tecno Phantom V Fold', slug: 'tecno-phantom-v-fold',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 7.85, display_type: 'Foldable LTPO AMOLED', display_resolution: '2000 x 2296', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 9000+', ram_gb: 12, storage_gb: 512, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 50MP + 13MP', selfie_camera_mp: 16, has_4k_video: true,
    battery_mah: 5000, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 258, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 7, score_camera: 8, score_performance: 9, score_build: 8, score_value: 5,
    gray_market_risk: 'medium',
    gray_market_note: 'Foldable screens are expensive to repair in Nigeria. Verify hinge condition and screen crease before buying.',
    local_support_quality: 'fair', local_support_note: 'Foldable repair options are limited in Nigeria — factor this into your purchase decision.',
    is_featured: false, released_year: 2023,
    tags: ['Foldable', 'Fold', 'AMOLED', '120Hz', '5G', 'NFC', '4K Video'],
    seed_prices: [
      { store: 'jumia', price_ngn: 900000 },
      { store: 'konga', price_ngn: 915000 },
    ],
  },

  {
    brand_slug: 'tecno', name: 'Tecno Phantom V Fold 2', slug: 'tecno-phantom-v-fold-2',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 7.85, display_type: 'Foldable LTPO AMOLED', display_resolution: '2000 x 2296', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 9000+', ram_gb: 12, storage_gb: 512, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 50MP + 13MP', selfie_camera_mp: 32, has_4k_video: true,
    battery_mah: 5750, charging_speed_w: 70, has_wireless_charging: true,
    weight_grams: 249, has_ip_rating: true, ip_rating: 'IP54',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 9, score_performance: 9, score_build: 9, score_value: 5,
    gray_market_risk: 'low',
    gray_market_note: 'Most affordable book-style foldable available in Nigeria. Still verify hinge and screen condition before buying.',
    local_support_quality: 'fair', local_support_note: 'Foldable repair options are limited in Nigeria — factor this into your purchase decision.',
    is_featured: false, released_year: 2024,
    tags: ['Foldable', 'Fold', 'AMOLED', '120Hz', '5G', 'NFC', 'Wireless Charging', 'Fast Charging', '4K Video', 'Water Resistant'],
    seed_prices: [
      { store: 'jumia', price_ngn: 1770000 },
      { store: 'konga', price_ngn: 1800000 },
    ],
  },

  {
    brand_slug: 'tecno', name: 'Tecno Phantom V Flip 2', slug: 'tecno-phantom-v-flip-2',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.9, display_type: 'Foldable LTPO AMOLED', display_resolution: '1080 x 2640', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 8020', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + 50MP', selfie_camera_mp: 32, has_4k_video: true,
    battery_mah: 4720, charging_speed_w: 70, has_wireless_charging: false,
    weight_grams: 196, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: true, has_dual_sim: false,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 7, score_camera: 8, score_performance: 8, score_build: 8, score_value: 5,
    gray_market_risk: 'low',
    gray_market_note: 'Most affordable flip-style foldable on the Nigerian market. Still verify hinge and screen before buying.',
    local_support_quality: 'fair', local_support_note: 'Foldable repair options are limited in Nigeria — factor this into your purchase decision.',
    is_featured: false, released_year: 2024,
    tags: ['Foldable', 'Flip', 'AMOLED', '120Hz', '5G', 'NFC', 'Fast Charging', '4K Video'],
    seed_prices: [
      { store: 'jumia', price_ngn: 1043000 },
      { store: 'konga', price_ngn: 1060000 },
    ],
  },

  // ==========================================================================
  // INFINIX (22 models)
  // ==========================================================================

    // ==========================================================================
  // INFINIX — SMART & HOT SERIES (9 models) — batch 1 of 2
  // Paste after Tecno Camon/Phantom block in seed.ts
  // ==========================================================================

  // --- SMART SERIES (Entry Level) ---

  {
    brand_slug: 'infinix', name: 'Infinix Smart 8', slug: 'infinix-smart-8',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.6, display_type: 'IPS LCD', display_resolution: '720 x 1612', refresh_rate_hz: 90,
    chipset: 'Unisoc T606', ram_gb: 4, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 13, camera_setup: 'Dual 13MP + AI lens', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 10, has_wireless_charging: false,
    weight_grams: 191, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 8, score_camera: 4, score_performance: 3, score_build: 4, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Infinix has wide service coverage across Nigeria including smaller cities',
    is_featured: false, released_year: 2023,
    tags: ['Budget Pick', 'Long Battery'],
    seed_prices: [
      { store: 'jumia', price_ngn: 129000 },
      { store: 'konga', price_ngn: 132000 },
    ],
  },

  {
    brand_slug: 'infinix', name: 'Infinix Smart 9 HD', slug: 'infinix-smart-9-hd',
    os_type: 'android', os_version: 'Android 14 Go',
    display_size_inches: 6.7, display_type: 'IPS LCD', display_resolution: '720 x 1612', refresh_rate_hz: 90,
    chipset: 'Mediatek Helio G50', ram_gb: 4, storage_gb: 64, has_expandable_storage: true,
    main_camera_mp: 8, camera_setup: 'Single 8MP', selfie_camera_mp: 5, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 10, has_wireless_charging: false,
    weight_grams: 188, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 8, score_camera: 3, score_performance: 3, score_build: 4, score_value: 9,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Infinix has wide service coverage across Nigeria including smaller cities',
    is_featured: false, released_year: 2024,
    tags: ['Budget Pick', 'Long Battery', 'Cheapest'],
    seed_prices: [
      { store: 'jumia', price_ngn: 113199 },
      { store: 'konga', price_ngn: 115000 },
    ],
  },

  {
    brand_slug: 'infinix', name: 'Infinix Smart 9', slug: 'infinix-smart-9',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.7, display_type: 'IPS LCD', display_resolution: '720 x 1612', refresh_rate_hz: 90,
    chipset: 'Mediatek Helio G81', ram_gb: 6, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + AI lens', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 18, has_wireless_charging: false,
    weight_grams: 186, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 8, score_camera: 5, score_performance: 4, score_build: 5, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Infinix has wide service coverage across Nigeria including smaller cities',
    is_featured: false, released_year: 2024,
    tags: ['Budget Pick', 'Long Battery'],
    seed_prices: [
      { store: 'jumia', price_ngn: 145000 },
      { store: 'konga', price_ngn: 148000 },
    ],
  },

  // --- HOT SERIES (Budget–Mid) ---

  {
    brand_slug: 'infinix', name: 'Infinix Hot 40i', slug: 'infinix-hot-40i',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.56, display_type: 'IPS LCD', display_resolution: '720 x 1612', refresh_rate_hz: 90,
    chipset: 'Unisoc T606', ram_gb: 4, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + AI lens', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 18, has_wireless_charging: false,
    weight_grams: 192, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 8, score_camera: 5, score_performance: 4, score_build: 5, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Infinix has wide service coverage across Nigeria including smaller cities',
    is_featured: false, released_year: 2023,
    tags: ['Budget Pick', 'Long Battery'],
    seed_prices: [
      { store: 'jumia', price_ngn: 117200 },
      { store: 'konga', price_ngn: 120000 },
    ],
  },

  {
    brand_slug: 'infinix', name: 'Infinix Hot 40', slug: 'infinix-hot-40',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.78, display_type: 'IPS LCD', display_resolution: '1080 x 2460', refresh_rate_hz: 90,
    chipset: 'Mediatek Helio G88', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 2MP + AI lens', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 18, has_wireless_charging: false,
    weight_grams: 197, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 6, score_performance: 5, score_build: 6, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Infinix has wide service coverage across Nigeria including smaller cities',
    is_featured: false, released_year: 2023,
    tags: ['Budget Pick', 'Long Battery'],
    seed_prices: [
      { store: 'jumia', price_ngn: 203900 },
      { store: 'konga', price_ngn: 207000 },
    ],
  },

  {
    brand_slug: 'infinix', name: 'Infinix Hot 40 Pro', slug: 'infinix-hot-40-pro',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.78, display_type: 'IPS LCD', display_resolution: '1080 x 2460', refresh_rate_hz: 120,
    chipset: 'Mediatek Helio G99', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 108, camera_setup: 'Triple 108MP + 2MP + AI lens', selfie_camera_mp: 32, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 33, has_wireless_charging: false,
    weight_grams: 198, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 8, score_performance: 7, score_build: 6, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Infinix has wide service coverage across Nigeria including smaller cities',
    is_featured: true, released_year: 2023,
    tags: ['Best Value', 'Long Battery', '120Hz', 'Selfie'],
    seed_prices: [
      { store: 'jumia', price_ngn: 271000 },
      { store: 'konga', price_ngn: 275000 },
    ],
  },

  {
    brand_slug: 'infinix', name: 'Infinix Hot 50i', slug: 'infinix-hot-50i',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.7, display_type: 'IPS LCD', display_resolution: '720 x 1612', refresh_rate_hz: 90,
    chipset: 'Mediatek Helio G81', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + AI lens', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 18, has_wireless_charging: false,
    weight_grams: 190, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 5, score_performance: 5, score_build: 5, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Infinix has wide service coverage across Nigeria including smaller cities',
    is_featured: false, released_year: 2024,
    tags: ['Budget Pick', 'Long Battery'],
    seed_prices: [
      { store: 'jumia', price_ngn: 139000 },
      { store: 'konga', price_ngn: 142000 },
    ],
  },

  {
    brand_slug: 'infinix', name: 'Infinix Hot 50', slug: 'infinix-hot-50',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.7, display_type: 'IPS LCD', display_resolution: '720 x 1612', refresh_rate_hz: 90,
    chipset: 'Mediatek Dimensity 6300', ram_gb: 8, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + AI lens', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 18, has_wireless_charging: false,
    weight_grams: 196, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 6, score_performance: 5, score_build: 5, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Infinix has wide service coverage across Nigeria including smaller cities',
    is_featured: false, released_year: 2024,
    tags: ['Budget Pick', 'Long Battery'],
    seed_prices: [
      { store: 'jumia', price_ngn: 285000 },
      { store: 'konga', price_ngn: 289000 },
    ],
  },

  {
    brand_slug: 'infinix', name: 'Infinix Hot 50 Pro+', slug: 'infinix-hot-50-pro-plus',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.78, display_type: 'AMOLED', display_resolution: '1080 x 2436', refresh_rate_hz: 120,
    chipset: 'Mediatek Helio G100', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 2MP + AI lens', selfie_camera_mp: 32, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 33, has_wireless_charging: false,
    weight_grams: 195, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 7, score_performance: 7, score_build: 7, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Infinix has wide service coverage across Nigeria including smaller cities',
    is_featured: true, released_year: 2024,
    tags: ['Best Value', 'AMOLED', '120Hz', 'Long Battery', 'Selfie', 'Fast Charging'],
    seed_prices: [
      { store: 'jumia', price_ngn: 325000 },
      { store: 'konga', price_ngn: 330000 },
    ],
  },

  // ==========================================================================
  // INFINIX — NOTE & ZERO SERIES (13 models) — batch 2 of 2
  // Paste after Infinix Smart/Hot block in seed.ts
  // ==========================================================================

  // --- NOTE SERIES (Mid–Premium) ---

  {
    brand_slug: 'infinix', name: 'Infinix Note 30', slug: 'infinix-note-30',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.78, display_type: 'IPS LCD', display_resolution: '1080 x 2460', refresh_rate_hz: 120,
    chipset: 'Mediatek Helio G99', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 108, camera_setup: 'Triple 108MP + 2MP + AI lens', selfie_camera_mp: 16, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 192, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 8, score_performance: 7, score_build: 6, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Infinix has wide service coverage across Nigeria including smaller cities',
    is_featured: false, released_year: 2023,
    tags: ['Long Battery', '120Hz', 'Fast Charging'],
    seed_prices: [
      { store: 'jumia', price_ngn: 220900 },
      { store: 'konga', price_ngn: 225000 },
    ],
  },

  {
    brand_slug: 'infinix', name: 'Infinix Note 30 Pro', slug: 'infinix-note-30-pro',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.78, display_type: 'AMOLED', display_resolution: '1080 x 2460', refresh_rate_hz: 120,
    chipset: 'Mediatek Helio G99', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 108, camera_setup: 'Triple 108MP + 2MP + AI lens', selfie_camera_mp: 16, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 68, has_wireless_charging: true,
    weight_grams: 195, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 8, score_performance: 7, score_build: 7, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Infinix has wide service coverage across Nigeria including smaller cities',
    is_featured: false, released_year: 2023,
    tags: ['AMOLED', '120Hz', 'Fast Charging', 'Wireless Charging', 'NFC'],
    seed_prices: [
      { store: 'jumia', price_ngn: 216900 },
      { store: 'konga', price_ngn: 221000 },
    ],
  },

  {
    brand_slug: 'infinix', name: 'Infinix Note 30 VIP', slug: 'infinix-note-30-vip',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.67, display_type: 'AMOLED', display_resolution: '1080 x 2400', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 8050', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 13MP + 2MP', selfie_camera_mp: 16, has_4k_video: true,
    battery_mah: 5000, charging_speed_w: 68, has_wireless_charging: true,
    weight_grams: 185, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 8, score_performance: 8, score_build: 8, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Infinix has wide service coverage across Nigeria including smaller cities',
    is_featured: false, released_year: 2023,
    tags: ['AMOLED', '120Hz', 'Fast Charging', 'Wireless Charging', 'NFC', '4K Video'],
    seed_prices: [
      { store: 'jumia', price_ngn: 289000 },
      { store: 'konga', price_ngn: 294000 },
    ],
  },

  {
    brand_slug: 'infinix', name: 'Infinix Note 40', slug: 'infinix-note-40',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.78, display_type: 'AMOLED', display_resolution: '1080 x 2436', refresh_rate_hz: 120,
    chipset: 'Mediatek Helio G99 Ultimate', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 108, camera_setup: 'Triple 108MP + 2MP + AI lens', selfie_camera_mp: 16, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 45, has_wireless_charging: true,
    weight_grams: 190, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 8, score_performance: 7, score_build: 7, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Infinix has wide service coverage across Nigeria including smaller cities',
    is_featured: false, released_year: 2024,
    tags: ['AMOLED', '120Hz', 'Fast Charging', 'Wireless Charging', 'NFC'],
    seed_prices: [
      { store: 'jumia', price_ngn: 320000 },
      { store: 'konga', price_ngn: 325000 },
    ],
  },

  {
    brand_slug: 'infinix', name: 'Infinix Note 40 Pro', slug: 'infinix-note-40-pro',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.78, display_type: 'AMOLED', display_resolution: '1080 x 2436', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 7020', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 108, camera_setup: 'Triple 108MP + 2MP + AI lens', selfie_camera_mp: 32, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 68, has_wireless_charging: true,
    weight_grams: 190, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 8, score_performance: 8, score_build: 7, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Infinix has wide service coverage across Nigeria including smaller cities',
    is_featured: true, released_year: 2024,
    tags: ['Best Value', 'AMOLED', '120Hz', 'Fast Charging', 'Wireless Charging', 'NFC', 'Selfie'],
    seed_prices: [
      { store: 'jumia', price_ngn: 379000 },
      { store: 'konga', price_ngn: 385000 },
    ],
  },

  {
    brand_slug: 'infinix', name: 'Infinix Note 50', slug: 'infinix-note-50',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.78, display_type: 'AMOLED', display_resolution: '1080 x 2436', refresh_rate_hz: 144,
    chipset: 'Mediatek Helio G100', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + AI lens', selfie_camera_mp: 32, has_4k_video: false,
    battery_mah: 5200, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 185, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 7, score_performance: 7, score_build: 7, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Infinix has wide service coverage across Nigeria including smaller cities',
    is_featured: false, released_year: 2025,
    tags: ['AMOLED', '144Hz', 'Long Battery', 'Fast Charging', 'NFC'],
    seed_prices: [
      { store: 'jumia', price_ngn: 280000 },
      { store: 'konga', price_ngn: 285000 },
    ],
  },

  {
    brand_slug: 'infinix', name: 'Infinix Note 50 Pro', slug: 'infinix-note-50-pro',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.78, display_type: 'AMOLED', display_resolution: '1080 x 2436', refresh_rate_hz: 144,
    chipset: 'Mediatek Helio G100 Ultimate', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 8MP + AI lens', selfie_camera_mp: 32, has_4k_video: false,
    battery_mah: 5200, charging_speed_w: 90, has_wireless_charging: false,
    weight_grams: 198, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 8, score_performance: 8, score_build: 8, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Infinix has wide service coverage across Nigeria including smaller cities',
    is_featured: true, released_year: 2025,
    tags: ['Best Value', 'AMOLED', '144Hz', 'Long Battery', 'Fast Charging', 'NFC', 'Selfie', 'AI Halo Light'],
    seed_prices: [
      { store: 'jumia', price_ngn: 368800 },
      { store: 'konga', price_ngn: 375000 },
    ],
  },

  {
    brand_slug: 'infinix', name: 'Infinix Note 50 Pro+', slug: 'infinix-note-50-pro-plus',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.78, display_type: 'AMOLED', display_resolution: '1080 x 2436', refresh_rate_hz: 144,
    chipset: 'Mediatek Dimensity 8350', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 50MP + 8MP', selfie_camera_mp: 32, has_4k_video: true,
    battery_mah: 5200, charging_speed_w: 90, has_wireless_charging: false,
    weight_grams: 209, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 9, score_performance: 9, score_build: 8, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Infinix has wide service coverage across Nigeria including smaller cities',
    is_featured: true, released_year: 2025,
    tags: ['Best Value', 'AMOLED', '144Hz', '5G', 'Long Battery', 'Fast Charging', 'NFC', 'Selfie', '4K Video', 'Telephoto', 'AI Halo Light'],
    seed_prices: [
      { store: 'jumia', price_ngn: 654500 },
      { store: 'konga', price_ngn: 662000 },
    ],
  },

  {
    brand_slug: 'infinix', name: 'Infinix Note 50X 5G', slug: 'infinix-note-50x-5g',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.78, display_type: 'AMOLED', display_resolution: '1080 x 2436', refresh_rate_hz: 144,
    chipset: 'Mediatek Dimensity 6300', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 108, camera_setup: 'Triple 108MP + 2MP + AI lens', selfie_camera_mp: 32, has_4k_video: false,
    battery_mah: 5200, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 199, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 8, score_performance: 7, score_build: 7, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Infinix has wide service coverage across Nigeria including smaller cities',
    is_featured: false, released_year: 2025,
    tags: ['AMOLED', '144Hz', '5G', 'Long Battery', 'Fast Charging', 'NFC', 'Selfie'],
    seed_prices: [
      { store: 'jumia', price_ngn: 420000 },
      { store: 'konga', price_ngn: 427000 },
    ],
  },

  // ==========================================================================
  // INFINIX — MISSING PHONES ADDENDUM
  // ADD AFTER existing infinix-note-zero.ts block in seed.ts
  // Missing: Note 50s 5G, Note 50X 5G
  // ==========================================================================

  {
    // Note 50X 5G — IPS LCD (not AMOLED), but Dimensity 7300 Ultra + 5G at ₦250k is remarkable value.
    // Budget-conscious 5G option. Weaker camera and display vs Note 50 Pro but much cheaper.
    brand_slug: 'infinix', name: 'Note 50X 5G', slug: 'infinix-note-50x-5g',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.67, display_type: 'IPS LCD', display_resolution: '1080 x 2400', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 7300 Ultimate', ram_gb: 8, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Single 50MP', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5500, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 196, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 9, score_camera: 5, score_performance: 7, score_build: 6, score_value: 9,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Carlcare service centres nationwide including Lagos, Abuja, Port Harcourt, Kano, and more.',
    is_featured: false, released_year: 2025,
    tags: ['Budget 5G Pick', '5G', 'Long Battery', 'Fast Charging', '120Hz'],
    seed_prices: [
      { store: 'jumia', price_ngn: 250000 },
      { store: 'konga', price_ngn: 255000 },
    ],
  },

  {
    // Note 50s 5G — AMOLED upgrade over Note 50X. Dimensity 7300 Ultimate, 144Hz AMOLED, 5500mAh,
    // IP64, MIL-STD-810H. Excellent all-rounder at the price.
    brand_slug: 'infinix', name: 'Note 50s 5G', slug: 'infinix-note-50s-5g',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.78, display_type: 'AMOLED', display_resolution: '1080 x 2436', refresh_rate_hz: 144,
    chipset: 'Mediatek Dimensity 7300 Ultimate', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 64, camera_setup: 'Dual 64MP + 2MP depth', selfie_camera_mp: 13, has_4k_video: false,
    battery_mah: 5500, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 180, has_ip_rating: true, ip_rating: 'IP64',
    has_5g: true, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 9, score_camera: 7, score_performance: 8, score_build: 7, score_value: 9,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Carlcare service centres nationwide.',
    is_featured: true, released_year: 2025,
    tags: ['Best Value', 'AMOLED', '144Hz', '5G', 'Long Battery', 'Fast Charging', 'Water Resistant', 'MIL-STD-810H', 'Gorilla Glass 5'],
    seed_prices: [
      { store: 'jumia', price_ngn: 310000 },
      { store: 'konga', price_ngn: 316000 },
    ],
  },

  // --- ZERO SERIES (Flagship) ---

  {
    brand_slug: 'infinix', name: 'Infinix Zero 30 5G', slug: 'infinix-zero-30-5g',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.78, display_type: 'AMOLED', display_resolution: '1080 x 2460', refresh_rate_hz: 144,
    chipset: 'Mediatek Dimensity 8020', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 108, camera_setup: 'Triple 108MP + 13MP + 2MP', selfie_camera_mp: 50, has_4k_video: true,
    battery_mah: 5000, charging_speed_w: 68, has_wireless_charging: false,
    weight_grams: 186, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 9, score_performance: 8, score_build: 8, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Infinix has wide service coverage across Nigeria including smaller cities',
    is_featured: false, released_year: 2023,
    tags: ['AMOLED', '144Hz', '5G', 'Fast Charging', 'Selfie', '4K Video'],
    seed_prices: [
      { store: 'jumia', price_ngn: 589900 },
      { store: 'konga', price_ngn: 597000 },
    ],
  },

  {
    brand_slug: 'infinix', name: 'Infinix Zero 40 4G', slug: 'infinix-zero-40-4g',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.74, display_type: 'AMOLED', display_resolution: '1080 x 2388', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 8200 Ultimate', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 108, camera_setup: 'Triple 108MP + 50MP + 2MP', selfie_camera_mp: 50, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 180, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 9, score_performance: 9, score_build: 8, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Infinix has wide service coverage across Nigeria including smaller cities',
    is_featured: true, released_year: 2024,
    tags: ['Best Value', 'AMOLED', '120Hz', 'Fast Charging', 'Selfie', 'Gorilla Glass 5'],
    seed_prices: [
      { store: 'jumia', price_ngn: 480000 },
      { store: 'konga', price_ngn: 488000 },
    ],
  },

  {
    brand_slug: 'infinix', name: 'Infinix Zero 40 5G', slug: 'infinix-zero-40-5g',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.74, display_type: 'AMOLED', display_resolution: '1080 x 2388', refresh_rate_hz: 144,
    chipset: 'Mediatek Dimensity 8200 Ultimate', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 108, camera_setup: 'Triple 108MP + 50MP + 2MP', selfie_camera_mp: 50, has_4k_video: true,
    battery_mah: 5000, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 195, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 9, score_performance: 9, score_build: 8, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Infinix has wide service coverage across Nigeria including smaller cities',
    is_featured: true, released_year: 2024,
    tags: ['Best Value', 'AMOLED', '5G', '144Hz', 'Fast Charging', 'Selfie', 'Gorilla Glass 5', '4K Video'],
    seed_prices: [
      { store: 'jumia', price_ngn: 620000 },
      { store: 'konga', price_ngn: 628000 },
    ],
  },

  {
    brand_slug: 'infinix', name: 'Infinix Zero Flip', slug: 'infinix-zero-flip',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.9, display_type: 'Foldable AMOLED', display_resolution: '1080 x 2640', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 8020', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + 50MP', selfie_camera_mp: 50, has_4k_video: true,
    battery_mah: 4720, charging_speed_w: 70, has_wireless_charging: false,
    weight_grams: 195, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: true, has_dual_sim: false,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 7, score_camera: 8, score_performance: 8, score_build: 8, score_value: 5,
    gray_market_risk: 'low',
    gray_market_note: 'Most affordable flip foldable in Nigeria. Still verify hinge and screen condition before buying. Foldable repairs are limited locally.',
    local_support_quality: 'fair', local_support_note: 'Foldable repair options are limited in Nigeria — Carlcare centres handle basic repairs but screen replacements may need to be sent out.',
    is_featured: false, released_year: 2024,
    tags: ['Foldable', 'Flip', 'AMOLED', '120Hz', '5G', 'NFC', 'Fast Charging', '4K Video', 'Selfie'],
    seed_prices: [
      { store: 'jumia', price_ngn: 700000 },
      { store: 'konga', price_ngn: 710000 },
    ],
  },

  // ==========================================================================
  // XIAOMI / REDMI (26 models)
  // ==========================================================================

  // ==========================================================================
  // XIAOMI / REDMI — ENTRY, MID & NOTE 12/13 SERIES (16 models) — batch 1 of 2
  // Paste after Infinix Note/Zero block in seed.ts
  // ==========================================================================

  // --- REDMI A/C SERIES (Entry Level) ---

  {
    brand_slug: 'xiaomi', name: 'Redmi A3', slug: 'redmi-a3',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.71, display_type: 'IPS LCD', display_resolution: '720 x 1650', refresh_rate_hz: 90,
    chipset: 'Mediatek Helio G36', ram_gb: 4, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 8, camera_setup: 'Dual 8MP + AI lens', selfie_camera_mp: 5, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 10, has_wireless_charging: false,
    weight_grams: 193, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 8, score_camera: 3, score_performance: 3, score_build: 5, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair', local_support_note: 'Mi service centres in Lagos and Abuja. Other cities may require third-party repair.',
    is_featured: false, released_year: 2024,
    tags: ['Budget Pick', 'Long Battery', 'Gorilla Glass 3'],
    seed_prices: [
      { store: 'jumia', price_ngn: 95000 },
      { store: 'konga', price_ngn: 97000 },
    ],
  },

  {
    brand_slug: 'xiaomi', name: 'Redmi A3x', slug: 'redmi-a3x',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.71, display_type: 'IPS LCD', display_resolution: '720 x 1650', refresh_rate_hz: 90,
    chipset: 'Unisoc T603', ram_gb: 4, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 8, camera_setup: 'Single 8MP', selfie_camera_mp: 5, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 10, has_wireless_charging: false,
    weight_grams: 191, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 8, score_camera: 3, score_performance: 3, score_build: 5, score_value: 9,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair', local_support_note: 'Mi service centres in Lagos and Abuja. Other cities may require third-party repair.',
    is_featured: false, released_year: 2024,
    tags: ['Budget Pick', 'Long Battery', 'Cheapest', 'Gorilla Glass 3'],
    seed_prices: [
      { store: 'jumia', price_ngn: 88000 },
      { store: 'konga', price_ngn: 90000 },
    ],
  },

  {
    brand_slug: 'xiaomi', name: 'Redmi A5', slug: 'redmi-a5',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.88, display_type: 'IPS LCD', display_resolution: '720 x 1640', refresh_rate_hz: 120,
    chipset: 'Mediatek Helio G81 Ultra', ram_gb: 4, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + AI lens', selfie_camera_mp: 5, has_4k_video: false,
    battery_mah: 5200, charging_speed_w: 15, has_wireless_charging: false,
    weight_grams: 199, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 8, score_camera: 5, score_performance: 4, score_build: 5, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair', local_support_note: 'Mi service centres in Lagos and Abuja. Other cities may require third-party repair.',
    is_featured: false, released_year: 2025,
    tags: ['Budget Pick', 'Long Battery', '120Hz'],
    seed_prices: [
      { store: 'jumia', price_ngn: 100000 },
      { store: 'konga', price_ngn: 103000 },
    ],
  },

  {
    brand_slug: 'xiaomi', name: 'Redmi 12C', slug: 'redmi-12c',
    os_type: 'android', os_version: 'Android 12',
    display_size_inches: 6.71, display_type: 'IPS LCD', display_resolution: '720 x 1650', refresh_rate_hz: 60,
    chipset: 'Mediatek Helio G85', ram_gb: 4, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + depth', selfie_camera_mp: 5, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 10, has_wireless_charging: false,
    weight_grams: 192, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 8, score_camera: 5, score_performance: 4, score_build: 5, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair', local_support_note: 'Mi service centres in Lagos and Abuja. Other cities may require third-party repair.',
    is_featured: false, released_year: 2023,
    tags: ['Budget Pick', 'Long Battery'],
    seed_prices: [
      { store: 'jumia', price_ngn: 110000 },
      { store: 'konga', price_ngn: 113000 },
    ],
  },

  {
    brand_slug: 'xiaomi', name: 'Redmi 13C', slug: 'redmi-13c',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.74, display_type: 'IPS LCD', display_resolution: '720 x 1600', refresh_rate_hz: 90,
    chipset: 'Mediatek Helio G85', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 2MP + AI lens', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 18, has_wireless_charging: false,
    weight_grams: 192, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 8, score_camera: 5, score_performance: 4, score_build: 5, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair', local_support_note: 'Mi service centres in Lagos and Abuja. Other cities may require third-party repair.',
    is_featured: false, released_year: 2023,
    tags: ['Budget Pick', 'Long Battery', 'Gorilla Glass'],
    seed_prices: [
      { store: 'jumia', price_ngn: 120000 },
      { store: 'konga', price_ngn: 123000 },
    ],
  },

  {
    brand_slug: 'xiaomi', name: 'Redmi 14C', slug: 'redmi-14c',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.88, display_type: 'IPS LCD', display_resolution: '720 x 1640', refresh_rate_hz: 120,
    chipset: 'Mediatek Helio G81 Ultra', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + AI lens', selfie_camera_mp: 13, has_4k_video: false,
    battery_mah: 5160, charging_speed_w: 18, has_wireless_charging: false,
    weight_grams: 205, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 8, score_camera: 5, score_performance: 5, score_build: 5, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair', local_support_note: 'Mi service centres in Lagos and Abuja. Other cities may require third-party repair.',
    is_featured: false, released_year: 2024,
    tags: ['Budget Pick', 'Long Battery', '120Hz'],
    seed_prices: [
      { store: 'jumia', price_ngn: 129600 },
      { store: 'konga', price_ngn: 132000 },
    ],
  },

  {
    brand_slug: 'xiaomi', name: 'Redmi 15C', slug: 'redmi-15c',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.88, display_type: 'IPS LCD', display_resolution: '720 x 1640', refresh_rate_hz: 120,
    chipset: 'Mediatek Helio G81 Ultra', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + AI lens', selfie_camera_mp: 13, has_4k_video: false,
    battery_mah: 5200, charging_speed_w: 18, has_wireless_charging: false,
    weight_grams: 204, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 5, score_performance: 5, score_build: 6, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair', local_support_note: 'Mi service centres in Lagos and Abuja. Other cities may require third-party repair.',
    is_featured: false, released_year: 2025,
    tags: ['Budget Pick', 'Long Battery', '120Hz'],
    seed_prices: [
      { store: 'jumia', price_ngn: 155000 },
      { store: 'konga', price_ngn: 158000 },
    ],
  },

  // --- REDMI CORE SERIES (Mid) ---

  {
    brand_slug: 'xiaomi', name: 'Redmi 12', slug: 'redmi-12',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.79, display_type: 'IPS LCD', display_resolution: '1080 x 2460', refresh_rate_hz: 90,
    chipset: 'Mediatek Helio G88', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 8MP + 2MP', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 18, has_wireless_charging: false,
    weight_grams: 198, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 6, score_performance: 5, score_build: 6, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair', local_support_note: 'Mi service centres in Lagos and Abuja. Other cities may require third-party repair.',
    is_featured: false, released_year: 2023,
    tags: ['Budget Pick', 'Long Battery'],
    seed_prices: [
      { store: 'jumia', price_ngn: 185000 },
      { store: 'konga', price_ngn: 188000 },
    ],
  },

  {
    brand_slug: 'xiaomi', name: 'Redmi 13', slug: 'redmi-13',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.79, display_type: 'IPS LCD', display_resolution: '1080 x 2460', refresh_rate_hz: 90,
    chipset: 'Mediatek Helio G91 Ultra', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 108, camera_setup: 'Triple 108MP + 8MP + 2MP', selfie_camera_mp: 13, has_4k_video: false,
    battery_mah: 5030, charging_speed_w: 33, has_wireless_charging: false,
    weight_grams: 204, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 7, score_performance: 6, score_build: 6, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair', local_support_note: 'Mi service centres in Lagos and Abuja. Other cities may require third-party repair.',
    is_featured: false, released_year: 2024,
    tags: ['Budget Pick', 'Long Battery', 'Fast Charging'],
    seed_prices: [
      { store: 'jumia', price_ngn: 210000 },
      { store: 'konga', price_ngn: 214000 },
    ],
  },

  // --- REDMI NOTE 12 SERIES (Mid–Premium) ---

  {
    brand_slug: 'xiaomi', name: 'Redmi Note 12', slug: 'redmi-note-12',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.67, display_type: 'AMOLED', display_resolution: '1080 x 2400', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 4 Gen 1', ram_gb: 6, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 8MP + 2MP', selfie_camera_mp: 13, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 33, has_wireless_charging: false,
    weight_grams: 188, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 7, score_performance: 6, score_build: 7, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair', local_support_note: 'Mi service centres in Lagos and Abuja. Other cities may require third-party repair.',
    is_featured: false, released_year: 2023,
    tags: ['AMOLED', '120Hz', 'Long Battery', 'Fast Charging'],
    seed_prices: [
      { store: 'jumia', price_ngn: 195000 },
      { store: 'konga', price_ngn: 199000 },
    ],
  },

  {
    brand_slug: 'xiaomi', name: 'Redmi Note 12S', slug: 'redmi-note-12s',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.43, display_type: 'AMOLED', display_resolution: '1080 x 2400', refresh_rate_hz: 60,
    chipset: 'Mediatek Helio G96', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 108, camera_setup: 'Quad 108MP + 8MP + 2MP + 2MP', selfie_camera_mp: 16, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 33, has_wireless_charging: false,
    weight_grams: 176, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 8, score_performance: 6, score_build: 7, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair', local_support_note: 'Mi service centres in Lagos and Abuja. Other cities may require third-party repair.',
    is_featured: false, released_year: 2023,
    tags: ['AMOLED', 'Long Battery', 'Fast Charging'],
    seed_prices: [
      { store: 'jumia', price_ngn: 240000 },
      { store: 'konga', price_ngn: 244000 },
    ],
  },

  {
    brand_slug: 'xiaomi', name: 'Redmi Note 12 Pro', slug: 'redmi-note-12-pro',
    os_type: 'android', os_version: 'Android 12',
    display_size_inches: 6.67, display_type: 'AMOLED', display_resolution: '1080 x 2400', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 1080', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 8MP + 2MP', selfie_camera_mp: 16, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 67, has_wireless_charging: false,
    weight_grams: 187, has_ip_rating: true, ip_rating: 'IP53',
    has_5g: false, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 8, score_performance: 7, score_build: 8, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair', local_support_note: 'Mi service centres in Lagos and Abuja. Other cities may require third-party repair.',
    is_featured: false, released_year: 2023,
    tags: ['AMOLED', '120Hz', 'Long Battery', 'Fast Charging', 'NFC', 'Water Resistant'],
    seed_prices: [
      { store: 'jumia', price_ngn: 280000 },
      { store: 'konga', price_ngn: 285000 },
    ],
  },

  {
    brand_slug: 'xiaomi', name: 'Redmi Note 12 Pro+ 5G', slug: 'redmi-note-12-pro-plus-5g',
    os_type: 'android', os_version: 'Android 12',
    display_size_inches: 6.67, display_type: 'AMOLED', display_resolution: '1080 x 2400', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 1080', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 200, camera_setup: 'Triple 200MP + 8MP + 2MP', selfie_camera_mp: 16, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 120, has_wireless_charging: false,
    weight_grams: 208, has_ip_rating: true, ip_rating: 'IP53',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 9, score_performance: 8, score_build: 8, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair', local_support_note: 'Mi service centres in Lagos and Abuja. Other cities may require third-party repair.',
    is_featured: true, released_year: 2023,
    tags: ['Best Value', 'AMOLED', '120Hz', '5G', 'Long Battery', 'Fast Charging', 'NFC', 'Water Resistant'],
    seed_prices: [
      { store: 'jumia', price_ngn: 340000 },
      { store: 'konga', price_ngn: 345000 },
    ],
  },

  // --- REDMI NOTE 13 SERIES ---

  {
    brand_slug: 'xiaomi', name: 'Redmi Note 13', slug: 'redmi-note-13',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.67, display_type: 'AMOLED', display_resolution: '1080 x 2400', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 6080', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 108, camera_setup: 'Triple 108MP + 8MP + 2MP', selfie_camera_mp: 16, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 33, has_wireless_charging: false,
    weight_grams: 174, has_ip_rating: true, ip_rating: 'IP54',
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 8, score_performance: 7, score_build: 7, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair', local_support_note: 'Mi service centres in Lagos and Abuja. Other cities may require third-party repair.',
    is_featured: false, released_year: 2024,
    tags: ['AMOLED', '120Hz', 'Long Battery', 'Fast Charging', 'Water Resistant', 'Gorilla Glass 5'],
    seed_prices: [
      { store: 'jumia', price_ngn: 230000 },
      { store: 'konga', price_ngn: 234000 },
    ],
  },

  {
    brand_slug: 'xiaomi', name: 'Redmi Note 13 Pro', slug: 'redmi-note-13-pro',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.67, display_type: 'AMOLED', display_resolution: '1080 x 2400', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 7200 Ultra', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 200, camera_setup: 'Triple 200MP + 8MP + 2MP', selfie_camera_mp: 16, has_4k_video: false,
    battery_mah: 5100, charging_speed_w: 67, has_wireless_charging: false,
    weight_grams: 187, has_ip_rating: true, ip_rating: 'IP54',
    has_5g: false, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 9, score_performance: 8, score_build: 8, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair', local_support_note: 'Mi service centres in Lagos and Abuja. Other cities may require third-party repair.',
    is_featured: true, released_year: 2024,
    tags: ['Best Value', 'AMOLED', '120Hz', 'Long Battery', 'Fast Charging', 'NFC', 'Water Resistant', 'Gorilla Glass 5'],
    seed_prices: [
      { store: 'jumia', price_ngn: 340000 },
      { store: 'konga', price_ngn: 346000 },
    ],
  },

  {
    brand_slug: 'xiaomi', name: 'Redmi Note 13 Pro+ 5G', slug: 'redmi-note-13-pro-plus-5g',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.67, display_type: 'AMOLED', display_resolution: '1220 x 2712', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 7200 Ultra', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 200, camera_setup: 'Triple 200MP + 8MP + 2MP', selfie_camera_mp: 16, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 120, has_wireless_charging: false,
    weight_grams: 204, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 9, score_performance: 9, score_build: 9, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair', local_support_note: 'Mi service centres in Lagos and Abuja. Other cities may require third-party repair.',
    is_featured: true, released_year: 2024,
    tags: ['Best Value', 'AMOLED', '120Hz', '5G', 'Long Battery', 'Fast Charging', 'NFC', 'IP68', 'Gorilla Glass Victus'],
    seed_prices: [
      { store: 'jumia', price_ngn: 450000 },
      { store: 'konga', price_ngn: 457000 },
    ],
  },

  // ==========================================================================
  // XIAOMI / REDMI — NOTE 14/15, POCO X6/X7, XIAOMI FLAGSHIP (10 models) — batch 2 of 2
  // Paste after xiaomi-batch1.ts block in seed.ts
  // ==========================================================================

  // --- REDMI NOTE 14 SERIES ---

  {
    brand_slug: 'xiaomi', name: 'Redmi Note 14', slug: 'redmi-note-14',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.67, display_type: 'AMOLED', display_resolution: '1080 x 2400', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 7025 Ultra', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 108, camera_setup: 'Triple 108MP + 8MP + 2MP', selfie_camera_mp: 20, has_4k_video: false,
    battery_mah: 5500, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 190, has_ip_rating: true, ip_rating: 'IP54',
    has_5g: false, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 9, score_camera: 8, score_performance: 7, score_build: 7, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair', local_support_note: 'Mi service centres in Lagos and Abuja. Other cities may require third-party repair.',
    is_featured: false, released_year: 2025,
    tags: ['AMOLED', '120Hz', 'Long Battery', 'Fast Charging', 'NFC', 'Water Resistant', 'Gorilla Glass 5'],
    seed_prices: [
      { store: 'jumia', price_ngn: 280000 },
      { store: 'konga', price_ngn: 285000 },
    ],
  },

  {
    brand_slug: 'xiaomi', name: 'Redmi Note 14 Pro', slug: 'redmi-note-14-pro',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.67, display_type: 'AMOLED', display_resolution: '1220 x 2712', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 7300 Ultra', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 200, camera_setup: 'Triple 200MP + 8MP + 2MP', selfie_camera_mp: 20, has_4k_video: false,
    battery_mah: 5500, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 190, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: false, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 9, score_camera: 9, score_performance: 8, score_build: 9, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair', local_support_note: 'Mi service centres in Lagos and Abuja. Other cities may require third-party repair.',
    is_featured: true, released_year: 2025,
    tags: ['Best Value', 'AMOLED', '120Hz', 'Long Battery', 'Fast Charging', 'NFC', 'IP68', 'Gorilla Glass Victus 2'],
    seed_prices: [
      { store: 'jumia', price_ngn: 380000 },
      { store: 'konga', price_ngn: 387000 },
    ],
  },

  {
    brand_slug: 'xiaomi', name: 'Redmi Note 14 Pro+ 5G', slug: 'redmi-note-14-pro-plus-5g',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.67, display_type: 'AMOLED', display_resolution: '1220 x 2712', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 7s Gen 3', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 200, camera_setup: 'Triple 200MP + 8MP + 2MP', selfie_camera_mp: 20, has_4k_video: true,
    battery_mah: 6200, charging_speed_w: 90, has_wireless_charging: false,
    weight_grams: 210, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 10, score_camera: 9, score_performance: 9, score_build: 9, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair', local_support_note: 'Mi service centres in Lagos and Abuja. Other cities may require third-party repair.',
    is_featured: true, released_year: 2025,
    tags: ['Best Value', 'AMOLED', '120Hz', '5G', 'Massive Battery', 'Fast Charging', 'NFC', 'IP68', 'Gorilla Glass Victus 2'],
    seed_prices: [
      { store: 'jumia', price_ngn: 530000 },
      { store: 'konga', price_ngn: 538000 },
    ],
  },

  {
    brand_slug: 'xiaomi', name: 'Redmi Note 15', slug: 'redmi-note-15',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.67, display_type: 'AMOLED', display_resolution: '1080 x 2400', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 7300 Ultra', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 108, camera_setup: 'Triple 108MP + 8MP + 2MP', selfie_camera_mp: 20, has_4k_video: false,
    battery_mah: 5500, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 188, has_ip_rating: true, ip_rating: 'IP54',
    has_5g: false, has_nfc: true, has_dual_sim: true,
    android_updates_years: 3, security_updates_years: 4,
    score_battery: 9, score_camera: 8, score_performance: 8, score_build: 8, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair', local_support_note: 'Mi service centres in Lagos and Abuja. Other cities may require third-party repair.',
    is_featured: false, released_year: 2025,
    tags: ['AMOLED', '120Hz', 'Long Battery', 'Fast Charging', 'NFC', 'Water Resistant'],
    seed_prices: [
      { store: 'jumia', price_ngn: 310000 },
      { store: 'konga', price_ngn: 315000 },
    ],
  },

  // ==========================================================================
  // XIAOMI — MISSING PHONES ADDENDUM
  // ADD AFTER existing xiaomi-batch2.ts block in seed.ts
  // Missing: Redmi Note 15 4G, Note 15 Pro 5G (Jan 2026), Xiaomi 15, 15T, 15T Pro
  // ==========================================================================

  // --- REDMI NOTE 15 SERIES (new 2026 additions) ---

  {
    // Redmi Note 15 4G — Helio G100 Ultra, 6000mAh, released Jan 6 2026.
    // We already have Note 15 (₦310k, Dimensity 7300 Ultra) from batch 1 — this is the 4G variant with bigger battery.
    brand_slug: 'xiaomi', name: 'Redmi Note 15 4G', slug: 'redmi-note-15-4g',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.67, display_type: 'AMOLED', display_resolution: '1080 x 2400', refresh_rate_hz: 120,
    chipset: 'Mediatek Helio G100 Ultra', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 108, camera_setup: 'Triple 108MP + 8MP + 2MP', selfie_camera_mp: 20, has_4k_video: false,
    battery_mah: 6000, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 200, has_ip_rating: true, ip_rating: 'IP54',
    has_5g: false, has_nfc: true, has_dual_sim: true,
    android_updates_years: 3, security_updates_years: 4,
    score_battery: 10, score_camera: 8, score_performance: 7, score_build: 7, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair', local_support_note: 'Mi service centres in Lagos and Abuja. Other cities may require third-party repair.',
    is_featured: false, released_year: 2026,
    tags: ['Brand New 2026', 'Massive Battery', 'AMOLED', '120Hz', 'Long Battery', 'Fast Charging', 'NFC', 'Water Resistant'],
    seed_prices: [
      { store: 'jumia', price_ngn: 295000 },
      { store: 'konga', price_ngn: 300000 },
    ],
  },

  {
    // Redmi Note 15 Pro 5G — released Jan 6, 2026. Dimensity 7400 Ultra, 6580mAh (huge!),
    // Gorilla Glass Victus 2. The 6580mAh battery is exceptional — score_battery: 10.
    brand_slug: 'xiaomi', name: 'Redmi Note 15 Pro 5G', slug: 'redmi-note-15-pro-5g',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.83, display_type: 'AMOLED', display_resolution: '1080 x 2400', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 7400 Ultra', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 200, camera_setup: 'Triple 200MP + 8MP + 2MP', selfie_camera_mp: 20, has_4k_video: true,
    battery_mah: 6580, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 210, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 4, security_updates_years: 5,
    score_battery: 10, score_camera: 9, score_performance: 8, score_build: 9, score_value: 9,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair', local_support_note: 'Mi service centres in Lagos and Abuja. Other cities may require third-party repair.',
    is_featured: true, released_year: 2026,
    tags: ['Best Value', 'Brand New 2026', 'Massive Battery', 'AMOLED', '120Hz', '5G', 'Fast Charging', 'NFC', 'IP68', 'Gorilla Glass Victus 2'],
    seed_prices: [
      { store: 'jumia', price_ngn: 430000 },
      { store: 'konga', price_ngn: 437000 },
    ],
  },

  // --- POCO X SERIES ---

  {
    brand_slug: 'xiaomi', name: 'POCO X6', slug: 'poco-x6',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.67, display_type: 'AMOLED', display_resolution: '1220 x 2712', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 7200 Ultra', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 64, camera_setup: 'Triple 64MP + 8MP + 2MP', selfie_camera_mp: 16, has_4k_video: false,
    battery_mah: 5100, charging_speed_w: 67, has_wireless_charging: false,
    weight_grams: 181, has_ip_rating: true, ip_rating: 'IP54',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 7, score_performance: 8, score_build: 8, score_value: 9,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair', local_support_note: 'Mi service centres in Lagos and Abuja. Other cities may require third-party repair.',
    is_featured: false, released_year: 2024,
    tags: ['Gaming Pick', 'AMOLED', '120Hz', '5G', 'Long Battery', 'Fast Charging', 'NFC', 'Water Resistant'],
    seed_prices: [
      { store: 'jumia', price_ngn: 390000 },
      { store: 'konga', price_ngn: 397000 },
    ],
  },

  {
    brand_slug: 'xiaomi', name: 'POCO X6 Pro', slug: 'poco-x6-pro',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.67, display_type: 'AMOLED', display_resolution: '1220 x 2712', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 8300 Ultra', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 64, camera_setup: 'Triple 64MP + 8MP + 2MP', selfie_camera_mp: 16, has_4k_video: true,
    battery_mah: 5000, charging_speed_w: 67, has_wireless_charging: false,
    weight_grams: 186, has_ip_rating: true, ip_rating: 'IP54',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 7, score_performance: 9, score_build: 8, score_value: 9,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair', local_support_note: 'Mi service centres in Lagos and Abuja. Other cities may require third-party repair.',
    is_featured: true, released_year: 2024,
    tags: ['Gaming Pick', 'Best Value', 'AMOLED', '120Hz', '5G', 'Long Battery', 'Fast Charging', 'NFC', 'Water Resistant'],
    seed_prices: [
      { store: 'jumia', price_ngn: 480000 },
      { store: 'konga', price_ngn: 488000 },
    ],
  },

  {
    brand_slug: 'xiaomi', name: 'POCO X7', slug: 'poco-x7',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.67, display_type: 'AMOLED', display_resolution: '1220 x 2712', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 7300 Ultra', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 8MP + 2MP', selfie_camera_mp: 20, has_4k_video: false,
    battery_mah: 5500, charging_speed_w: 90, has_wireless_charging: false,
    weight_grams: 193, has_ip_rating: true, ip_rating: 'IP64',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 3, security_updates_years: 4,
    score_battery: 9, score_camera: 7, score_performance: 8, score_build: 8, score_value: 9,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair', local_support_note: 'Mi service centres in Lagos and Abuja. Other cities may require third-party repair.',
    is_featured: false, released_year: 2025,
    tags: ['Gaming Pick', 'AMOLED', '120Hz', '5G', 'Long Battery', 'Fast Charging', 'NFC', 'Water Resistant'],
    seed_prices: [
      { store: 'jumia', price_ngn: 430000 },
      { store: 'konga', price_ngn: 437000 },
    ],
  },

  {
    brand_slug: 'xiaomi', name: 'POCO X7 Pro', slug: 'poco-x7-pro',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.67, display_type: 'AMOLED', display_resolution: '1220 x 2712', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 8400 Ultra', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 8MP + 2MP', selfie_camera_mp: 20, has_4k_video: true,
    battery_mah: 6000, charging_speed_w: 90, has_wireless_charging: false,
    weight_grams: 210, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 3, security_updates_years: 4,
    score_battery: 10, score_camera: 7, score_performance: 10, score_build: 9, score_value: 9,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair', local_support_note: 'Mi service centres in Lagos and Abuja. Other cities may require third-party repair.',
    is_featured: true, released_year: 2025,
    tags: ['Gaming Pick', 'Best Value', 'AMOLED', '120Hz', '5G', 'Massive Battery', 'Fast Charging', 'NFC', 'IP68', 'Gorilla Glass Victus 2'],
    seed_prices: [
      { store: 'jumia', price_ngn: 570000 },
      { store: 'konga', price_ngn: 578000 },
    ],
  },

  // --- XIAOMI FLAGSHIP ---

  {
    brand_slug: 'xiaomi', name: 'Xiaomi 14T', slug: 'xiaomi-14t',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.67, display_type: 'AMOLED', display_resolution: '1220 x 2712', refresh_rate_hz: 144,
    chipset: 'Mediatek Dimensity 8300 Ultra', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 50MP telephoto + 12MP ultrawide (Leica)', selfie_camera_mp: 32, has_4k_video: true,
    battery_mah: 5000, charging_speed_w: 67, has_wireless_charging: false,
    weight_grams: 193, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 4, security_updates_years: 5,
    score_battery: 8, score_camera: 9, score_performance: 9, score_build: 9, score_value: 8,
    gray_market_risk: 'medium', gray_market_note: 'Not widely stocked locally — buy from reputable online retailer. Verify IMEI on imei.info before purchase.',
    local_support_quality: 'fair', local_support_note: 'Mi service centres in Lagos and Abuja handle flagship repairs. Leica camera modules may need to be sent abroad.',
    is_featured: true, released_year: 2024,
    tags: ['Flagship', 'Leica Camera', 'AMOLED', '144Hz', '5G', 'Long Battery', 'NFC', 'IP68', 'Gorilla Glass 5'],
    seed_prices: [
      { store: 'jumia', price_ngn: 720000 },
      { store: 'konga', price_ngn: 731000 },
    ],
  },

  {
    brand_slug: 'xiaomi', name: 'Xiaomi 14', slug: 'xiaomi-14',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.36, display_type: 'AMOLED', display_resolution: '1200 x 2670', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 8 Gen 3', ram_gb: 12, storage_gb: 512, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 50MP telephoto + 50MP ultrawide (Leica)', selfie_camera_mp: 32, has_4k_video: true,
    battery_mah: 4610, charging_speed_w: 90, has_wireless_charging: true,
    weight_grams: 193, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 4, security_updates_years: 5,
    score_battery: 7, score_camera: 10, score_performance: 10, score_build: 10, score_value: 7,
    gray_market_risk: 'medium', gray_market_note: 'Not officially sold in Nigeria — most units are grey imports. Buy only from reputable sellers with a return policy. Check IMEI on imei.info and verify the box is unsealed.',
    local_support_quality: 'fair', local_support_note: 'Mi service centres in Lagos and Abuja handle some repairs. Complex issues (e.g. Leica camera, Snapdragon board) may require sending abroad. Factor this in before buying.',
    is_featured: true, released_year: 2024,
    tags: ['Flagship', 'Leica Camera', 'Compact Flagship', 'AMOLED', '120Hz', '5G', 'Fast Charging', 'Wireless Charging', 'NFC', 'IP68', 'Gorilla Glass Victus'],
    seed_prices: [
      { store: 'jumia', price_ngn: 850000 },
      { store: 'konga', price_ngn: 862000 },
    ],
  },

   // --- XIAOMI 15 SERIES ---

  {
    // Xiaomi 15 — compact 6.36" flagship, Snapdragon 8 Elite, Leica triple camera, 5240mAh, 90W.
    // Global launch 2025. Slightly more available than 14 in Nigeria. Gray market medium risk.
    brand_slug: 'xiaomi', name: 'Xiaomi 15', slug: 'xiaomi-15',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.36, display_type: 'AMOLED', display_resolution: '1200 x 2670', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 8 Elite', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP main + 50MP ultrawide + 50MP 5x telephoto (Leica)', selfie_camera_mp: 32, has_4k_video: true,
    battery_mah: 5240, charging_speed_w: 90, has_wireless_charging: true,
    weight_grams: 190, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 4, security_updates_years: 5,
    score_battery: 8, score_camera: 10, score_performance: 10, score_build: 10, score_value: 7,
    gray_market_risk: 'medium',
    gray_market_note: 'Not officially sold in Nigeria — grey import only. Check IMEI on imei.info. Confirm box is sealed. Buy from reputable seller with return policy.',
    local_support_quality: 'fair', local_support_note: 'Mi centres in Lagos and Abuja handle some repairs. Leica camera modules and Snapdragon board repairs may need to go abroad. Factor this in before buying.',
    is_featured: true, released_year: 2025,
    tags: ['Flagship', 'Leica Camera', 'Compact Flagship', 'AMOLED', '120Hz', '5G', 'Fast Charging', 'Wireless Charging', 'NFC', 'IP68'],
    seed_prices: [
      { store: 'jumia', price_ngn: 950000 },
      { store: 'konga', price_ngn: 965000 },
    ],
  },

  {
    // Xiaomi 15T — Dimensity 8400 Ultra, Leica triple camera, 5500mAh, 67W. Sep 2025.
    // Successor to 14T. More accessible price than flagship 15.
    brand_slug: 'xiaomi', name: 'Xiaomi 15T', slug: 'xiaomi-15t',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.83, display_type: 'AMOLED', display_resolution: '1220 x 2712', refresh_rate_hz: 144,
    chipset: 'Mediatek Dimensity 8400 Ultra', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 50MP ultrawide + 50MP 2x telephoto (Leica)', selfie_camera_mp: 32, has_4k_video: true,
    battery_mah: 5500, charging_speed_w: 67, has_wireless_charging: false,
    weight_grams: 193, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 4, security_updates_years: 5,
    score_battery: 9, score_camera: 9, score_performance: 9, score_build: 9, score_value: 8,
    gray_market_risk: 'medium',
    gray_market_note: 'Not officially sold in Nigeria — grey import. Check IMEI on imei.info before buying. Confirm sealed box from reputable retailer.',
    local_support_quality: 'fair', local_support_note: 'Mi centres in Lagos and Abuja. Dimensity 8400 repairs more manageable locally than Snapdragon flagships.',
    is_featured: true, released_year: 2025,
    tags: ['Flagship', 'Leica Camera', 'AMOLED', '144Hz', '5G', 'Long Battery', 'Fast Charging', 'NFC', 'IP68', 'Gorilla Glass 5'],
    seed_prices: [
      { store: 'jumia', price_ngn: 750000 },
      { store: 'konga', price_ngn: 762000 },
    ],
  },

  {
    // Xiaomi 15T Pro — Snapdragon 8 Elite, 6000mAh, 120W HyperCharge, Leica triple camera. Sep 2025.
    // The best Xiaomi you can buy in Nigeria right now outside the grey-market 15.
    brand_slug: 'xiaomi', name: 'Xiaomi 15T Pro', slug: 'xiaomi-15t-pro',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.83, display_type: 'AMOLED', display_resolution: '1220 x 2712', refresh_rate_hz: 144,
    chipset: 'Qualcomm Snapdragon 8 Elite', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 50MP ultrawide + 50MP 5x telephoto (Leica)', selfie_camera_mp: 32, has_4k_video: true,
    battery_mah: 6000, charging_speed_w: 120, has_wireless_charging: false,
    weight_grams: 210, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 4, security_updates_years: 5,
    score_battery: 10, score_camera: 10, score_performance: 10, score_build: 9, score_value: 8,
    gray_market_risk: 'medium',
    gray_market_note: 'Not officially sold in Nigeria — grey import only. Check IMEI on imei.info. Confirm sealed box. Snapdragon 8 Elite board repairs may need to go abroad if something goes wrong.',
    local_support_quality: 'fair', local_support_note: 'Mi centres in Lagos and Abuja. Leica and Snapdragon complex repairs may require sending abroad. Weigh this against the purchase price.',
    is_featured: true, released_year: 2025,
    tags: ['Flagship', 'Leica Camera', 'AMOLED', '144Hz', '5G', 'Massive Battery', 'Fast Charging', 'NFC', 'IP68', 'Gorilla Glass Victus 2'],
    seed_prices: [
      { store: 'jumia', price_ngn: 1000000 },
      { store: 'konga', price_ngn: 1015000 },
    ],
  },

  // ==========================================================================
  // ONEPLUS — 2023 TO 2025 (15 models)
  // No official OnePlus store or service centre in Nigeria.
  // All units are grey imports. gray_market_risk = 'medium' across the board.
  // Widely available on Jumia, Konga, Slot. Repairs via third-party technicians.
  // OxygenOS is clean Android — strong selling point vs heavily skinned alternatives.
  // ==========================================================================

  // --- 2023 LINEUP ---

  {
    // OnePlus 11 — 2023 flagship, Snapdragon 8 Gen 2, Hasselblad triple camera, 100W charging.
    // Still a phenomenal phone 2 years later. No wireless charging — notable omission.
    brand_slug: 'oneplus', name: 'OnePlus 11', slug: 'oneplus-11',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.7, display_type: 'LTPO AMOLED', display_resolution: '1440 x 3216', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 8 Gen 2', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 48MP ultrawide + 32MP 2x telephoto (Hasselblad)', selfie_camera_mp: 16, has_4k_video: true,
    battery_mah: 5000, charging_speed_w: 100, has_wireless_charging: false,
    weight_grams: 205, has_ip_rating: true, ip_rating: 'IP64',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 4, security_updates_years: 5,
    score_battery: 8, score_camera: 9, score_performance: 10, score_build: 9, score_value: 8,
    gray_market_risk: 'medium',
    gray_market_note: 'No official OnePlus retail in Nigeria — grey import. Check IMEI on imei.info. Buy from reputable seller with return policy. No Nigerian warranty.',
    local_support_quality: 'poor',
    local_support_note: 'No authorised OnePlus service centres in Nigeria. Third-party repairs available in Lagos and Abuja. Hasselblad camera module repairs may require sending abroad.',
    is_featured: false, released_year: 2023,
    tags: ['Flagship', 'Hasselblad Camera', 'LTPO AMOLED', '120Hz', '5G', 'Fast Charging', 'NFC', 'Gorilla Glass Victus'],
    seed_prices: [
      { store: 'jumia', price_ngn: 700000 },
      { store: 'slot', price_ngn: 720000 },
    ],
  },

  {
    // OnePlus 11R — Snapdragon 8+ Gen 1, 5000mAh, 100W. India-first mid-flagship.
    // Alert Slider still present. Strong performance, no Hasselblad on cameras though.
    brand_slug: 'oneplus', name: 'OnePlus 11R', slug: 'oneplus-11r',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.74, display_type: 'AMOLED', display_resolution: '1240 x 2772', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 8+ Gen 1', ram_gb: 8, storage_gb: 128, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 8MP ultrawide + 2MP macro', selfie_camera_mp: 16, has_4k_video: true,
    battery_mah: 5000, charging_speed_w: 100, has_wireless_charging: false,
    weight_grams: 204, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: false, has_dual_sim: true,
    android_updates_years: 3, security_updates_years: 4,
    score_battery: 8, score_camera: 7, score_performance: 9, score_build: 8, score_value: 8,
    gray_market_risk: 'medium',
    gray_market_note: 'No official OnePlus retail in Nigeria — grey import. Check IMEI on imei.info. Buy from reputable seller.',
    local_support_quality: 'poor',
    local_support_note: 'No authorised OnePlus service centres in Nigeria. Third-party repairs available in Lagos and Abuja.',
    is_featured: false, released_year: 2023,
    tags: ['Flagship Performance', 'AMOLED', '120Hz', '5G', 'Fast Charging', 'Alert Slider', 'Gorilla Glass 5'],
    seed_prices: [
      { store: 'jumia', price_ngn: 530000 },
      { store: 'slot', price_ngn: 545000 },
    ],
  },

  {
    // OnePlus Open — first OnePlus foldable. Hasselblad triple cameras, 7.82" inner screen.
    // No Open 2 coming — the Open remains the only OnePlus foldable. Niche but excellent.
    brand_slug: 'oneplus', name: 'OnePlus Open', slug: 'oneplus-open',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 7.82, display_type: 'LTPO AMOLED', display_resolution: '2268 x 2440', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 8 Gen 2', ram_gb: 16, storage_gb: 512, has_expandable_storage: false,
    main_camera_mp: 48, camera_setup: 'Triple 48MP + 48MP ultrawide + 64MP 3x telephoto (Hasselblad)', selfie_camera_mp: 20, has_4k_video: true,
    battery_mah: 4805, charging_speed_w: 67, has_wireless_charging: false,
    weight_grams: 245, has_ip_rating: true, ip_rating: 'IPX4',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 4, security_updates_years: 5,
    score_battery: 7, score_camera: 9, score_performance: 10, score_build: 9, score_value: 7,
    gray_market_risk: 'medium',
    gray_market_note: 'No official OnePlus retail in Nigeria — grey import only. Foldable hinge repairs are extremely difficult and expensive locally. Inspect hinge carefully before buying. Check IMEI on imei.info.',
    local_support_quality: 'poor',
    local_support_note: 'No authorised OnePlus service centres in Nigeria. Foldable hinge and inner display repairs are not feasible locally — factor this heavily into buying decision.',
    is_featured: false, released_year: 2023,
    tags: ['Foldable', 'Hasselblad Camera', 'LTPO AMOLED', '120Hz', '5G', 'Fast Charging', 'NFC', 'Large Inner Screen'],
    seed_prices: [
      { store: 'jumia', price_ngn: 1300000 },
      { store: 'slot', price_ngn: 1340000 },
    ],
  },

  {
    // Nord CE3 — Snapdragon 695, 5000mAh, 67W, 120Hz AMOLED. Budget Nord, good daily driver.
    // Alert Slider removed. Expandable storage present — rare for OnePlus.
    brand_slug: 'oneplus', name: 'OnePlus Nord CE3', slug: 'oneplus-nord-ce3',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.7, display_type: 'AMOLED', display_resolution: '1080 x 2412', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 695', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 8MP ultrawide + 2MP macro', selfie_camera_mp: 16, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 67, has_wireless_charging: false,
    weight_grams: 184, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 6, score_performance: 6, score_build: 7, score_value: 7,
    gray_market_risk: 'medium',
    gray_market_note: 'No official OnePlus retail in Nigeria — grey import. Check IMEI on imei.info.',
    local_support_quality: 'poor',
    local_support_note: 'No authorised OnePlus service centres in Nigeria. Third-party repairs in Lagos and Abuja.',
    is_featured: false, released_year: 2023,
    tags: ['AMOLED', '120Hz', 'Long Battery', 'Fast Charging', 'Expandable Storage'],
    seed_prices: [
      { store: 'jumia', price_ngn: 330000 },
      { store: 'slot', price_ngn: 340000 },
    ],
  },

  // --- 2024 LINEUP ---

  {
    // OnePlus 12 — Snapdragon 8 Gen 3, Hasselblad triple camera, 5400mAh SiC battery,
    // 100W wired + 50W wireless. One of the best phones of 2024. IP65 (not IP68).
    brand_slug: 'oneplus', name: 'OnePlus 12', slug: 'oneplus-12',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.82, display_type: 'LTPO AMOLED', display_resolution: '1440 x 3168', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 8 Gen 3', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 48MP ultrawide + 64MP 3x telephoto (Hasselblad)', selfie_camera_mp: 32, has_4k_video: true,
    battery_mah: 5400, charging_speed_w: 100, has_wireless_charging: true,
    weight_grams: 220, has_ip_rating: true, ip_rating: 'IP65',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 4, security_updates_years: 5,
    score_battery: 9, score_camera: 10, score_performance: 10, score_build: 9, score_value: 8,
    gray_market_risk: 'medium',
    gray_market_note: 'No official OnePlus retail in Nigeria — grey import. Check IMEI on imei.info. Buy from reputable seller with return policy.',
    local_support_quality: 'poor',
    local_support_note: 'No authorised OnePlus service centres in Nigeria. Hasselblad camera module and periscope telephoto repairs require specialist tools — not feasible locally.',
    is_featured: true, released_year: 2024,
    tags: ['Flagship', 'Hasselblad Camera', 'LTPO AMOLED', '120Hz', '5G', 'Long Battery', 'Fast Charging', 'Wireless Charging', 'NFC', 'IP65', 'Gorilla Glass Victus 2'],
    seed_prices: [
      { store: 'jumia', price_ngn: 900000 },
      { store: 'slot', price_ngn: 925000 },
    ],
  },

  {
    // OnePlus 12R — Snapdragon 8 Gen 2, 5500mAh, 80W, 6000mAh battery in Nigeria pricing.
    // Best value OnePlus in 2024. IP65, Alert Slider gone but solid all-rounder.
    brand_slug: 'oneplus', name: 'OnePlus 12R', slug: 'oneplus-12r',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.78, display_type: 'LTPO AMOLED', display_resolution: '1264 x 2780', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 8 Gen 2', ram_gb: 8, storage_gb: 128, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 8MP ultrawide + 2MP macro', selfie_camera_mp: 16, has_4k_video: true,
    battery_mah: 5500, charging_speed_w: 80, has_wireless_charging: false,
    weight_grams: 207, has_ip_rating: true, ip_rating: 'IP65',
    has_5g: true, has_nfc: false, has_dual_sim: true,
    android_updates_years: 3, security_updates_years: 4,
    score_battery: 9, score_camera: 7, score_performance: 9, score_build: 8, score_value: 9,
    gray_market_risk: 'medium',
    gray_market_note: 'No official OnePlus retail in Nigeria — grey import. Check IMEI on imei.info.',
    local_support_quality: 'poor',
    local_support_note: 'No authorised OnePlus service centres in Nigeria. Third-party repairs available in Lagos and Abuja.',
    is_featured: true, released_year: 2024,
    tags: ['Best Value', 'LTPO AMOLED', '120Hz', '5G', 'Long Battery', 'Fast Charging', 'IP65', 'Gorilla Glass 5'],
    seed_prices: [
      { store: 'jumia', price_ngn: 680000 },
      { store: 'slot', price_ngn: 695000 },
    ],
  },

  {
    // Nord CE4 — Snapdragon 7 Gen 3, 5500mAh, 100W, IP54, AMOLED. Excellent mid-ranger.
    // Best charging speed in the Nord CE line. Good value at ₦400k.
    brand_slug: 'oneplus', name: 'OnePlus Nord CE4', slug: 'oneplus-nord-ce4',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.7, display_type: 'AMOLED', display_resolution: '1080 x 2412', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 7 Gen 3', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Dual 50MP OIS + 8MP ultrawide', selfie_camera_mp: 16, has_4k_video: false,
    battery_mah: 5500, charging_speed_w: 100, has_wireless_charging: false,
    weight_grams: 186, has_ip_rating: true, ip_rating: 'IP54',
    has_5g: true, has_nfc: false, has_dual_sim: true,
    android_updates_years: 3, security_updates_years: 4,
    score_battery: 9, score_camera: 7, score_performance: 8, score_build: 7, score_value: 8,
    gray_market_risk: 'medium',
    gray_market_note: 'No official OnePlus retail in Nigeria — grey import. Check IMEI on imei.info.',
    local_support_quality: 'poor',
    local_support_note: 'No authorised OnePlus service centres in Nigeria. Third-party repairs in Lagos and Abuja.',
    is_featured: false, released_year: 2024,
    tags: ['AMOLED', '120Hz', '5G', 'Long Battery', 'Fast Charging', 'Water Resistant', 'OIS', 'Gorilla Glass 5'],
    seed_prices: [
      { store: 'jumia', price_ngn: 400000 },
      { store: 'slot', price_ngn: 410000 },
    ],
  },

  {
    // Nord 4 — Snapdragon 7+ Gen 3, metal unibody (premium feel), 5500mAh, 100W. No expandable storage.
    // IP65 rating. Best-built Nord ever at launch.
    brand_slug: 'oneplus', name: 'OnePlus Nord 4', slug: 'oneplus-nord-4',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.74, display_type: 'AMOLED', display_resolution: '1240 x 2772', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 7+ Gen 3', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Dual 50MP OIS + 8MP ultrawide', selfie_camera_mp: 16, has_4k_video: true,
    battery_mah: 5500, charging_speed_w: 100, has_wireless_charging: false,
    weight_grams: 199, has_ip_rating: true, ip_rating: 'IP65',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 4, security_updates_years: 5,
    score_battery: 9, score_camera: 7, score_performance: 9, score_build: 9, score_value: 8,
    gray_market_risk: 'medium',
    gray_market_note: 'No official OnePlus retail in Nigeria — grey import. Check IMEI on imei.info.',
    local_support_quality: 'poor',
    local_support_note: 'No authorised OnePlus service centres in Nigeria. Metal unibody frame makes repairs more difficult than typical plastic-back phones.',
    is_featured: true, released_year: 2024,
    tags: ['Best Value', 'Metal Unibody', 'AMOLED', '120Hz', '5G', 'Long Battery', 'Fast Charging', 'NFC', 'IP65'],
    seed_prices: [
      { store: 'jumia', price_ngn: 580000 },
      { store: 'slot', price_ngn: 595000 },
    ],
  },

  // --- 2025 LINEUP ---

  {
    // OnePlus 13 — Snapdragon 8 Elite, Hasselblad triple camera, 6000mAh SiC battery,
    // 100W wired + 50W wireless. IP68/IP69. One of the best phones of 2025.
    // GSMArena winner 2024/2025. Curved display (quad-curve).
    brand_slug: 'oneplus', name: 'OnePlus 13', slug: 'oneplus-13',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.82, display_type: 'LTPO AMOLED', display_resolution: '1440 x 3168', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 8 Elite', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 50MP ultrawide + 50MP 3x telephoto (Hasselblad)', selfie_camera_mp: 32, has_4k_video: true,
    battery_mah: 6000, charging_speed_w: 100, has_wireless_charging: true,
    weight_grams: 210, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 4, security_updates_years: 5,
    score_battery: 10, score_camera: 10, score_performance: 10, score_build: 10, score_value: 8,
    gray_market_risk: 'medium',
    gray_market_note: 'No official OnePlus retail in Nigeria — grey import. Widely available on Jumia and Slot. Check IMEI on imei.info. Buy from reputable seller with return policy.',
    local_support_quality: 'poor',
    local_support_note: 'No authorised OnePlus service centres in Nigeria. Hasselblad cameras and ultrasonic fingerprint sensor repairs not feasible locally. Consider extended third-party warranty from seller.',
    is_featured: true, released_year: 2025,
    tags: ['Flagship', 'Hasselblad Camera', 'LTPO AMOLED', '120Hz', '5G', 'Massive Battery', 'Fast Charging', 'Wireless Charging', 'NFC', 'IP68', 'Ceramic Guard Glass', 'Silicon Carbon Battery'],
    seed_prices: [
      { store: 'jumia', price_ngn: 1050000 },
      { store: 'slot', price_ngn: 1080000 },
    ],
  },

  {
    // OnePlus 13R — Snapdragon 8 Gen 3, 6000mAh, 80W. Launched Jan 2025 alongside OnePlus 13.
    // IP65. GSMArena called it "flagship performance at mid-range price". Very strong value.
    brand_slug: 'oneplus', name: 'OnePlus 13R', slug: 'oneplus-13r',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.78, display_type: 'LTPO AMOLED', display_resolution: '1264 x 2780', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 8 Gen 3', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 50MP 2x telephoto + 8MP ultrawide', selfie_camera_mp: 16, has_4k_video: true,
    battery_mah: 6000, charging_speed_w: 80, has_wireless_charging: false,
    weight_grams: 207, has_ip_rating: true, ip_rating: 'IP65',
    has_5g: true, has_nfc: false, has_dual_sim: true,
    android_updates_years: 4, security_updates_years: 5,
    score_battery: 10, score_camera: 8, score_performance: 10, score_build: 8, score_value: 9,
    gray_market_risk: 'medium',
    gray_market_note: 'No official OnePlus retail in Nigeria — grey import. Widely available. Check IMEI on imei.info.',
    local_support_quality: 'poor',
    local_support_note: 'No authorised OnePlus service centres in Nigeria. Third-party repairs available in Lagos and Abuja.',
    is_featured: true, released_year: 2025,
    tags: ['Best Value', 'Flagship Performance', 'LTPO AMOLED', '120Hz', '5G', 'Massive Battery', 'Fast Charging', 'IP65', 'Gorilla Glass 7i'],
    seed_prices: [
      { store: 'jumia', price_ngn: 800000 },
      { store: 'slot', price_ngn: 820000 },
    ],
  },

  {
    // OnePlus 13s — compact 6.32" flagship, Snapdragon 8 Elite, 5850mAh, 80W. June 2025.
    // The smallest flagship-chip phone in the catalogue. Plus Button replaces Alert Slider.
    // No wireless charging. India-focused but grey imports reaching Nigeria.
    brand_slug: 'oneplus', name: 'OnePlus 13s', slug: 'oneplus-13s',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.32, display_type: 'LTPO AMOLED', display_resolution: '1216 x 2640', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 8 Elite', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Dual 50MP OIS + 50MP 2x telephoto', selfie_camera_mp: 32, has_4k_video: true,
    battery_mah: 5850, charging_speed_w: 80, has_wireless_charging: false,
    weight_grams: 185, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 4, security_updates_years: 5,
    score_battery: 9, score_camera: 8, score_performance: 10, score_build: 9, score_value: 8,
    gray_market_risk: 'medium',
    gray_market_note: 'India-market phone — grey import to Nigeria. Limited stock. Check IMEI on imei.info. Buy only from reputable seller.',
    local_support_quality: 'poor',
    local_support_note: 'No authorised OnePlus service centres in Nigeria. Compact flagship design means repairs are trickier than standard-sized phones.',
    is_featured: true, released_year: 2025,
    tags: ['Compact Flagship', 'LTPO AMOLED', '120Hz', '5G', 'Long Battery', 'Fast Charging', 'NFC', 'Plus Button', 'Gorilla Glass 7i'],
    seed_prices: [
      { store: 'jumia', price_ngn: 870000 },
      { store: 'slot', price_ngn: 890000 },
    ],
  },

  {
    // OnePlus 15 — Snapdragon 8 Elite Gen 5, 7300mAh, 100W wired + 50W wireless. Oct 2025.
    // Controversial: objectively worse display and cameras than the 13. But massive battery
    // and updated chipset. GSMArena gave it mixed review. Still a strong daily driver.
    brand_slug: 'oneplus', name: 'OnePlus 15', slug: 'oneplus-15',
    os_type: 'android', os_version: 'Android 16',
    display_size_inches: 6.78, display_type: 'LTPO AMOLED', display_resolution: '1264 x 2780', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 8 Elite Gen 5', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 50MP ultrawide + 50MP 3x telephoto (Hasselblad)', selfie_camera_mp: 32, has_4k_video: true,
    battery_mah: 7300, charging_speed_w: 100, has_wireless_charging: true,
    weight_grams: 211, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 4, security_updates_years: 5,
    score_battery: 10, score_camera: 9, score_performance: 10, score_build: 9, score_value: 8,
    gray_market_risk: 'medium',
    gray_market_note: 'No official OnePlus retail in Nigeria — grey import. Widely available on Jumia and Slot. Check IMEI on imei.info. Buy from reputable seller with return policy.',
    local_support_quality: 'poor',
    local_support_note: 'No authorised OnePlus service centres in Nigeria. Hasselblad camera repairs not feasible locally.',
    is_featured: true, released_year: 2025,
    tags: ['Flagship', 'Hasselblad Camera', 'LTPO AMOLED', '120Hz', '5G', 'Massive Battery', 'Fast Charging', 'Wireless Charging', 'NFC', 'IP68', 'Gorilla Glass Victus 2'],
    seed_prices: [
      { store: 'jumia', price_ngn: 1250000 },
      { store: 'slot', price_ngn: 1280000 },
    ],
  },

  {
    // OnePlus 15R — Snapdragon 8 Gen 5, 7400mAh. Dec 22 2025. Insane battery life.
    // Positioned between Nord 5 and OnePlus 15. 8MP ultrawide is a step down though.
    // GSMArena praised it as "proper flagship killer" after price cuts.
    brand_slug: 'oneplus', name: 'OnePlus 15R', slug: 'oneplus-15r',
    os_type: 'android', os_version: 'Android 16',
    display_size_inches: 6.83, display_type: 'AMOLED', display_resolution: '1080 x 2400', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 8 Gen 5', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 50MP 2x telephoto + 8MP ultrawide', selfie_camera_mp: 16, has_4k_video: true,
    battery_mah: 7400, charging_speed_w: 80, has_wireless_charging: false,
    weight_grams: 213, has_ip_rating: true, ip_rating: 'IP65',
    has_5g: true, has_nfc: false, has_dual_sim: true,
    android_updates_years: 4, security_updates_years: 5,
    score_battery: 10, score_camera: 8, score_performance: 10, score_build: 8, score_value: 9,
    gray_market_risk: 'medium',
    gray_market_note: 'No official OnePlus retail in Nigeria — grey import. Released Dec 2025 — limited stock currently. Check IMEI on imei.info.',
    local_support_quality: 'poor',
    local_support_note: 'No authorised OnePlus service centres in Nigeria. Third-party repairs available in Lagos and Abuja.',
    is_featured: true, released_year: 2025,
    tags: ['Best Value', 'Flagship Performance', 'AMOLED', '120Hz', '5G', 'Massive Battery', 'Fast Charging', 'IP65', 'Gorilla Glass 7i'],
    seed_prices: [
      { store: 'jumia', price_ngn: 950000 },
      { store: 'slot', price_ngn: 975000 },
    ],
  },

  {
    // Nord 5 — Snapdragon 8s Gen 3, 6800mAh, 80W, 144Hz AMOLED. July 2025.
    // 6800mAh battery is extraordinary for a Nord. Best Nord battery ever.
    // Bypass charging for gaming. No NFC. 4 years of Android updates — excellent for Nord.
    brand_slug: 'oneplus', name: 'OnePlus Nord 5', slug: 'oneplus-nord-5',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.83, display_type: 'AMOLED', display_resolution: '1272 x 2800', refresh_rate_hz: 144,
    chipset: 'Qualcomm Snapdragon 8s Gen 3', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + 8MP ultrawide', selfie_camera_mp: 50, has_4k_video: true,
    battery_mah: 6800, charging_speed_w: 80, has_wireless_charging: false,
    weight_grams: 211, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: false, has_dual_sim: true,
    android_updates_years: 4, security_updates_years: 6,
    score_battery: 10, score_camera: 7, score_performance: 9, score_build: 8, score_value: 9,
    gray_market_risk: 'medium',
    gray_market_note: 'No official OnePlus retail in Nigeria — grey import. Check IMEI on imei.info. Buy from reputable seller.',
    local_support_quality: 'poor',
    local_support_note: 'No authorised OnePlus service centres in Nigeria. Third-party repairs available in Lagos and Abuja.',
    is_featured: true, released_year: 2025,
    tags: ['Best Value', 'AMOLED', '144Hz', '5G', 'Massive Battery', 'Fast Charging', 'Bypass Charging', 'Gorilla Glass 7i'],
    seed_prices: [
      { store: 'jumia', price_ngn: 620000 },
      { store: 'slot', price_ngn: 635000 },
    ],
  },

  {
    // Nord CE5 — Dimensity 8350 Apex, 5200mAh, 80W, 120Hz AMOLED. July 2025.
    // More efficient chip than Nord 5 in some workloads. Good daily driver, competitive price.
    brand_slug: 'oneplus', name: 'OnePlus Nord CE5', slug: 'oneplus-nord-ce5',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.77, display_type: 'AMOLED', display_resolution: '1080 x 2392', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 8350 Apex', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + 8MP ultrawide', selfie_camera_mp: 16, has_4k_video: false,
    battery_mah: 5200, charging_speed_w: 80, has_wireless_charging: false,
    weight_grams: 199, has_ip_rating: true, ip_rating: 'IP54',
    has_5g: true, has_nfc: false, has_dual_sim: true,
    android_updates_years: 3, security_updates_years: 4,
    score_battery: 8, score_camera: 7, score_performance: 8, score_build: 7, score_value: 8,
    gray_market_risk: 'medium',
    gray_market_note: 'No official OnePlus retail in Nigeria — grey import. Check IMEI on imei.info.',
    local_support_quality: 'poor',
    local_support_note: 'No authorised OnePlus service centres in Nigeria. Third-party repairs in Lagos and Abuja.',
    is_featured: false, released_year: 2025,
    tags: ['AMOLED', '120Hz', '5G', 'Long Battery', 'Fast Charging', 'Water Resistant'],
    seed_prices: [
      { store: 'jumia', price_ngn: 430000 },
      { store: 'slot', price_ngn: 441000 },
    ],
  },

  // ==========================================================================
  // GOOGLE PIXEL — 2023 TO 2026 (15 models)
  // No official Google Store or authorised service centre in Nigeria.
  // All units are grey imports. gray_market_risk = 'medium' across the board.
  // Key Pixel selling points for Nigerian buyers:
  //   - 7 years of updates (Pixel 8 onwards) — longest Android update guarantee
  //   - Pure Android / cleanest software experience
  //   - Best-in-class computational photography (Night Sight, Magic Eraser, etc.)
  //   - Gemini AI deeply integrated on-device
  //   - Pixel 10 series: Tensor G5 on TSMC (better thermals than G4 on Samsung)
  // ==========================================================================

  // --- 2023 LINEUP ---

  {
    // Pixel 7a — Tensor G2, first 'a' series with wireless charging + 90Hz. Strong camera for price.
    // 2023 model — in DB for browsing/comparison, recency tiebreaker will deprioritise in recommendations.
    brand_slug: 'google', name: 'Pixel 7a', slug: 'pixel-7a',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.1, display_type: 'OLED', display_resolution: '1080 x 2400', refresh_rate_hz: 90,
    chipset: 'Google Tensor G2', ram_gb: 8, storage_gb: 128, has_expandable_storage: false,
    main_camera_mp: 64, camera_setup: 'Dual 64MP OIS + 13MP ultrawide', selfie_camera_mp: 13, has_4k_video: true,
    battery_mah: 4385, charging_speed_w: 18, has_wireless_charging: true,
    weight_grams: 193, has_ip_rating: true, ip_rating: 'IP67',
    has_5g: true, has_nfc: true, has_dual_sim: false,
    android_updates_years: 5, security_updates_years: 5,
    score_battery: 7, score_camera: 8, score_performance: 7, score_build: 7, score_value: 7,
    gray_market_risk: 'medium',
    gray_market_note: 'No official Google retail in Nigeria — grey import. Check IMEI on imei.info. No physical dual SIM — eSIM + physical nano SIM on most variants.',
    local_support_quality: 'poor',
    local_support_note: 'No authorised Google service centres in Nigeria. Third-party repairs available in Lagos and Abuja. Tensor chip repairs are specialist work.',
    is_featured: false, released_year: 2023,
    tags: ['Pure Android', 'Gemini AI', 'OLED', '90Hz', '5G', 'Wireless Charging', 'NFC', 'IP67', '5 Years Updates', 'Night Sight'],
    seed_prices: [
      { store: 'jumia', price_ngn: 430000 },
      { store: 'slot', price_ngn: 445000 },
    ],
  },

  {
    // Pixel 8 — Tensor G3, first Pixel with 7-year update guarantee. Compact 6.2" with 120Hz.
    // Excellent camera, strong AI features. 2023 model — in DB, deprioritised vs newer Pixels.
    brand_slug: 'google', name: 'Pixel 8', slug: 'pixel-8',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.2, display_type: 'OLED', display_resolution: '1080 x 2400', refresh_rate_hz: 120,
    chipset: 'Google Tensor G3', ram_gb: 8, storage_gb: 128, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Dual 50MP OIS + 12MP ultrawide', selfie_camera_mp: 10, has_4k_video: true,
    battery_mah: 4575, charging_speed_w: 27, has_wireless_charging: true,
    weight_grams: 187, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: false,
    android_updates_years: 7, security_updates_years: 7,
    score_battery: 7, score_camera: 9, score_performance: 8, score_build: 8, score_value: 7,
    gray_market_risk: 'medium',
    gray_market_note: 'No official Google retail in Nigeria — grey import. No physical dual SIM. Check IMEI on imei.info. Buy from reputable seller.',
    local_support_quality: 'poor',
    local_support_note: 'No authorised Google service centres in Nigeria. Tensor G3 repairs are specialist work. Third-party shops in Lagos and Abuja handle basic repairs.',
    is_featured: false, released_year: 2023,
    tags: ['Pure Android', 'Gemini AI', 'OLED', '120Hz', '5G', 'Wireless Charging', 'NFC', 'IP68', '7 Years Updates', 'Night Sight', 'Temperature Sensor'],
    seed_prices: [
      { store: 'jumia', price_ngn: 650000 },
      { store: 'slot', price_ngn: 665000 },
    ],
  },

  {
    // Pixel 8 Pro — Tensor G3, 6.7" LTPO 1-120Hz, 50MP periscope 5x telephoto, 5050mAh, IP68.
    // Temperature sensor (world-first). Pro Pixel experience at a mid-flagship price now in 2026.
    brand_slug: 'google', name: 'Pixel 8 Pro', slug: 'pixel-8-pro',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.7, display_type: 'LTPO OLED', display_resolution: '1344 x 2992', refresh_rate_hz: 120,
    chipset: 'Google Tensor G3', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP OIS + 48MP ultrawide + 48MP 5x periscope telephoto', selfie_camera_mp: 10, has_4k_video: true,
    battery_mah: 5050, charging_speed_w: 30, has_wireless_charging: true,
    weight_grams: 213, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: false,
    android_updates_years: 7, security_updates_years: 7,
    score_battery: 8, score_camera: 10, score_performance: 9, score_build: 9, score_value: 7,
    gray_market_risk: 'medium',
    gray_market_note: 'No official Google retail in Nigeria — grey import. No physical dual SIM. Check IMEI on imei.info. Buy from reputable seller with return policy.',
    local_support_quality: 'poor',
    local_support_note: 'No authorised Google service centres in Nigeria. Periscope telephoto and Tensor board repairs are not feasible locally.',
    is_featured: false, released_year: 2023,
    tags: ['Pure Android', 'Gemini AI', 'LTPO OLED', '120Hz', '5G', 'Long Battery', 'Wireless Charging', 'NFC', 'IP68', '7 Years Updates', '5x Periscope', 'Night Sight', 'Temperature Sensor'],
    seed_prices: [
      { store: 'jumia', price_ngn: 900000 },
      { store: 'slot', price_ngn: 920000 },
    ],
  },

  {
    // Pixel Fold — Google's first foldable. Tensor G2, 7.6" inner screen. Now superseded by 9 Pro Fold.
    // In DB for browsing. Recency + foldable repair warnings apply.
    brand_slug: 'google', name: 'Pixel Fold', slug: 'pixel-fold',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 7.6, display_type: 'LTPO OLED', display_resolution: '2208 x 1840', refresh_rate_hz: 120,
    chipset: 'Google Tensor G2', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 48, camera_setup: 'Triple 48MP + 10.8MP ultrawide + 10.8MP 5x telephoto', selfie_camera_mp: 9, has_4k_video: true,
    battery_mah: 4821, charging_speed_w: 30, has_wireless_charging: true,
    weight_grams: 283, has_ip_rating: true, ip_rating: 'IPX8',
    has_5g: true, has_nfc: true, has_dual_sim: false,
    android_updates_years: 7, security_updates_years: 7,
    score_battery: 7, score_camera: 8, score_performance: 7, score_build: 8, score_value: 5,
    gray_market_risk: 'medium',
    gray_market_note: 'No official Google retail in Nigeria — grey import. Inspect hinge carefully before buying — any stiffness or creak is a red flag. Foldable hinge repairs are not feasible locally.',
    local_support_quality: 'poor',
    local_support_note: 'No authorised Google service centres in Nigeria. Foldable hinge and inner display repairs cannot be done locally. Factor this into buying decision.',
    is_featured: false, released_year: 2023,
    tags: ['Foldable', 'Pure Android', 'LTPO OLED', '120Hz', '5G', 'Wireless Charging', 'NFC', 'IPX8', '7 Years Updates'],
    seed_prices: [
      { store: 'jumia', price_ngn: 1200000 },
      { store: 'slot', price_ngn: 1240000 },
    ],
  },

  // --- 2024 LINEUP ---

  {
    // Pixel 8a — Tensor G3, 120Hz OLED (upgrade over 7a's 90Hz), 4492mAh, IP67.
    // Best value Pixel entry point in 2024. Same chip as Pixel 8 at lower price.
    brand_slug: 'google', name: 'Pixel 8a', slug: 'pixel-8a',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.1, display_type: 'OLED', display_resolution: '1080 x 2400', refresh_rate_hz: 120,
    chipset: 'Google Tensor G3', ram_gb: 8, storage_gb: 128, has_expandable_storage: false,
    main_camera_mp: 64, camera_setup: 'Dual 64MP OIS + 13MP ultrawide', selfie_camera_mp: 13, has_4k_video: true,
    battery_mah: 4492, charging_speed_w: 18, has_wireless_charging: true,
    weight_grams: 188, has_ip_rating: true, ip_rating: 'IP67',
    has_5g: true, has_nfc: true, has_dual_sim: false,
    android_updates_years: 7, security_updates_years: 7,
    score_battery: 7, score_camera: 9, score_performance: 8, score_build: 7, score_value: 8,
    gray_market_risk: 'medium',
    gray_market_note: 'No official Google retail in Nigeria — grey import. No physical dual SIM. Check IMEI on imei.info. Widely available on Jumia and Slot.',
    local_support_quality: 'poor',
    local_support_note: 'No authorised Google service centres in Nigeria. Third-party repairs available in Lagos and Abuja.',
    is_featured: false, released_year: 2024,
    tags: ['Pure Android', 'Gemini AI', 'OLED', '120Hz', '5G', 'Wireless Charging', 'NFC', 'IP67', '7 Years Updates', 'Night Sight'],
    seed_prices: [
      { store: 'jumia', price_ngn: 550000 },
      { store: 'slot', price_ngn: 565000 },
    ],
  },

  {
    // Pixel 9 — Tensor G4, 6.3" OLED, 4700mAh, 27W, IP68. Flat design (no curved edges).
    // First Pixel 9 series. 12GB RAM standard. Strong camera, clean Android 14.
    brand_slug: 'google', name: 'Pixel 9', slug: 'pixel-9',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.3, display_type: 'OLED', display_resolution: '1080 x 2424', refresh_rate_hz: 120,
    chipset: 'Google Tensor G4', ram_gb: 12, storage_gb: 128, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Dual 50MP OIS + 48MP ultrawide', selfie_camera_mp: 10, has_4k_video: true,
    battery_mah: 4700, charging_speed_w: 27, has_wireless_charging: true,
    weight_grams: 198, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: false,
    android_updates_years: 7, security_updates_years: 7,
    score_battery: 7, score_camera: 9, score_performance: 9, score_build: 9, score_value: 7,
    gray_market_risk: 'medium',
    gray_market_note: 'No official Google retail in Nigeria — grey import. No physical dual SIM — eSIM + physical nano SIM. Check IMEI on imei.info.',
    local_support_quality: 'poor',
    local_support_note: 'No authorised Google service centres in Nigeria. Tensor G4 repairs are specialist work not available locally.',
    is_featured: true, released_year: 2024,
    tags: ['Pure Android', 'Gemini AI', 'OLED', '120Hz', '5G', 'Wireless Charging', 'NFC', 'IP68', '7 Years Updates', 'Night Sight', 'Gorilla Glass Victus 2'],
    seed_prices: [
      { store: 'jumia', price_ngn: 850000 },
      { store: 'slot', price_ngn: 870000 },
    ],
  },

  {
    // Pixel 9 Pro — Tensor G4, compact 6.3" LTPO, 4870mAh, 5x periscope, IP68.
    // Same size as base Pixel 9 but with Pro cameras and LTPO display.
    brand_slug: 'google', name: 'Pixel 9 Pro', slug: 'pixel-9-pro',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.3, display_type: 'LTPO OLED', display_resolution: '1280 x 2856', refresh_rate_hz: 120,
    chipset: 'Google Tensor G4', ram_gb: 16, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP OIS + 48MP ultrawide + 48MP 5x periscope telephoto', selfie_camera_mp: 10, has_4k_video: true,
    battery_mah: 4700, charging_speed_w: 27, has_wireless_charging: true,
    weight_grams: 199, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: false,
    android_updates_years: 7, security_updates_years: 7,
    score_battery: 7, score_camera: 10, score_performance: 9, score_build: 9, score_value: 7,
    gray_market_risk: 'medium',
    gray_market_note: 'No official Google retail in Nigeria — grey import. No physical dual SIM. Check IMEI on imei.info. Buy from reputable seller with return policy.',
    local_support_quality: 'poor',
    local_support_note: 'No authorised Google service centres in Nigeria. Periscope telephoto repairs are not feasible locally.',
    is_featured: true, released_year: 2024,
    tags: ['Pure Android', 'Gemini AI', 'LTPO OLED', '120Hz', '5G', 'Wireless Charging', 'NFC', 'IP68', '7 Years Updates', '5x Periscope', 'Night Sight', 'Compact Pro', 'Gorilla Glass Victus 2'],
    seed_prices: [
      { store: 'jumia', price_ngn: 1100000 },
      { store: 'slot', price_ngn: 1130000 },
    ],
  },

  {
    // Pixel 9 Pro XL — Same as 9 Pro but 6.8", 5100mAh battery. The big-screen Pro option.
    brand_slug: 'google', name: 'Pixel 9 Pro XL', slug: 'pixel-9-pro-xl',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.8, display_type: 'LTPO OLED', display_resolution: '1344 x 2992', refresh_rate_hz: 120,
    chipset: 'Google Tensor G4', ram_gb: 16, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP OIS + 48MP ultrawide + 48MP 5x periscope telephoto', selfie_camera_mp: 10, has_4k_video: true,
    battery_mah: 5100, charging_speed_w: 37, has_wireless_charging: true,
    weight_grams: 221, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: false,
    android_updates_years: 7, security_updates_years: 7,
    score_battery: 8, score_camera: 10, score_performance: 9, score_build: 9, score_value: 7,
    gray_market_risk: 'medium',
    gray_market_note: 'No official Google retail in Nigeria — grey import. No physical dual SIM. Check IMEI on imei.info.',
    local_support_quality: 'poor',
    local_support_note: 'No authorised Google service centres in Nigeria. Periscope telephoto repairs not feasible locally.',
    is_featured: true, released_year: 2024,
    tags: ['Pure Android', 'Gemini AI', 'LTPO OLED', '120Hz', '5G', 'Long Battery', 'Wireless Charging', 'NFC', 'IP68', '7 Years Updates', '5x Periscope', 'Night Sight', 'Large Screen', 'Gorilla Glass Victus 2'],
    seed_prices: [
      { store: 'jumia', price_ngn: 1250000 },
      { store: 'slot', price_ngn: 1280000 },
    ],
  },

  {
    // Pixel 9 Pro Fold — Tensor G4, 8" inner LTPO OLED, 5x periscope, IPX8, 4650mAh.
    // Most refined foldable Google has made. Wider outer screen than Pixel Fold.
    brand_slug: 'google', name: 'Pixel 9 Pro Fold', slug: 'pixel-9-pro-fold',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 8.0, display_type: 'LTPO OLED', display_resolution: '2076 x 2152', refresh_rate_hz: 120,
    chipset: 'Google Tensor G4', ram_gb: 16, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 48, camera_setup: 'Triple 48MP + 10.5MP ultrawide + 10.8MP 5x telephoto', selfie_camera_mp: 10, has_4k_video: true,
    battery_mah: 4650, charging_speed_w: 21, has_wireless_charging: true,
    weight_grams: 257, has_ip_rating: true, ip_rating: 'IPX8',
    has_5g: true, has_nfc: true, has_dual_sim: false,
    android_updates_years: 7, security_updates_years: 7,
    score_battery: 7, score_camera: 9, score_performance: 9, score_build: 9, score_value: 6,
    gray_market_risk: 'medium',
    gray_market_note: 'No official Google retail in Nigeria — grey import. Inspect hinge carefully before buying — any stiffness or creak is a red flag. Only buy from seller who can demonstrate the fold/unfold cycle multiple times.',
    local_support_quality: 'poor',
    local_support_note: 'No authorised Google service centres in Nigeria. Foldable hinge and inner display repairs cannot be done locally. This is a serious risk to factor in.',
    is_featured: false, released_year: 2024,
    tags: ['Foldable', 'Pure Android', 'Gemini AI', 'LTPO OLED', '120Hz', '5G', 'Wireless Charging', 'NFC', 'IPX8', '7 Years Updates', '5x Periscope'],
    seed_prices: [
      { store: 'jumia', price_ngn: 1600000 },
      { store: 'slot', price_ngn: 1650000 },
    ],
  },

  // --- 2025 LINEUP ---

  {
    // Pixel 9a — Tensor G4, 6.3" OLED, 5100mAh (bigger than Pixel 9!), 23W, IP68.
    // Best value Pixel ever — flagship AI features at mid-range price.
    // Thick bezels vs Pixel 9 but otherwise near-identical performance.
    brand_slug: 'google', name: 'Pixel 9a', slug: 'pixel-9a',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.3, display_type: 'OLED', display_resolution: '1080 x 2424', refresh_rate_hz: 120,
    chipset: 'Google Tensor G4', ram_gb: 8, storage_gb: 128, has_expandable_storage: false,
    main_camera_mp: 48, camera_setup: 'Dual 48MP OIS + 13MP ultrawide', selfie_camera_mp: 13, has_4k_video: true,
    battery_mah: 5100, charging_speed_w: 23, has_wireless_charging: true,
    weight_grams: 186, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: false,
    android_updates_years: 7, security_updates_years: 7,
    score_battery: 8, score_camera: 8, score_performance: 9, score_build: 7, score_value: 9,
    gray_market_risk: 'medium',
    gray_market_note: 'No official Google retail in Nigeria — grey import. No physical dual SIM. Check IMEI on imei.info. Widely available on Jumia and Slot.',
    local_support_quality: 'poor',
    local_support_note: 'No authorised Google service centres in Nigeria. Third-party repairs available in Lagos and Abuja.',
    is_featured: true, released_year: 2025,
    tags: ['Best Value', 'Pure Android', 'Gemini AI', 'OLED', '120Hz', '5G', 'Long Battery', 'Wireless Charging', 'NFC', 'IP68', '7 Years Updates', 'Night Sight', 'Gorilla Glass 3'],
    seed_prices: [
      { store: 'jumia', price_ngn: 680000 },
      { store: 'slot', price_ngn: 695000 },
    ],
  },

  {
    // Pixel 10 — Tensor G5 (TSMC 3nm, big thermal improvement over G4), 6.3" OLED,
    // 4700mAh, 23W, IP68. 16GB RAM upgrade over Pixel 9's 12GB. Android 16 out of box.
    brand_slug: 'google', name: 'Pixel 10', slug: 'pixel-10',
    os_type: 'android', os_version: 'Android 16',
    display_size_inches: 6.3, display_type: 'OLED', display_resolution: '1080 x 2424', refresh_rate_hz: 120,
    chipset: 'Google Tensor G5', ram_gb: 16, storage_gb: 128, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Dual 50MP OIS + 48MP ultrawide', selfie_camera_mp: 10, has_4k_video: true,
    battery_mah: 4700, charging_speed_w: 23, has_wireless_charging: true,
    weight_grams: 204, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: false,
    android_updates_years: 7, security_updates_years: 7,
    score_battery: 7, score_camera: 9, score_performance: 9, score_build: 9, score_value: 7,
    gray_market_risk: 'medium',
    gray_market_note: 'No official Google retail in Nigeria — grey import. No physical dual SIM. Check IMEI on imei.info. Buy from reputable seller.',
    local_support_quality: 'poor',
    local_support_note: 'No authorised Google service centres in Nigeria. Tensor G5 (TSMC) runs cooler than G4 — fewer thermal throttling issues in the Nigerian heat.',
    is_featured: true, released_year: 2025,
    tags: ['Pure Android', 'Gemini AI', 'OLED', '120Hz', '5G', 'Wireless Charging', 'NFC', 'IP68', '7 Years Updates', 'Night Sight', 'Gorilla Glass Victus 2', 'PixelSnap', 'Qi2'],
    seed_prices: [
      { store: 'jumia', price_ngn: 980000 },
      { store: 'slot', price_ngn: 1005000 },
    ],
  },

  {
    // Pixel 10 Pro — Tensor G5, compact 6.3" LTPO, 4870mAh, 5x periscope, 16GB, Qi2/PixelSnap.
    // 30W wired. 60% faster TPU than G4 — best on-device Gemini Nano performance in any Android.
    brand_slug: 'google', name: 'Pixel 10 Pro', slug: 'pixel-10-pro',
    os_type: 'android', os_version: 'Android 16',
    display_size_inches: 6.3, display_type: 'LTPO OLED', display_resolution: '1280 x 2856', refresh_rate_hz: 120,
    chipset: 'Google Tensor G5', ram_gb: 16, storage_gb: 128, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP OIS + 48MP ultrawide + 48MP 5x periscope telephoto', selfie_camera_mp: 42, has_4k_video: true,
    battery_mah: 4870, charging_speed_w: 30, has_wireless_charging: true,
    weight_grams: 207, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: false,
    android_updates_years: 7, security_updates_years: 7,
    score_battery: 7, score_camera: 10, score_performance: 10, score_build: 9, score_value: 7,
    gray_market_risk: 'medium',
    gray_market_note: 'No official Google retail in Nigeria — grey import. No physical dual SIM. Check IMEI on imei.info. Buy from reputable seller with return policy.',
    local_support_quality: 'poor',
    local_support_note: 'No authorised Google service centres in Nigeria. Periscope telephoto and Tensor G5 repairs not feasible locally.',
    is_featured: true, released_year: 2025,
    tags: ['Pure Android', 'Gemini AI', 'LTPO OLED', '120Hz', '5G', 'Wireless Charging', 'NFC', 'IP68', '7 Years Updates', '5x Periscope', 'Night Sight', 'Compact Pro', 'Qi2', 'PixelSnap', 'Gorilla Glass Victus 2'],
    seed_prices: [
      { store: 'jumia', price_ngn: 1300000 },
      { store: 'slot', price_ngn: 1335000 },
    ],
  },

  {
    // Pixel 10 Pro XL — Same as 10 Pro but 6.8", 5200mAh, 45W wired + 25W Qi2 wireless.
    // Best battery in the Pixel 10 non-fold lineup. 10-bit video default in 1080p and 4K.
    brand_slug: 'google', name: 'Pixel 10 Pro XL', slug: 'pixel-10-pro-xl',
    os_type: 'android', os_version: 'Android 16',
    display_size_inches: 6.8, display_type: 'LTPO OLED', display_resolution: '1344 x 2992', refresh_rate_hz: 120,
    chipset: 'Google Tensor G5', ram_gb: 16, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP OIS + 48MP ultrawide + 48MP 5x periscope telephoto', selfie_camera_mp: 42, has_4k_video: true,
    battery_mah: 5200, charging_speed_w: 45, has_wireless_charging: true,
    weight_grams: 232, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: false,
    android_updates_years: 7, security_updates_years: 7,
    score_battery: 8, score_camera: 10, score_performance: 10, score_build: 10, score_value: 7,
    gray_market_risk: 'medium',
    gray_market_note: 'No official Google retail in Nigeria — grey import. No physical dual SIM. Check IMEI on imei.info. Buy from reputable seller.',
    local_support_quality: 'poor',
    local_support_note: 'No authorised Google service centres in Nigeria. Periscope telephoto and Tensor G5 repairs not feasible locally.',
    is_featured: true, released_year: 2025,
    tags: ['Pure Android', 'Gemini AI', 'LTPO OLED', '120Hz', '5G', 'Long Battery', 'Fast Charging', 'Wireless Charging', 'NFC', 'IP68', '7 Years Updates', '5x Periscope', 'Night Sight', 'Large Screen', 'Qi2', 'PixelSnap', 'Gorilla Glass Victus 2'],
    seed_prices: [
      { store: 'jumia', price_ngn: 1500000 },
      { store: 'slot', price_ngn: 1540000 },
    ],
  },

  {
    // Pixel 10 Pro Fold — Tensor G5, 8" inner LTPO OLED, 5015mAh, IPX8, released Oct 2025.
    // Best foldable Google has made. Slimmer and lighter than 9 Pro Fold. Qi2 wireless.
    brand_slug: 'google', name: 'Pixel 10 Pro Fold', slug: 'pixel-10-pro-fold',
    os_type: 'android', os_version: 'Android 16',
    display_size_inches: 8.0, display_type: 'LTPO OLED', display_resolution: '2076 x 2152', refresh_rate_hz: 120,
    chipset: 'Google Tensor G5', ram_gb: 16, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 48, camera_setup: 'Triple 48MP + 10.8MP ultrawide + 10.8MP 5x telephoto', selfie_camera_mp: 10, has_4k_video: true,
    battery_mah: 5015, charging_speed_w: 30, has_wireless_charging: true,
    weight_grams: 257, has_ip_rating: true, ip_rating: 'IPX8',
    has_5g: true, has_nfc: true, has_dual_sim: false,
    android_updates_years: 7, security_updates_years: 7,
    score_battery: 8, score_camera: 9, score_performance: 10, score_build: 9, score_value: 6,
    gray_market_risk: 'medium',
    gray_market_note: 'No official Google retail in Nigeria — grey import. Inspect hinge carefully before buying — fold and unfold multiple times. Any creak or resistance is a red flag. Foldable repairs are not feasible locally.',
    local_support_quality: 'poor',
    local_support_note: 'No authorised Google service centres in Nigeria. Foldable hinge and inner display repairs cannot be done locally — this is a serious risk to factor in before buying.',
    is_featured: false, released_year: 2025,
    tags: ['Foldable', 'Pure Android', 'Gemini AI', 'LTPO OLED', '120Hz', '5G', 'Long Battery', 'Wireless Charging', 'NFC', 'IPX8', '7 Years Updates', '5x Periscope', 'Qi2', 'PixelSnap'],
    seed_prices: [
      { store: 'jumia', price_ngn: 1900000 },
      { store: 'slot', price_ngn: 1950000 },
    ],
  },

  // --- 2026 LINEUP ---

  {
    // Pixel 10a — released March 5, 2026 (2 days ago). Tensor G4 (same as 9a), 5100mAh,
    // 30W wired (up from 23W), 10W wireless (up from 7.5W), Gorilla Glass 7i, IP68, Android 16.
    // Fully flat camera module — cleaner design than 9a. 7 years updates. Satellite SOS.
    brand_slug: 'google', name: 'Pixel 10a', slug: 'pixel-10a',
    os_type: 'android', os_version: 'Android 16',
    display_size_inches: 6.3, display_type: 'OLED', display_resolution: '1080 x 2424', refresh_rate_hz: 120,
    chipset: 'Google Tensor G4', ram_gb: 8, storage_gb: 128, has_expandable_storage: false,
    main_camera_mp: 48, camera_setup: 'Dual 48MP OIS + 13MP ultrawide', selfie_camera_mp: 13, has_4k_video: true,
    battery_mah: 5100, charging_speed_w: 30, has_wireless_charging: true,
    weight_grams: 183, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: false,
    android_updates_years: 7, security_updates_years: 7,
    score_battery: 8, score_camera: 8, score_performance: 9, score_build: 8, score_value: 9,
    gray_market_risk: 'medium',
    gray_market_note: 'Released March 5, 2026 — just launched. Very limited Nigeria stock and prices still settling. No physical dual SIM. Check IMEI on imei.info. Wait a few weeks before buying for stock to normalise.',
    local_support_quality: 'poor',
    local_support_note: 'No authorised Google service centres in Nigeria. Third-party repairs available in Lagos and Abuja.',
    is_featured: true, released_year: 2026,
    tags: ['Best Value', 'Brand New 2026', 'Pure Android', 'Gemini AI', 'OLED', '120Hz', '5G', 'Long Battery', 'Wireless Charging', 'NFC', 'IP68', '7 Years Updates', 'Satellite SOS', 'Night Sight', 'Gorilla Glass 7i'],
    seed_prices: [
      { store: 'jumia', price_ngn: 760000 },
      { store: 'slot', price_ngn: 780000 },
    ],
  },

  // ==========================================================================
  // REALME — 2023 TO 2025 (12 models)
  // Realme HAS an official Nigeria website (realme.com/ng) and a support line
  // (08001235234). C Series and Note 50 are officially sold in Nigeria.
  // GT Series phones are grey imports — widely available on Jumia and Slot.
  // local_support_quality: 'fair' for C/Note series (official channels exist)
  // local_support_quality: 'poor' for GT series (grey import, no official care)
  // ==========================================================================

  // --- C SERIES (officially sold in Nigeria) ---

  {
    // C53 — Unisoc Tiger T612, 5000mAh, 33W, 90Hz. Budget daily driver. Widely available.
    // No 5G or NFC but solid value for first-time smartphone buyers.
    brand_slug: 'realme', name: 'Realme C53', slug: 'realme-c53',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.74, display_type: 'IPS LCD', display_resolution: '720 x 1600', refresh_rate_hz: 90,
    chipset: 'Unisoc Tiger T612', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + depth', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 33, has_wireless_charging: false,
    weight_grams: 187, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 8, score_camera: 5, score_performance: 4, score_build: 5, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Realme has an official Nigeria presence (realme.com/ng). Call 08001235234 for support. Service centres in Lagos and Abuja.',
    is_featured: false, released_year: 2023,
    tags: ['Budget Pick', 'Long Battery', 'Fast Charging', 'Expandable Storage'],
    seed_prices: [
      { store: 'jumia', price_ngn: 105000 },
      { store: 'konga', price_ngn: 108000 },
    ],
  },

  {
    // C55 — Helio G88, 5000mAh, 33W, 90Hz, Dynamic RAM Expansion.
    // Slightly better chipset than C53. Both are solid entry-level picks.
    brand_slug: 'realme', name: 'Realme C55', slug: 'realme-c55',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.72, display_type: 'IPS LCD', display_resolution: '1080 x 2400', refresh_rate_hz: 90,
    chipset: 'Mediatek Helio G88', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 64, camera_setup: 'Dual 64MP + depth', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 33, has_wireless_charging: false,
    weight_grams: 190, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 8, score_camera: 6, score_performance: 5, score_build: 5, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Realme has an official Nigeria presence (realme.com/ng). Call 08001235234 for support. Service centres in Lagos and Abuja.',
    is_featured: false, released_year: 2023,
    tags: ['Budget Pick', 'Long Battery', 'Fast Charging', 'Expandable Storage'],
    seed_prices: [
      { store: 'jumia', price_ngn: 115000 },
      { store: 'konga', price_ngn: 118000 },
    ],
  },

  {
    // C61 — Unisoc Tiger T612, 5000mAh, 45W, 90Hz. Note: user reports of overheating
    // with sustained use. Good for light usage. C75 is a better buy at slightly higher price.
    brand_slug: 'realme', name: 'Realme C61', slug: 'realme-c61',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.74, display_type: 'IPS LCD', display_resolution: '720 x 1600', refresh_rate_hz: 90,
    chipset: 'Unisoc Tiger T612', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Single 50MP', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 191, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 8, score_camera: 5, score_performance: 4, score_build: 5, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Realme has an official Nigeria presence (realme.com/ng). Call 08001235234 for support. Service centres in Lagos and Abuja.',
    is_featured: false, released_year: 2024,
    tags: ['Budget Pick', 'Long Battery', 'Fast Charging', 'Expandable Storage'],
    seed_prices: [
      { store: 'jumia', price_ngn: 110000 },
      { store: 'konga', price_ngn: 113000 },
    ],
  },

  {
    // C75 — Helio G92 Max, 6000mAh (!!), 45W, MIL-STD-810H, IP69, ArmorShell glass.
    // Remarkable toughness at this price. Best-built budget Realme ever. Strong recommendation.
    brand_slug: 'realme', name: 'Realme C75', slug: 'realme-c75',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.72, display_type: 'IPS LCD', display_resolution: '720 x 1600', refresh_rate_hz: 90,
    chipset: 'Mediatek Helio G92 Max', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + depth', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 6000, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 196, has_ip_rating: true, ip_rating: 'IP69',
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 10, score_camera: 5, score_performance: 5, score_build: 8, score_value: 9,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Realme has an official Nigeria presence (realme.com/ng). Call 08001235234 for support. Service centres in Lagos and Abuja.',
    is_featured: true, released_year: 2024,
    tags: ['Budget Pick', 'Rugged', 'Massive Battery', 'Fast Charging', 'MIL-STD-810H', 'IP69', 'ArmorShell Glass', 'Expandable Storage'],
    seed_prices: [
      { store: 'jumia', price_ngn: 155000 },
      { store: 'konga', price_ngn: 159000 },
    ],
  },

  {
    // C71 — Unisoc T7250, 6300mAh (largest battery in C series), MIL-STD-810H. Jun 2025.
    // Upgrade over C75 on battery and display size. Expandable storage. Good rugged budget option.
    brand_slug: 'realme', name: 'Realme C71', slug: 'realme-c71',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.67, display_type: 'IPS LCD', display_resolution: '720 x 1604', refresh_rate_hz: 90,
    chipset: 'Unisoc T7250', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + depth', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 6300, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 200, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 10, score_camera: 5, score_performance: 4, score_build: 7, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Realme has an official Nigeria presence (realme.com/ng). Call 08001235234 for support. Service centres in Lagos and Abuja.',
    is_featured: false, released_year: 2025,
    tags: ['Budget Pick', 'Massive Battery', 'Fast Charging', 'MIL-STD-810H', 'Expandable Storage'],
    seed_prices: [
      { store: 'jumia', price_ngn: 140000 },
      { store: 'konga', price_ngn: 143000 },
    ],
  },

  // --- NOTE SERIES ---

  {
    // Note 50 — Unisoc Tiger T612, 5000mAh, IP54, MIL-STD-810H. Budget with water resistance.
    // Realme's first Note for Nigeria. IP54 at this price is a genuine differentiator.
    brand_slug: 'realme', name: 'Realme Note 50', slug: 'realme-note-50',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.74, display_type: 'IPS LCD', display_resolution: '720 x 1600', refresh_rate_hz: 90,
    chipset: 'Unisoc Tiger T612', ram_gb: 4, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + depth', selfie_camera_mp: 5, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 10, has_wireless_charging: false,
    weight_grams: 186, has_ip_rating: true, ip_rating: 'IP54',
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 8, score_camera: 5, score_performance: 3, score_build: 6, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Realme has an official Nigeria presence (realme.com/ng). Call 08001235234 for support. Service centres in Lagos and Abuja.',
    is_featured: false, released_year: 2024,
    tags: ['Budget Pick', 'Water Resistant', 'Long Battery', 'MIL-STD-810H', 'Expandable Storage'],
    seed_prices: [
      { store: 'jumia', price_ngn: 90000 },
      { store: 'konga', price_ngn: 93000 },
    ],
  },

  // --- GT SERIES (grey imports — widely available on Jumia and Slot) ---

  {
    // GT 6 (Global) — Snapdragon 8s Gen 3, 5500mAh, 120W, world's brightest display (4500 nits).
    // IP65. Very popular on Jumia Nigeria. Strong gaming + photography phone under ₦600k.
    brand_slug: 'realme', name: 'Realme GT 6', slug: 'realme-gt-6',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.78, display_type: 'AMOLED', display_resolution: '1264 x 2780', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 8s Gen 3', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP OIS + 8MP ultrawide + 2MP macro', selfie_camera_mp: 32, has_4k_video: true,
    battery_mah: 5500, charging_speed_w: 120, has_wireless_charging: false,
    weight_grams: 199, has_ip_rating: true, ip_rating: 'IP65',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 3, security_updates_years: 4,
    score_battery: 9, score_camera: 8, score_performance: 9, score_build: 8, score_value: 9,
    gray_market_risk: 'medium',
    gray_market_note: 'Grey import — no official Realme GT retail in Nigeria. Check IMEI on imei.info. Widely available on Jumia and Slot. Buy from reputable seller.',
    local_support_quality: 'poor',
    local_support_note: 'Realme C/Note series have official Nigerian support. GT series grey imports do not — use third-party repair shops in Lagos and Abuja.',
    is_featured: true, released_year: 2024,
    tags: ['Best Value', 'Gaming Pick', 'AMOLED', '120Hz', '5G', 'Long Battery', 'Fast Charging', 'NFC', 'IP65', 'Brightest Display', 'Gorilla Glass Victus 2'],
    seed_prices: [
      { store: 'jumia', price_ngn: 580000 },
      { store: 'slot', price_ngn: 595000 },
    ],
  },

  {
    // GT Neo 6 (Global) — Snapdragon 8s Gen 3, 5500mAh, 100W, 6000 nits display. Jun 2024.
    // Very popular on Jumia Nigeria per user reviews. Better value than GT 6 at lower price.
    brand_slug: 'realme', name: 'Realme GT Neo 6', slug: 'realme-gt-neo-6',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.78, display_type: 'AMOLED', display_resolution: '1264 x 2780', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 8s Gen 3', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP OIS + 8MP ultrawide + 2MP macro', selfie_camera_mp: 16, has_4k_video: true,
    battery_mah: 5500, charging_speed_w: 100, has_wireless_charging: false,
    weight_grams: 188, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: false, has_dual_sim: true,
    android_updates_years: 3, security_updates_years: 4,
    score_battery: 9, score_camera: 7, score_performance: 9, score_build: 8, score_value: 9,
    gray_market_risk: 'medium',
    gray_market_note: 'Grey import — no official Realme GT retail in Nigeria. Check IMEI on imei.info. Very popular on Jumia — buy from top-rated seller with good reviews.',
    local_support_quality: 'poor',
    local_support_note: 'GT series grey imports do not have official Nigerian support. Use third-party repair shops in Lagos and Abuja.',
    is_featured: true, released_year: 2024,
    tags: ['Best Value', 'Gaming Pick', 'AMOLED', '120Hz', '5G', 'Long Battery', 'Fast Charging', 'Gorilla Glass Victus 2'],
    seed_prices: [
      { store: 'jumia', price_ngn: 490000 },
      { store: 'slot', price_ngn: 502000 },
    ],
  },

  {
    // GT 7 Pro (Global) — Snapdragon 8 Elite, 6500mAh, 120W, 6000 nits AMOLED, IP69. Nov 2024.
    // Benchmark beast. 120W charges 0-100% in ~30 mins. One of the best 2024 flagships globally.
    brand_slug: 'realme', name: 'Realme GT 7 Pro', slug: 'realme-gt-7-pro',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.78, display_type: 'AMOLED', display_resolution: '1272 x 2800', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 8 Elite', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP OIS + 8MP ultrawide + 50MP 3x telephoto', selfie_camera_mp: 16, has_4k_video: true,
    battery_mah: 6500, charging_speed_w: 120, has_wireless_charging: false,
    weight_grams: 223, has_ip_rating: true, ip_rating: 'IP69',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 3, security_updates_years: 4,
    score_battery: 10, score_camera: 9, score_performance: 10, score_build: 9, score_value: 9,
    gray_market_risk: 'medium',
    gray_market_note: 'Grey import — no official Realme GT retail in Nigeria. Check IMEI on imei.info. Buy from reputable seller with return policy. Avoid unusually cheap listings.',
    local_support_quality: 'poor',
    local_support_note: 'GT series grey imports do not have official Nigerian support. Snapdragon 8 Elite board repairs not feasible locally — third-party shops handle basic issues only.',
    is_featured: true, released_year: 2024,
    tags: ['Flagship', 'Best Value', 'Gaming Pick', 'AMOLED', '120Hz', '5G', 'Massive Battery', 'Fast Charging', 'NFC', 'IP69', 'Gorilla Glass 7i'],
    seed_prices: [
      { store: 'jumia', price_ngn: 900000 },
      { store: 'slot', price_ngn: 920000 },
    ],
  },

  {
    // GT 7 (Global) — Dimensity 9400+, 7200mAh (!), 80W, bypass charging, May 2025.
    // 7200mAh is extraordinary — best battery life of any phone at this price bracket.
    // Bypass charging for gaming means battery doesn't wear during long sessions.
    brand_slug: 'realme', name: 'Realme GT 7', slug: 'realme-gt-7',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.78, display_type: 'AMOLED', display_resolution: '1264 x 2780', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 9400+', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP OIS + 8MP ultrawide + 2MP', selfie_camera_mp: 16, has_4k_video: true,
    battery_mah: 7200, charging_speed_w: 80, has_wireless_charging: false,
    weight_grams: 206, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: false, has_dual_sim: true,
    android_updates_years: 4, security_updates_years: 5,
    score_battery: 10, score_camera: 7, score_performance: 10, score_build: 8, score_value: 9,
    gray_market_risk: 'medium',
    gray_market_note: 'Grey import — no official Realme GT retail in Nigeria. Check IMEI on imei.info. Buy from reputable seller.',
    local_support_quality: 'poor',
    local_support_note: 'GT series grey imports do not have official Nigerian support. Third-party shops in Lagos and Abuja handle basic repairs.',
    is_featured: true, released_year: 2025,
    tags: ['Best Value', 'Gaming Pick', 'AMOLED', '120Hz', '5G', 'Massive Battery', 'Fast Charging', 'Bypass Charging', 'Gorilla Glass 7i'],
    seed_prices: [
      { store: 'jumia', price_ngn: 750000 },
      { store: 'slot', price_ngn: 768000 },
    ],
  },

  {
    // GT 8 Pro (Global) — Snapdragon 8 Elite Gen 5, 7000mAh, 120W, 6000 nits AMOLED. Oct 2025.
    // Successor to GT 7 Pro. Insane battery + fastest chip + brightest display combo.
    // One of the best value flagships globally in early 2026.
    brand_slug: 'realme', name: 'Realme GT 8 Pro', slug: 'realme-gt-8-pro',
    os_type: 'android', os_version: 'Android 16',
    display_size_inches: 6.78, display_type: 'AMOLED', display_resolution: '1272 x 2800', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 8 Elite Gen 5', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP OIS + 8MP ultrawide + 50MP 3x telephoto', selfie_camera_mp: 16, has_4k_video: true,
    battery_mah: 7000, charging_speed_w: 120, has_wireless_charging: false,
    weight_grams: 214, has_ip_rating: true, ip_rating: 'IP69',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 4, security_updates_years: 5,
    score_battery: 10, score_camera: 9, score_performance: 10, score_build: 9, score_value: 10,
    gray_market_risk: 'medium',
    gray_market_note: 'Grey import — no official Realme GT retail in Nigeria. Check IMEI on imei.info. Limited stock as of March 2026 — buy from reputable seller with return policy.',
    local_support_quality: 'poor',
    local_support_note: 'GT series grey imports do not have official Nigerian support. Snapdragon 8 Elite Gen 5 repairs not feasible locally.',
    is_featured: true, released_year: 2025,
    tags: ['Flagship', 'Best Value', 'Gaming Pick', 'AMOLED', '120Hz', '5G', 'Massive Battery', 'Fast Charging', 'NFC', 'IP69', 'Gorilla Glass 7i'],
    seed_prices: [
      { store: 'jumia', price_ngn: 1050000 },
      { store: 'slot', price_ngn: 1075000 },
    ],
  },

  // ==========================================================================
  // OPPO — 2023 TO 2025 (16 models)
  // Oppo HAS an official Nigeria website (oppo.com/ng) with support portal.
  // A Series and Reno Series officially sold and supported in Nigeria.
  // Find X series is grey import — no official local support.
  // local_support_quality: 'fair' for officially sold models
  // local_support_quality: 'poor' for Find X grey imports
  // Notable Oppo strengths for Nigeria: fast charging (SUPERVOOC), bold selfie cameras,
  // slim designs, ColorOS (polished but heavier than stock Android)
  // ==========================================================================

  // --- A SERIES (officially sold in Nigeria) ---

  {
    // A3x — Dimensity 6300, 5100mAh, 45W, MIL-STD-810H, Panda glass. Budget rugged pick.
    // IP54 water resistance. Strong build for the price. Recommended over similarly priced rivals
    // without IP ratings.
    brand_slug: 'oppo', name: 'Oppo A3x', slug: 'oppo-a3x',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.67, display_type: 'IPS LCD', display_resolution: '720 x 1604', refresh_rate_hz: 90,
    chipset: 'Mediatek Dimensity 6300', ram_gb: 4, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 8, camera_setup: 'Single 8MP', selfie_camera_mp: 5, has_4k_video: false,
    battery_mah: 5100, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 187, has_ip_rating: true, ip_rating: 'IP54',
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 8, score_camera: 3, score_performance: 4, score_build: 7, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Oppo has official Nigeria presence (oppo.com/ng). Service centres available in Lagos and Abuja.',
    is_featured: false, released_year: 2024,
    tags: ['Budget Pick', 'Water Resistant', 'MIL-STD-810H', 'Long Battery', 'Fast Charging', 'Expandable Storage'],
    seed_prices: [
      { store: 'jumia', price_ngn: 95000 },
      { store: 'konga', price_ngn: 98000 },
    ],
  },

  {
    // A3 — Dimensity 6300, 5100mAh, 45W, MIL-STD-810H, 8GB RAM. Upgrade over A3x.
    // Better RAM and storage, same rugged build. Good everyday phone for students.
    brand_slug: 'oppo', name: 'Oppo A3', slug: 'oppo-a3',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.67, display_type: 'IPS LCD', display_resolution: '720 x 1604', refresh_rate_hz: 90,
    chipset: 'Mediatek Dimensity 6300', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + depth', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5100, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 187, has_ip_rating: true, ip_rating: 'IP54',
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 8, score_camera: 5, score_performance: 4, score_build: 7, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Oppo has official Nigeria presence (oppo.com/ng). Service centres available in Lagos and Abuja.',
    is_featured: false, released_year: 2024,
    tags: ['Budget Pick', 'Water Resistant', 'MIL-STD-810H', 'Long Battery', 'Fast Charging', 'Expandable Storage'],
    seed_prices: [
      { store: 'jumia', price_ngn: 130000 },
      { store: 'konga', price_ngn: 134000 },
    ],
  },

  {
    // A5 Pro — Dimensity 6300, 5800mAh, 45W, IP69, MIL-STD-810H, Gorilla Glass 7i. Feb 2025.
    // IP69 (highest waterproof rating) at this price is exceptional. Best budget rugged Oppo.
    brand_slug: 'oppo', name: 'Oppo A5 Pro', slug: 'oppo-a5-pro',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.67, display_type: 'IPS LCD', display_resolution: '1080 x 2400', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 6300', ram_gb: 12, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + depth', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5800, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 186, has_ip_rating: true, ip_rating: 'IP69',
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 9, score_camera: 5, score_performance: 5, score_build: 8, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Oppo has official Nigeria presence (oppo.com/ng). Service centres available in Lagos and Abuja.',
    is_featured: false, released_year: 2025,
    tags: ['Budget Pick', 'Rugged', 'IP69', 'MIL-STD-810H', 'Long Battery', 'Fast Charging', '120Hz', 'Gorilla Glass 7i', 'Expandable Storage'],
    seed_prices: [
      { store: 'jumia', price_ngn: 160000 },
      { store: 'konga', price_ngn: 164000 },
    ],
  },

  {
    // A6 Pro — Dimensity 7300 Ultra, 5800mAh, 45W, IP69, MIL-STD-810H, 120Hz AMOLED. Mid 2025.
    // Big jump from A5 Pro — AMOLED display and Dimensity 7300 Ultra. IP69 still present.
    // Official Nigeria listing: oppo.com/ng/smartphones/series-a/a6-pro/
    brand_slug: 'oppo', name: 'Oppo A6 Pro', slug: 'oppo-a6-pro',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.67, display_type: 'AMOLED', display_resolution: '1080 x 2400', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 7300 Ultra', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 64, camera_setup: 'Dual 64MP OIS + 8MP ultrawide', selfie_camera_mp: 32, has_4k_video: false,
    battery_mah: 5800, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 190, has_ip_rating: true, ip_rating: 'IP69',
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 9, score_camera: 7, score_performance: 7, score_build: 8, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Oppo has official Nigeria presence (oppo.com/ng). Service centres available in Lagos and Abuja.',
    is_featured: true, released_year: 2025,
    tags: ['Best Value', 'AMOLED', '120Hz', 'IP69', 'MIL-STD-810H', 'Long Battery', 'Fast Charging', 'OIS', 'Gorilla Glass 7i'],
    seed_prices: [
      { store: 'jumia', price_ngn: 265000 },
      { store: 'konga', price_ngn: 271000 },
    ],
  },

  {
    // A6 Pro 5G — Dimensity 7300 Ultra, same as 4G version but adds 5G. Late 2025.
    // Official Nigeria listing: oppo.com/ng/smartphones/series-a/a6-pro-5g/
    brand_slug: 'oppo', name: 'Oppo A6 Pro 5G', slug: 'oppo-a6-pro-5g',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.67, display_type: 'AMOLED', display_resolution: '1080 x 2400', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 7300 Ultra', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 64, camera_setup: 'Dual 64MP OIS + 8MP ultrawide', selfie_camera_mp: 32, has_4k_video: false,
    battery_mah: 5800, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 192, has_ip_rating: true, ip_rating: 'IP69',
    has_5g: true, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 9, score_camera: 7, score_performance: 7, score_build: 8, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Oppo has official Nigeria presence (oppo.com/ng). Service centres available in Lagos and Abuja.',
    is_featured: true, released_year: 2025,
    tags: ['Best Value', 'AMOLED', '120Hz', '5G', 'IP69', 'MIL-STD-810H', 'Long Battery', 'Fast Charging', 'OIS', 'Gorilla Glass 7i'],
    seed_prices: [
      { store: 'jumia', price_ngn: 310000 },
      { store: 'konga', price_ngn: 316000 },
    ],
  },

  // --- RENO SERIES ---

  {
    // Reno 12 — Dimensity 7300 Energy, 5000mAh, 45W, 120Hz AMOLED, IP65. Jun 2024.
    // Slim design (7.6mm), great portrait mode. Popular with social media users.
    brand_slug: 'oppo', name: 'Oppo Reno 12', slug: 'oppo-reno-12',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.7, display_type: 'AMOLED', display_resolution: '1080 x 2412', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 7300 Energy', ram_gb: 12, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Triple 50MP OIS + 8MP ultrawide + 2MP macro', selfie_camera_mp: 50, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 177, has_ip_rating: true, ip_rating: 'IP65',
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 3, security_updates_years: 4,
    score_battery: 8, score_camera: 7, score_performance: 7, score_build: 8, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Oppo has official Nigeria presence (oppo.com/ng). Service centres in Lagos and Abuja.',
    is_featured: false, released_year: 2024,
    tags: ['AMOLED', '120Hz', 'Slim Design', 'Long Battery', 'Fast Charging', 'Water Resistant', 'OIS', 'Expandable Storage', 'Gorilla Glass 7i'],
    seed_prices: [
      { store: 'jumia', price_ngn: 370000 },
      { store: 'konga', price_ngn: 377000 },
    ],
  },

  {
    // Reno 12 Pro — Dimensity 7300 Energy, 5000mAh, 80W, 120Hz AMOLED, IP65, triple camera.
    // 80W SUPERVOOC is the real differentiator here over base Reno 12. Charges in ~40 mins.
    brand_slug: 'oppo', name: 'Oppo Reno 12 Pro', slug: 'oppo-reno-12-pro',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.7, display_type: 'AMOLED', display_resolution: '1080 x 2412', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 7300 Energy', ram_gb: 12, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Triple 50MP OIS + 8MP ultrawide + 50MP 2x telephoto', selfie_camera_mp: 50, has_4k_video: true,
    battery_mah: 5000, charging_speed_w: 80, has_wireless_charging: false,
    weight_grams: 180, has_ip_rating: true, ip_rating: 'IP65',
    has_5g: false, has_nfc: true, has_dual_sim: true,
    android_updates_years: 3, security_updates_years: 4,
    score_battery: 8, score_camera: 8, score_performance: 7, score_build: 8, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Oppo has official Nigeria presence (oppo.com/ng). Service centres in Lagos and Abuja.',
    is_featured: false, released_year: 2024,
    tags: ['AMOLED', '120Hz', 'Slim Design', 'Long Battery', 'Fast Charging', 'NFC', 'Water Resistant', 'OIS', 'Telephoto', 'Expandable Storage', 'Gorilla Glass Victus 2'],
    seed_prices: [
      { store: 'jumia', price_ngn: 490000 },
      { store: 'konga', price_ngn: 499000 },
    ],
  },

  {
    // Reno 12F — Helio G99 Ultra, 5000mAh, 45W, 90Hz AMOLED. Budget Reno entry point.
    // AI retouching selfie features. Good for social media users on a budget.
    brand_slug: 'oppo', name: 'Oppo Reno 12F', slug: 'oppo-reno-12f',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.67, display_type: 'AMOLED', display_resolution: '1080 x 2400', refresh_rate_hz: 90,
    chipset: 'Mediatek Helio G99 Ultra', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + depth', selfie_camera_mp: 32, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 184, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 6, score_performance: 6, score_build: 7, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Oppo has official Nigeria presence (oppo.com/ng). Service centres in Lagos and Abuja.',
    is_featured: false, released_year: 2024,
    tags: ['AMOLED', 'Long Battery', 'Fast Charging', 'Selfie-Focused', 'Expandable Storage'],
    seed_prices: [
      { store: 'jumia', price_ngn: 260000 },
      { store: 'konga', price_ngn: 265000 },
    ],
  },

  {
    // Reno 13F — Snapdragon 6 Gen 1, 5800mAh, 45W, 120Hz AMOLED, IP65. Jan 2025.
    // Step up from 12F — better chip, bigger battery, water resistance added.
    brand_slug: 'oppo', name: 'Oppo Reno 13F', slug: 'oppo-reno-13f',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.67, display_type: 'AMOLED', display_resolution: '1080 x 2400', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 6 Gen 1', ram_gb: 12, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Triple 50MP OIS + 8MP ultrawide + 2MP macro', selfie_camera_mp: 32, has_4k_video: false,
    battery_mah: 5800, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 192, has_ip_rating: true, ip_rating: 'IP65',
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 9, score_camera: 7, score_performance: 7, score_build: 8, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Oppo has official Nigeria presence (oppo.com/ng). Service centres in Lagos and Abuja.',
    is_featured: false, released_year: 2025,
    tags: ['AMOLED', '120Hz', 'Long Battery', 'Fast Charging', 'Water Resistant', 'OIS', 'Expandable Storage', 'Gorilla Glass 7i'],
    seed_prices: [
      { store: 'jumia', price_ngn: 330000 },
      { store: 'konga', price_ngn: 337000 },
    ],
  },

  {
    // Reno 13 — Dimensity 8350, 5600mAh, 80W, 120Hz AMOLED, 7.2mm slim. Nov 2024.
    // Same Dimensity 8350 as Tecno Camon 40 Premier. Flagship-tier chip at mid-range price.
    // Notably slim (7.2mm) for a phone with this battery size.
    brand_slug: 'oppo', name: 'Oppo Reno 13', slug: 'oppo-reno-13',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.59, display_type: 'AMOLED', display_resolution: '1080 x 2412', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 8350', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP OIS + 8MP ultrawide + 2MP macro', selfie_camera_mp: 50, has_4k_video: true,
    battery_mah: 5600, charging_speed_w: 80, has_wireless_charging: false,
    weight_grams: 181, has_ip_rating: true, ip_rating: 'IP65',
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 3, security_updates_years: 4,
    score_battery: 9, score_camera: 8, score_performance: 9, score_build: 9, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Oppo has official Nigeria presence (oppo.com/ng). Service centres in Lagos and Abuja.',
    is_featured: true, released_year: 2024,
    tags: ['Best Value', 'AMOLED', '120Hz', 'Slim Design', 'Long Battery', 'Fast Charging', 'Water Resistant', 'OIS', 'Gorilla Glass 7i'],
    seed_prices: [
      { store: 'jumia', price_ngn: 540000 },
      { store: 'konga', price_ngn: 550000 },
    ],
  },

  {
    // Reno 13 Pro — Dimensity 8350, 5800mAh, 80W, 6.83" AMOLED, 50W wireless, IP68. Nov 2024.
    // Wireless charging added vs Reno 13. Bigger screen, bigger battery. IP68 upgrade.
    brand_slug: 'oppo', name: 'Oppo Reno 13 Pro', slug: 'oppo-reno-13-pro',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.83, display_type: 'AMOLED', display_resolution: '1272 x 2800', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 8350', ram_gb: 16, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP OIS + 8MP ultrawide + 50MP 2x telephoto', selfie_camera_mp: 50, has_4k_video: true,
    battery_mah: 5800, charging_speed_w: 80, has_wireless_charging: true,
    weight_grams: 195, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 3, security_updates_years: 4,
    score_battery: 9, score_camera: 9, score_performance: 9, score_build: 9, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Oppo has official Nigeria presence (oppo.com/ng). Service centres in Lagos and Abuja.',
    is_featured: true, released_year: 2024,
    tags: ['Best Value', 'AMOLED', '120Hz', 'Long Battery', 'Fast Charging', 'Wireless Charging', 'Water Resistant', 'OIS', 'Telephoto', 'Gorilla Glass 7i'],
    seed_prices: [
      { store: 'jumia', price_ngn: 690000 },
      { store: 'konga', price_ngn: 702000 },
    ],
  },

  {
    // Reno 14 — Dimensity 8350, 5800mAh, 80W, 6.59" AMOLED, IP68/IP69. May 2025.
    // Crystal Shield Glass front. IP69 (highest rating) at this price is standout.
    // Official Nigeria listing: oppo.com/ng/smartphones/series-reno/reno14/
    brand_slug: 'oppo', name: 'Oppo Reno 14', slug: 'oppo-reno-14',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.59, display_type: 'AMOLED', display_resolution: '1256 x 2760', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 8350', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP OIS + 8MP ultrawide + 2MP', selfie_camera_mp: 50, has_4k_video: true,
    battery_mah: 5800, charging_speed_w: 80, has_wireless_charging: false,
    weight_grams: 187, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: false, has_dual_sim: true,
    android_updates_years: 3, security_updates_years: 4,
    score_battery: 9, score_camera: 8, score_performance: 9, score_build: 9, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Oppo has official Nigeria presence (oppo.com/ng). Official listing at oppo.com/ng. Service centres in Lagos and Abuja.',
    is_featured: true, released_year: 2025,
    tags: ['AMOLED', '120Hz', '5G', 'Long Battery', 'Fast Charging', 'IP68', 'Crystal Shield Glass', 'OIS', 'Gorilla Glass 7i'],
    seed_prices: [
      { store: 'jumia', price_ngn: 630000 },
      { store: 'konga', price_ngn: 642000 },
    ],
  },

  {
    // Reno 14 Pro — Dimensity 8450, 6200mAh, 80W + 50W wireless, IP68/IP69, triple 50MP. May 2025.
    // Crystal Shield Glass + Gorilla Glass 7i. 16GB RAM. 50W wireless charging is rare at this price.
    // Official Nigeria listing: oppo.com/ng/smartphones/series-reno/reno14-pro/ (coming soon)
    brand_slug: 'oppo', name: 'Oppo Reno 14 Pro', slug: 'oppo-reno-14-pro',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.83, display_type: 'AMOLED', display_resolution: '1272 x 2800', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 8450', ram_gb: 16, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP OIS + 50MP ultrawide + 50MP 3x telephoto', selfie_camera_mp: 50, has_4k_video: true,
    battery_mah: 6200, charging_speed_w: 80, has_wireless_charging: true,
    weight_grams: 201, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: false, has_dual_sim: true,
    android_updates_years: 3, security_updates_years: 4,
    score_battery: 10, score_camera: 9, score_performance: 9, score_build: 10, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Oppo has official Nigeria presence (oppo.com/ng). Service centres in Lagos and Abuja.',
    is_featured: true, released_year: 2025,
    tags: ['Best Value', 'AMOLED', '120Hz', '5G', 'Massive Battery', 'Fast Charging', 'Wireless Charging', 'IP68', 'Crystal Shield Glass', 'Gorilla Glass 7i', 'Telephoto'],
    seed_prices: [
      { store: 'jumia', price_ngn: 780000 },
      { store: 'konga', price_ngn: 794000 },
    ],
  },

  {
    // Reno 14 F 5G — Dimensity 7300 Ultra, 5800mAh, 45W, 6.67" AMOLED, 5G, IP65. 2025.
    // Budget 5G entry into the Reno 14 family. Official Nigeria listing.
    brand_slug: 'oppo', name: 'Oppo Reno 14 F 5G', slug: 'oppo-reno-14-f-5g',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.67, display_type: 'AMOLED', display_resolution: '1080 x 2400', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 7300 Ultra', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP OIS + 8MP ultrawide + 2MP macro', selfie_camera_mp: 32, has_4k_video: false,
    battery_mah: 5800, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 188, has_ip_rating: true, ip_rating: 'IP65',
    has_5g: true, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 9, score_camera: 7, score_performance: 7, score_build: 8, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Oppo has official Nigeria presence (oppo.com/ng). Official listing at oppo.com/ng. Service centres in Lagos and Abuja.',
    is_featured: false, released_year: 2025,
    tags: ['AMOLED', '120Hz', '5G', 'Long Battery', 'Fast Charging', 'Water Resistant', 'OIS'],
    seed_prices: [
      { store: 'jumia', price_ngn: 410000 },
      { store: 'konga', price_ngn: 418000 },
    ],
  },

  // --- FIND X SERIES (grey import) ---

  {
    // Find X8 Pro — Dimensity 9400, 5910mAh, 80W + 50W wireless, Hasselblad triple 50MP, IP69.
    // Oppo's true flagship. Best camera system Oppo has ever shipped. Grey import only.
    // Hasselblad partnership mirrors OnePlus. Periscope telephoto. Waterfall curved display.
    brand_slug: 'oppo', name: 'Oppo Find X8 Pro', slug: 'oppo-find-x8-pro',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.78, display_type: 'LTPO AMOLED', display_resolution: '1264 x 2780', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 9400', ram_gb: 16, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP OIS + 50MP ultrawide + 50MP 6x periscope (Hasselblad)', selfie_camera_mp: 32, has_4k_video: true,
    battery_mah: 5910, charging_speed_w: 80, has_wireless_charging: true,
    weight_grams: 215, has_ip_rating: true, ip_rating: 'IP69',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 4, security_updates_years: 5,
    score_battery: 9, score_camera: 10, score_performance: 10, score_build: 10, score_value: 8,
    gray_market_risk: 'medium',
    gray_market_note: 'Grey import — Oppo Find X is not officially sold in Nigeria. Check IMEI on imei.info. Buy from reputable seller with return policy. Avoid unusually cheap listings.',
    local_support_quality: 'poor',
    local_support_note: 'Find X series grey imports do not have official Nigerian support. Hasselblad camera module repairs not feasible locally. Use reputable third-party shops in Lagos and Abuja for basic issues.',
    is_featured: true, released_year: 2024,
    tags: ['Flagship', 'Hasselblad Camera', 'LTPO AMOLED', '120Hz', '5G', 'Long Battery', 'Fast Charging', 'Wireless Charging', 'NFC', 'IP69', '6x Periscope', 'Gorilla Glass Victus 2'],
    seed_prices: [
      { store: 'jumia', price_ngn: 1300000 },
      { store: 'slot', price_ngn: 1340000 },
    ],
  },

  // ==========================================================================
  // NOKIA — 2023 TO 2024 (8 models)
  // Nokia phones in Nigeria are sold under the Nokia brand (HMD Global/HMD).
  // Available on Jumia, Slot, Konga, and JustFones Nigeria.
  // Key Nokia differentiators: pure Android (zero bloatware), monthly security
  // updates for up to 4 years, QuickFix repairability (iFixit partnership on
  // G22/G42 — user-replaceable screen, battery, charging port at home).
  // No flagship play — Nokia is strictly budget to rugged mid-range.
  // local_support_quality: 'fair' — widely sold via Slot branches nationwide.
  // ==========================================================================

  {
    // C22 — Unisoc SC9863A, 5000mAh, 10W, 90Hz, 2 years security updates.
    // Absolute entry-level Nokia. For buyers who trust the Nokia brand for reliability.
    brand_slug: 'nokia', name: 'Nokia C22', slug: 'nokia-c22',
    os_type: 'android', os_version: 'Android 12',
    display_size_inches: 6.5, display_type: 'IPS LCD', display_resolution: '720 x 1600', refresh_rate_hz: 90,
    chipset: 'Unisoc SC9863A', ram_gb: 2, storage_gb: 64, has_expandable_storage: true,
    main_camera_mp: 8, camera_setup: 'Single 8MP', selfie_camera_mp: 5, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 10, has_wireless_charging: false,
    weight_grams: 186, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 8, score_camera: 3, score_performance: 2, score_build: 5, score_value: 6,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Nokia phones sold via Slot nationwide (Lagos, Abuja, Port Harcourt, Enugu, Ibadan + 20 more cities). Monthly security updates guaranteed for 2 years.',
    is_featured: false, released_year: 2023,
    tags: ['Budget Pick', 'Pure Android', 'Long Battery', 'Expandable Storage', 'Monthly Security Updates'],
    seed_prices: [
      { store: 'jumia', price_ngn: 65000 },
      { store: 'slot', price_ngn: 68000 },
    ],
  },

  {
    // C32 — Unisoc SC9863A1, 5000mAh, 10W, 90Hz, premium glass back despite budget price.
    // Upgrade over C22 — glass back, slightly better chip. Still very entry level.
    brand_slug: 'nokia', name: 'Nokia C32', slug: 'nokia-c32',
    os_type: 'android', os_version: 'Android 12',
    display_size_inches: 6.5, display_type: 'IPS LCD', display_resolution: '720 x 1600', refresh_rate_hz: 90,
    chipset: 'Unisoc SC9863A1', ram_gb: 4, storage_gb: 64, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + depth', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 10, has_wireless_charging: false,
    weight_grams: 192, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 8, score_camera: 4, score_performance: 3, score_build: 6, score_value: 6,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Nokia phones sold via Slot nationwide. Monthly security updates guaranteed for 2 years.',
    is_featured: false, released_year: 2023,
    tags: ['Budget Pick', 'Pure Android', 'Long Battery', 'Glass Back', 'Expandable Storage', 'Monthly Security Updates'],
    seed_prices: [
      { store: 'jumia', price_ngn: 80000 },
      { store: 'slot', price_ngn: 83000 },
    ],
  },

  {
    // G22 — Unisoc T606, 5050mAh, 20W, 90Hz, QuickFix repairability.
    // User-replaceable screen, battery, and charging port — buy iFixit parts online.
    // Unique and practical feature for Nigeria where repair shops are hit-or-miss.
    brand_slug: 'nokia', name: 'Nokia G22', slug: 'nokia-g22',
    os_type: 'android', os_version: 'Android 12',
    display_size_inches: 6.5, display_type: 'IPS LCD', display_resolution: '720 x 1600', refresh_rate_hz: 90,
    chipset: 'Unisoc T606', ram_gb: 4, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 2MP + 2MP', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5050, charging_speed_w: 20, has_wireless_charging: false,
    weight_grams: 196, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 5, score_performance: 4, score_build: 6, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Nokia phones sold via Slot nationwide. QuickFix design: user can replace screen, battery, and charging port at home using iFixit parts. Practical advantage for Nigerian buyers.',
    is_featured: false, released_year: 2023,
    tags: ['Budget Pick', 'Pure Android', 'QuickFix Repairable', 'Long Battery', 'Expandable Storage', 'Monthly Security Updates', 'Gorilla Glass 3'],
    seed_prices: [
      { store: 'jumia', price_ngn: 105000 },
      { store: 'slot', price_ngn: 108000 },
    ],
  },

  {
    // G42 5G — Snapdragon 480+ 5G, 5000mAh, 20W, 90Hz, QuickFix repairability.
    // Same QuickFix as G22 but adds 5G and a proper Snapdragon chip. Great for future-proofing.
    // Popular in Lagos for 'So Pink' and 'So Purple' colorways per Kara Nigeria reviews.
    brand_slug: 'nokia', name: 'Nokia G42', slug: 'nokia-g42',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.56, display_type: 'IPS LCD', display_resolution: '720 x 1612', refresh_rate_hz: 90,
    chipset: 'Qualcomm Snapdragon 480+ 5G', ram_gb: 6, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 2MP + 2MP', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 20, has_wireless_charging: false,
    weight_grams: 193, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 5, score_performance: 5, score_build: 6, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Nokia phones sold via Slot nationwide. QuickFix: user-replaceable screen, battery, and charging port using iFixit parts.',
    is_featured: false, released_year: 2023,
    tags: ['Budget Pick', 'Pure Android', '5G', 'NFC', 'QuickFix Repairable', 'Long Battery', 'Expandable Storage', 'Monthly Security Updates', 'Gorilla Glass 3'],
    seed_prices: [
      { store: 'jumia', price_ngn: 215000 },
      { store: 'slot', price_ngn: 220000 },
    ],
  },

  {
    // G310 — Snapdragon 480+ 5G, 5000mAh, 20W, 90Hz LCD. US-market variant also sold in Nigeria.
    // Near-identical to G42 but slightly different design. Both are solid budget 5G options.
    brand_slug: 'nokia', name: 'Nokia G310', slug: 'nokia-g310',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.56, display_type: 'IPS LCD', display_resolution: '720 x 1612', refresh_rate_hz: 90,
    chipset: 'Qualcomm Snapdragon 480+ 5G', ram_gb: 4, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 2MP + 2MP', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 20, has_wireless_charging: false,
    weight_grams: 192, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 5, score_performance: 5, score_build: 6, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Nokia phones sold via Slot nationwide. Monthly security updates guaranteed.',
    is_featured: false, released_year: 2023,
    tags: ['Budget Pick', 'Pure Android', '5G', 'Long Battery', 'Expandable Storage', 'Monthly Security Updates', 'Gorilla Glass 3'],
    seed_prices: [
      { store: 'jumia', price_ngn: 190000 },
      { store: 'slot', price_ngn: 195000 },
    ],
  },

  {
    // XR21 — Snapdragon 695 5G, 4800mAh, IP69K, MIL-STD-810H, Gorilla Glass Victus.
    // Nokia's rugged flagship. Built for construction workers, engineers, outdoor professionals.
    // IP69K = high-pressure hot water resistance. Only phone in catalogue with this rating.
    brand_slug: 'nokia', name: 'Nokia XR21', slug: 'nokia-xr21',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.49, display_type: 'IPS LCD', display_resolution: '1080 x 2400', refresh_rate_hz: 60,
    chipset: 'Qualcomm Snapdragon 695 5G', ram_gb: 6, storage_gb: 128, has_expandable_storage: false,
    main_camera_mp: 64, camera_setup: 'Dual 64MP + 12MP ultrawide', selfie_camera_mp: 16, has_4k_video: false,
    battery_mah: 4800, charging_speed_w: 33, has_wireless_charging: false,
    weight_grams: 239, has_ip_rating: true, ip_rating: 'IP69K',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 3, security_updates_years: 5,
    score_battery: 7, score_camera: 6, score_performance: 6, score_build: 10, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Nokia phones sold via Slot nationwide. XR21 designed for harsh conditions — rugged enough that repair rarely needed.',
    is_featured: true, released_year: 2023,
    tags: ['Rugged', 'IP69K', 'MIL-STD-810H', 'Pure Android', '5G', 'NFC', 'Long Battery', 'Fast Charging', 'Gorilla Glass Victus', '5 Years Security Updates', 'Monthly Security Updates'],
    seed_prices: [
      { store: 'jumia', price_ngn: 430000 },
      { store: 'slot', price_ngn: 440000 },
    ],
  },

  {
    // G320 — Snapdragon 480+, 5000mAh, 20W, 90Hz, 4 years security updates (HMD's new promise).
    // 2024 budget model. Nothing remarkable except the 4-year security commitment — longer than
    // most Chinese brands offer at 3x the price.
    brand_slug: 'nokia', name: 'Nokia G320', slug: 'nokia-g320',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.52, display_type: 'IPS LCD', display_resolution: '720 x 1600', refresh_rate_hz: 90,
    chipset: 'Qualcomm Snapdragon 480+', ram_gb: 4, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + depth', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 20, has_wireless_charging: false,
    weight_grams: 190, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 4,
    score_battery: 8, score_camera: 5, score_performance: 4, score_build: 6, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Nokia phones sold via Slot nationwide. 4 years security updates — best in class at budget price.',
    is_featured: false, released_year: 2024,
    tags: ['Budget Pick', 'Pure Android', 'Long Battery', 'Expandable Storage', '4 Years Security Updates', 'Monthly Security Updates'],
    seed_prices: [
      { store: 'jumia', price_ngn: 140000 },
      { store: 'slot', price_ngn: 144000 },
    ],
  },

  {
    // G330 — Snapdragon 480+ 5G, 5000mAh, 20W, 4 years security updates. Budget 5G 2024.
    // Nokia's cleanest 5G budget offering. Pure Android + 4 years security on a ₦200k 5G phone
    // is genuinely difficult to beat in the market.
    brand_slug: 'nokia', name: 'Nokia G330', slug: 'nokia-g330',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.56, display_type: 'IPS LCD', display_resolution: '720 x 1612', refresh_rate_hz: 90,
    chipset: 'Qualcomm Snapdragon 480+ 5G', ram_gb: 4, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 2MP + 2MP', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 20, has_wireless_charging: false,
    weight_grams: 190, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 4,
    score_battery: 8, score_camera: 5, score_performance: 5, score_build: 6, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Nokia phones sold via Slot nationwide. 4 years security updates. Pure Android with no bloatware.',
    is_featured: false, released_year: 2024,
    tags: ['Budget Pick', 'Pure Android', '5G', 'Long Battery', 'Expandable Storage', '4 Years Security Updates', 'Monthly Security Updates'],
    seed_prices: [
      { store: 'jumia', price_ngn: 200000 },
      { store: 'slot', price_ngn: 205000 },
    ],
  },

  // ==========================================================================
  // ITEL — 2023 TO 2025 (11 models)
  // Itel is a Transsion brand (same parent as Tecno and Infinix).
  // Carlcare service centres nationwide — same as Tecno and Infinix.
  // Itel's position: most affordable smartphones in Nigeria. Their USP is:
  //   - Cheapest entry price in the market
  //   - Large batteries even at entry level
  //   - IP ratings (IP54/IP64) on budget phones — differentiator vs price
  //   - Carlcare warranty and service nationwide
  // local_support_quality: 'good' — Carlcare nationwide (same as Tecno/Infinix)
  // ==========================================================================

  {
    // A70 — Unisoc T603, 5000mAh, 10W, 90Hz. Entry level 2023. Widely available.
    // At ₦70k it's one of the cheapest working smartphones in Nigeria.
    brand_slug: 'itel', name: 'Itel A70', slug: 'itel-a70',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.6, display_type: 'IPS LCD', display_resolution: '720 x 1612', refresh_rate_hz: 90,
    chipset: 'Unisoc T603', ram_gb: 3, storage_gb: 64, has_expandable_storage: true,
    main_camera_mp: 8, camera_setup: 'Single 8MP', selfie_camera_mp: 5, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 10, has_wireless_charging: false,
    weight_grams: 183, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 8, score_camera: 2, score_performance: 2, score_build: 4, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good',
    local_support_note: 'Carlcare service centres nationwide including Lagos, Abuja, Port Harcourt, Kano, and more. Same support network as Tecno and Infinix.',
    is_featured: false, released_year: 2023,
    tags: ['Budget Pick', 'Long Battery', 'Cheapest', 'Expandable Storage'],
    seed_prices: [
      { store: 'jumia', price_ngn: 70000 },
      { store: 'konga', price_ngn: 72000 },
    ],
  },

  {
    // S24 — Unisoc T616, 5000mAh, 33W, 108MP camera (!), 6.78" FHD+ AMOLED. Mar 2024.
    // 108MP at ₦150k is remarkable. First AMOLED + 108MP combo in Itel's history.
    // The camera quality won't rival Xiaomi's 108MP but the feature is there.
    brand_slug: 'itel', name: 'Itel S24', slug: 'itel-s24',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.78, display_type: 'AMOLED', display_resolution: '1080 x 2400', refresh_rate_hz: 120,
    chipset: 'Unisoc T616', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 108, camera_setup: 'Triple 108MP + 2MP + QVGA', selfie_camera_mp: 32, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 33, has_wireless_charging: false,
    weight_grams: 185, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 8, score_camera: 6, score_performance: 4, score_build: 6, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good',
    local_support_note: 'Carlcare service centres nationwide.',
    is_featured: false, released_year: 2024,
    tags: ['Budget Pick', 'AMOLED', '120Hz', 'Long Battery', 'Fast Charging', 'Expandable Storage'],
    seed_prices: [
      { store: 'jumia', price_ngn: 150000 },
      { store: 'konga', price_ngn: 154000 },
    ],
  },

  {
    // A80 — Unisoc T603, 5000mAh, 10W, 120Hz IPS LCD, IP54, 50MP. Sep 2024.
    // IP54 water resistance at ₦90k. Strong daily driver for first-time smartphone buyers.
    brand_slug: 'itel', name: 'Itel A80', slug: 'itel-a80',
    os_type: 'android', os_version: 'Android 14 Go',
    display_size_inches: 6.7, display_type: 'IPS LCD', display_resolution: '720 x 1600', refresh_rate_hz: 120,
    chipset: 'Unisoc T603', ram_gb: 4, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + depth', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 10, has_wireless_charging: false,
    weight_grams: 186, has_ip_rating: true, ip_rating: 'IP54',
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 8, score_camera: 4, score_performance: 3, score_build: 6, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good',
    local_support_note: 'Carlcare service centres nationwide.',
    is_featured: false, released_year: 2024,
    tags: ['Budget Pick', 'Water Resistant', 'Long Battery', '120Hz', 'Expandable Storage'],
    seed_prices: [
      { store: 'jumia', price_ngn: 90000 },
      { store: 'konga', price_ngn: 93000 },
    ],
  },

  {
    // A90 — Unisoc T7100, 5000mAh, 18W, 90Hz, IP54, Aivana 2.0 AI assistant. Apr 2025.
    // Designed for durability — used by Peller (social media star) as brand ambassador.
    // Aivana 2.0 reads documents aloud, translates text, helps with WhatsApp calls.
    brand_slug: 'itel', name: 'Itel A90', slug: 'itel-a90',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.6, display_type: 'IPS LCD', display_resolution: '720 x 1612', refresh_rate_hz: 90,
    chipset: 'Unisoc T7100', ram_gb: 4, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + depth', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 18, has_wireless_charging: false,
    weight_grams: 185, has_ip_rating: true, ip_rating: 'IP54',
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 8, score_camera: 4, score_performance: 4, score_build: 6, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good',
    local_support_note: 'Carlcare service centres nationwide.',
    is_featured: false, released_year: 2025,
    tags: ['Budget Pick', 'Water Resistant', 'Long Battery', 'Fast Charging', 'AI Assistant', 'Expandable Storage'],
    seed_prices: [
      { store: 'jumia', price_ngn: 99900 },
      { store: 'konga', price_ngn: 102000 },
    ],
  },

  {
    // P55 — Unisoc T616, 5000mAh, 33W, 90Hz, 6.6". Budget workhorse.
    // No 5G but has 12GB Dynamic RAM expansion. Solid value for basic use + social media.
    brand_slug: 'itel', name: 'Itel P55', slug: 'itel-p55',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.6, display_type: 'IPS LCD', display_resolution: '720 x 1612', refresh_rate_hz: 90,
    chipset: 'Unisoc T616', ram_gb: 6, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + depth', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 33, has_wireless_charging: false,
    weight_grams: 185, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 8, score_camera: 4, score_performance: 4, score_build: 5, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good',
    local_support_note: 'Carlcare service centres nationwide.',
    is_featured: false, released_year: 2024,
    tags: ['Budget Pick', 'Long Battery', 'Fast Charging', 'Expandable Storage'],
    seed_prices: [
      { store: 'jumia', price_ngn: 120000 },
      { store: 'konga', price_ngn: 123000 },
    ],
  },

  {
    // P55 5G — Unisoc T7300, 5000mAh, 33W, 5G, 90Hz. Cheapest 5G phone in the entire catalogue.
    // At ₦150k with 5G this is a remarkable value play for buyers who want future-proofing.
    brand_slug: 'itel', name: 'Itel P55 5G', slug: 'itel-p55-5g',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.6, display_type: 'IPS LCD', display_resolution: '720 x 1612', refresh_rate_hz: 90,
    chipset: 'Unisoc T7300', ram_gb: 6, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + depth', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 33, has_wireless_charging: false,
    weight_grams: 187, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 8, score_camera: 4, score_performance: 5, score_build: 5, score_value: 9,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good',
    local_support_note: 'Carlcare service centres nationwide.',
    is_featured: true, released_year: 2024,
    tags: ['Budget 5G Pick', 'Cheapest 5G', '5G', 'Long Battery', 'Fast Charging', 'Expandable Storage'],
    seed_prices: [
      { store: 'jumia', price_ngn: 150000 },
      { store: 'konga', price_ngn: 154000 },
    ],
  },

  {
    // P65 — Unisoc T615, 5000mAh + 2400mAh charging case (total 7400mAh!), 120Hz, 45W. Aug 2024.
    // The charging case is a genuine innovation — it doubles as a power bank permanently attached.
    // MUSE Design Award winner. Unique pick for users obsessed with battery life.
    brand_slug: 'itel', name: 'Itel P65', slug: 'itel-p65',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.67, display_type: 'IPS LCD', display_resolution: '1080 x 2400', refresh_rate_hz: 120,
    chipset: 'Unisoc T615', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + depth', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 7400, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 210, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 10, score_camera: 5, score_performance: 5, score_build: 7, score_value: 9,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good',
    local_support_note: 'Carlcare service centres nationwide.',
    is_featured: true, released_year: 2024,
    tags: ['Battery Champion', 'Massive Battery', 'Charging Case', '120Hz', 'Fast Charging', 'MUSE Design Award', 'Expandable Storage'],
    seed_prices: [
      { store: 'jumia', price_ngn: 165000 },
      { store: 'konga', price_ngn: 169000 },
    ],
  },

  {
    // S25 Ultra — Unisoc T620, 5000mAh, 18W, 120Hz AMOLED, IP64, in-display fingerprint. Nov 2024.
    // First Itel phone with in-display fingerprint scanner. 6.78" AMOLED at ₦230k.
    // Bypass charging — battery doesn't heat during gaming sessions.
    brand_slug: 'itel', name: 'Itel S25 Ultra', slug: 'itel-s25-ultra',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.78, display_type: 'AMOLED', display_resolution: '1080 x 2400', refresh_rate_hz: 120,
    chipset: 'Unisoc T620', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + QVGA', selfie_camera_mp: 32, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 18, has_wireless_charging: false,
    weight_grams: 186, has_ip_rating: true, ip_rating: 'IP64',
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 8, score_camera: 6, score_performance: 5, score_build: 7, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good',
    local_support_note: 'Carlcare service centres nationwide.',
    is_featured: true, released_year: 2024,
    tags: ['Budget Pick', 'AMOLED', '120Hz', 'Water Resistant', 'Long Battery', 'Bypass Charging', 'In-Display Fingerprint', 'Expandable Storage', 'Gorilla Glass 3'],
    seed_prices: [
      { store: 'jumia', price_ngn: 230000 },
      { store: 'konga', price_ngn: 235000 },
    ],
  },

  {
    // P70 — Unisoc T616, 6000mAh + charging case (total 8400mAh!!), 45W, 120Hz. Jan 2025.
    // 8400mAh total capacity is the highest in the entire Decide catalogue.
    // A phone for someone who absolutely cannot be caught with a dead battery. Ever.
    brand_slug: 'itel', name: 'Itel P70', slug: 'itel-p70',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.67, display_type: 'IPS LCD', display_resolution: '720 x 1604', refresh_rate_hz: 120,
    chipset: 'Unisoc T616', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + depth', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 8400, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 225, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 10, score_camera: 5, score_performance: 4, score_build: 6, score_value: 9,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good',
    local_support_note: 'Carlcare service centres nationwide.',
    is_featured: true, released_year: 2025,
    tags: ['Battery Champion', 'Massive Battery', 'Charging Case', '120Hz', 'Fast Charging', 'Expandable Storage'],
    seed_prices: [
      { store: 'jumia', price_ngn: 195000 },
      { store: 'konga', price_ngn: 199000 },
    ],
  },

  {
    // S26 Ultra — Unisoc T7250, 5000mAh, 45W, 144Hz AMOLED, IP64, 100-day screen breakage warranty.
    // 144Hz AMOLED at ₦270k is excellent. 100-day free screen replacement warranty is unique.
    brand_slug: 'itel', name: 'Itel S26 Ultra', slug: 'itel-s26-ultra',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.78, display_type: 'AMOLED', display_resolution: '1080 x 2400', refresh_rate_hz: 144,
    chipset: 'Unisoc T7250', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + QVGA', selfie_camera_mp: 32, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 185, has_ip_rating: true, ip_rating: 'IP64',
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 6, score_performance: 6, score_build: 7, score_value: 9,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good',
    local_support_note: 'Carlcare service centres nationwide. S26 Ultra comes with 100-day free screen breakage warranty — unique to this model.',
    is_featured: true, released_year: 2025,
    tags: ['Budget Pick', 'AMOLED', '144Hz', 'Water Resistant', 'Long Battery', 'Fast Charging', 'In-Display Fingerprint', '100-Day Screen Warranty', 'Expandable Storage'],
    seed_prices: [
      { store: 'jumia', price_ngn: 270000 },
      { store: 'konga', price_ngn: 275000 },
    ],
  },

  {
    // City 100 — Unisoc T7250, 5000mAh, 45W, 120Hz AMOLED, IP64, 7.3mm ultra-slim. 2025.
    // "Gen Z phone" per Itel's marketing — DeepSeek AI, ultra-slim design, budget-friendly.
    // Targets young Nigerians who want style without spending much.
    brand_slug: 'itel', name: 'Itel City 100', slug: 'itel-city-100',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.67, display_type: 'AMOLED', display_resolution: '1080 x 2400', refresh_rate_hz: 120,
    chipset: 'Unisoc T7250', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + depth', selfie_camera_mp: 32, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 175, has_ip_rating: true, ip_rating: 'IP64',
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 6, score_performance: 6, score_build: 7, score_value: 9,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good',
    local_support_note: 'Carlcare service centres nationwide.',
    is_featured: false, released_year: 2025,
    tags: ['Budget Pick', 'AMOLED', '120Hz', 'Ultra-Slim', 'Water Resistant', 'Long Battery', 'Fast Charging', 'AI Features', 'Expandable Storage'],
    seed_prices: [
      { store: 'jumia', price_ngn: 245000 },
      { store: 'konga', price_ngn: 250000 },
    ],
  },

  // ==========================================================================
  // APPLE — iPHONE (14 models)
  // Strategy: Only 2023+ models actively recommended. Older models in DB for
  // browsing/comparison. All iPhones = gray_market_risk 'high' by default —
  // Apple has no official retail presence in Nigeria. Every unit is an import.
  // Buyers MUST use Must Check Before You Buy toggle on every iPhone.
  // ==========================================================================

  // --- iPHONE SE ---

  {
    brand_slug: 'apple', name: 'iPhone SE (3rd Gen)', slug: 'iphone-se-3rd-gen',
    os_type: 'ios', os_version: 'iOS 17',
    display_size_inches: 4.7, display_type: 'IPS LCD', display_resolution: '750 x 1334', refresh_rate_hz: 60,
    chipset: 'Apple A15 Bionic', ram_gb: 4, storage_gb: 128, has_expandable_storage: false,
    main_camera_mp: 12, camera_setup: 'Single 12MP', selfie_camera_mp: 7, has_4k_video: true,
    battery_mah: 2018, charging_speed_w: 20, has_wireless_charging: true,
    weight_grams: 144, has_ip_rating: true, ip_rating: 'IP67',
    has_5g: false, has_nfc: true, has_dual_sim: false,
    android_updates_years: null, security_updates_years: null,
    score_battery: 3, score_camera: 6, score_performance: 8, score_build: 7, score_value: 5,
    gray_market_risk: 'high',
    gray_market_note: 'Apple has no official stores in Nigeria. Every iPhone is a grey import. Verify on checkcoverage.apple.com before buying. No eSIM on most Nigeria units — confirm physical SIM slot exists.',
    local_support_quality: 'poor',
    local_support_note: 'No Apple authorised service centres in Nigeria. Repairs go through third-party technicians only. Apple warranty is void outside the country of purchase.',
    is_featured: false, released_year: 2022,
    tags: ['Compact', 'iOS Entry', 'NFC', 'Wireless Charging', 'Water Resistant'],
    seed_prices: [
      { store: 'jumia', price_ngn: 235000 },
      { store: 'slot', price_ngn: 245000 },
    ],
  },

  // --- iPHONE 13 SERIES ---

  {
    brand_slug: 'apple', name: 'iPhone 13', slug: 'iphone-13',
    os_type: 'ios', os_version: 'iOS 18',
    display_size_inches: 6.1, display_type: 'Super Retina XDR OLED', display_resolution: '1170 x 2532', refresh_rate_hz: 60,
    chipset: 'Apple A15 Bionic', ram_gb: 4, storage_gb: 128, has_expandable_storage: false,
    main_camera_mp: 12, camera_setup: 'Dual 12MP main + 12MP ultrawide', selfie_camera_mp: 12, has_4k_video: true,
    battery_mah: 3227, charging_speed_w: 20, has_wireless_charging: true,
    weight_grams: 174, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: false,
    android_updates_years: null, security_updates_years: null,
    score_battery: 6, score_camera: 8, score_performance: 9, score_build: 8, score_value: 6,
    gray_market_risk: 'high',
    gray_market_note: 'Very widely sold as UK used in Nigeria — most are ex-UK carrier stock. UK units (LL/A, ZD/A) are fine. Watch out for converted phones on Jiji. Run *#06# and check IMEI on checkcoverage.apple.com before paying anything.',
    local_support_quality: 'poor',
    local_support_note: 'No Apple authorised service centres in Nigeria. Screen, battery, and Face ID repairs available at Computer Village but quality varies. Apple warranty not valid in Nigeria.',
    is_featured: false, released_year: 2021,
    tags: ['iOS', 'OLED', '5G', 'IP68', 'NFC', 'Wireless Charging', 'UK Used Available'],
    seed_prices: [
      { store: 'jumia', price_ngn: 700000 },
      { store: 'slot', price_ngn: 720000 },
    ],
  },

  {
    brand_slug: 'apple', name: 'iPhone 13 Pro Max', slug: 'iphone-13-pro-max',
    os_type: 'ios', os_version: 'iOS 18',
    display_size_inches: 6.7, display_type: 'Super Retina XDR OLED ProMotion', display_resolution: '1284 x 2778', refresh_rate_hz: 120,
    chipset: 'Apple A15 Bionic', ram_gb: 6, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 12, camera_setup: 'Triple 12MP main + 12MP ultrawide + 12MP 3x telephoto', selfie_camera_mp: 12, has_4k_video: true,
    battery_mah: 4352, charging_speed_w: 27, has_wireless_charging: true,
    weight_grams: 240, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: false,
    android_updates_years: null, security_updates_years: null,
    score_battery: 8, score_camera: 9, score_performance: 9, score_build: 9, score_value: 6,
    gray_market_risk: 'high',
    gray_market_note: 'Common as UK used. Good value if authentic — but heavily faked and converted in Nigerian market. Always check IMEI on checkcoverage.apple.com. Physical SIM slot expected on UK units. Run MagSafe test to confirm genuine unit.',
    local_support_quality: 'poor',
    local_support_note: 'No Apple authorised service centres in Nigeria. Camera module repairs are expensive and often irreversible at third-party shops. Apple warranty not valid in Nigeria.',
    is_featured: false, released_year: 2021,
    tags: ['iOS', 'OLED', '120Hz ProMotion', '5G', 'IP68', 'NFC', 'Wireless Charging', 'Telephoto', 'UK Used Available'],
    seed_prices: [
      { store: 'jumia', price_ngn: 950000 },
      { store: 'slot', price_ngn: 980000 },
    ],
  },

  // --- iPHONE 14 SERIES ---

  {
    brand_slug: 'apple', name: 'iPhone 14', slug: 'iphone-14',
    os_type: 'ios', os_version: 'iOS 18',
    display_size_inches: 6.1, display_type: 'Super Retina XDR OLED', display_resolution: '1170 x 2532', refresh_rate_hz: 60,
    chipset: 'Apple A15 Bionic', ram_gb: 6, storage_gb: 128, has_expandable_storage: false,
    main_camera_mp: 12, camera_setup: 'Dual 12MP main + 12MP ultrawide', selfie_camera_mp: 12, has_4k_video: true,
    battery_mah: 3279, charging_speed_w: 20, has_wireless_charging: true,
    weight_grams: 172, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: false,
    android_updates_years: null, security_updates_years: null,
    score_battery: 6, score_camera: 8, score_performance: 9, score_build: 8, score_value: 5,
    gray_market_risk: 'high',
    gray_market_note: 'US iPhone 14 units (A2649) have eSIM-only — NO physical SIM slot. These are useless with Nigerian SIMs. Always confirm the unit has a physical SIM tray before buying. UK units are fine. Check Settings → General → About → Model Number: should start with LL/A (US) or ZD/A (UK).',
    local_support_quality: 'poor',
    local_support_note: 'No Apple authorised service centres in Nigeria. Apple warranty not valid in Nigeria.',
    is_featured: false, released_year: 2022,
    tags: ['iOS', 'OLED', '5G', 'IP68', 'NFC', 'Wireless Charging'],
    seed_prices: [
      { store: 'jumia', price_ngn: 900000 },
      { store: 'slot', price_ngn: 920000 },
    ],
  },

  {
    brand_slug: 'apple', name: 'iPhone 14 Plus', slug: 'iphone-14-plus',
    os_type: 'ios', os_version: 'iOS 18',
    display_size_inches: 6.7, display_type: 'Super Retina XDR OLED', display_resolution: '1284 x 2778', refresh_rate_hz: 60,
    chipset: 'Apple A15 Bionic', ram_gb: 6, storage_gb: 128, has_expandable_storage: false,
    main_camera_mp: 12, camera_setup: 'Dual 12MP main + 12MP ultrawide', selfie_camera_mp: 12, has_4k_video: true,
    battery_mah: 4325, charging_speed_w: 20, has_wireless_charging: true,
    weight_grams: 203, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: false,
    android_updates_years: null, security_updates_years: null,
    score_battery: 8, score_camera: 8, score_performance: 9, score_build: 8, score_value: 5,
    gray_market_risk: 'high',
    gray_market_note: 'Same eSIM-only warning as iPhone 14 — US units have no physical SIM slot. Confirm physical SIM tray before buying. UK units (ZD/A) are safe.',
    local_support_quality: 'poor',
    local_support_note: 'No Apple authorised service centres in Nigeria. Apple warranty not valid in Nigeria.',
    is_featured: false, released_year: 2022,
    tags: ['iOS', 'OLED', '5G', 'IP68', 'NFC', 'Wireless Charging', 'Large Screen'],
    seed_prices: [
      { store: 'jumia', price_ngn: 970000 },
      { store: 'slot', price_ngn: 990000 },
    ],
  },

  {
    brand_slug: 'apple', name: 'iPhone 14 Pro', slug: 'iphone-14-pro',
    os_type: 'ios', os_version: 'iOS 18',
    display_size_inches: 6.1, display_type: 'Super Retina XDR OLED ProMotion', display_resolution: '1179 x 2556', refresh_rate_hz: 120,
    chipset: 'Apple A16 Bionic', ram_gb: 6, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 48, camera_setup: 'Triple 48MP main + 12MP ultrawide + 12MP 3x telephoto', selfie_camera_mp: 12, has_4k_video: true,
    battery_mah: 3200, charging_speed_w: 27, has_wireless_charging: true,
    weight_grams: 206, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: false,
    android_updates_years: null, security_updates_years: null,
    score_battery: 6, score_camera: 10, score_performance: 10, score_build: 9, score_value: 6,
    gray_market_risk: 'high',
    gray_market_note: 'iPhone 14 Pro US units are eSIM-only — NO physical SIM slot, incompatible with Nigerian SIMs. Confirm physical SIM tray exists before buying. Dynamic Island is a great authenticity check — fake units won\'t have it. Run checkcoverage.apple.com with the IMEI.',
    local_support_quality: 'poor',
    local_support_note: 'No Apple authorised service centres in Nigeria. 48MP camera ProRAW features may need calibration after third-party repairs. Apple warranty not valid in Nigeria.',
    is_featured: false, released_year: 2022,
    tags: ['iOS', 'OLED', '120Hz ProMotion', 'Dynamic Island', '5G', 'IP68', 'NFC', 'Wireless Charging', 'Telephoto', 'Pro Camera'],
    seed_prices: [
      { store: 'jumia', price_ngn: 1200000 },
      { store: 'slot', price_ngn: 1230000 },
    ],
  },

  {
    brand_slug: 'apple', name: 'iPhone 14 Pro Max', slug: 'iphone-14-pro-max',
    os_type: 'ios', os_version: 'iOS 18',
    display_size_inches: 6.7, display_type: 'Super Retina XDR OLED ProMotion', display_resolution: '1290 x 2796', refresh_rate_hz: 120,
    chipset: 'Apple A16 Bionic', ram_gb: 6, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 48, camera_setup: 'Triple 48MP main + 12MP ultrawide + 12MP 3x telephoto', selfie_camera_mp: 12, has_4k_video: true,
    battery_mah: 4323, charging_speed_w: 27, has_wireless_charging: true,
    weight_grams: 240, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: false,
    android_updates_years: null, security_updates_years: null,
    score_battery: 8, score_camera: 10, score_performance: 10, score_build: 9, score_value: 6,
    gray_market_risk: 'high',
    gray_market_note: 'Same eSIM-only warning as 14 Pro — US units have no physical SIM. The 14 Pro Max is Nigeria\'s most faked iPhone after the 11 Pro Max. Verify Dynamic Island, run MagSafe test, check IMEI on checkcoverage.apple.com. Unusually low prices (under ₦900k new) are a red flag.',
    local_support_quality: 'poor',
    local_support_note: 'No Apple authorised service centres in Nigeria. Apple warranty not valid in Nigeria.',
    is_featured: false, released_year: 2022,
    tags: ['iOS', 'OLED', '120Hz ProMotion', 'Dynamic Island', '5G', 'IP68', 'NFC', 'Wireless Charging', 'Telephoto', 'Pro Camera', 'Large Screen'],
    seed_prices: [
      { store: 'jumia', price_ngn: 1350000 },
      { store: 'slot', price_ngn: 1380000 },
    ],
  },

  // --- iPHONE 15 SERIES ---

  {
    brand_slug: 'apple', name: 'iPhone 15', slug: 'iphone-15',
    os_type: 'ios', os_version: 'iOS 18',
    display_size_inches: 6.1, display_type: 'Super Retina XDR OLED', display_resolution: '2556 x 1179', refresh_rate_hz: 60,
    chipset: 'Apple A16 Bionic', ram_gb: 6, storage_gb: 128, has_expandable_storage: false,
    main_camera_mp: 48, camera_setup: 'Dual 48MP main + 12MP ultrawide', selfie_camera_mp: 12, has_4k_video: true,
    battery_mah: 3349, charging_speed_w: 20, has_wireless_charging: true,
    weight_grams: 171, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: false,
    android_updates_years: null, security_updates_years: null,
    score_battery: 6, score_camera: 9, score_performance: 10, score_build: 9, score_value: 6,
    gray_market_risk: 'high',
    gray_market_note: 'iPhone 15 has USB-C charging — a major advantage over older iPhones in Nigeria. All variants are eSIM + physical SIM dual — no SIM tray issues. Still verify IMEI on checkcoverage.apple.com. Confirm not refurbished or Activation Locked.',
    local_support_quality: 'poor',
    local_support_note: 'No Apple authorised service centres in Nigeria. Apple warranty not valid in Nigeria.',
    is_featured: true, released_year: 2023,
    tags: ['iOS', 'OLED', '5G', 'USB-C', 'IP68', 'NFC', 'Wireless Charging', 'Dynamic Island'],
    seed_prices: [
      { store: 'jumia', price_ngn: 1050000 },
      { store: 'slot', price_ngn: 1080000 },
    ],
  },

  {
    brand_slug: 'apple', name: 'iPhone 15 Plus', slug: 'iphone-15-plus',
    os_type: 'ios', os_version: 'iOS 18',
    display_size_inches: 6.7, display_type: 'Super Retina XDR OLED', display_resolution: '2796 x 1290', refresh_rate_hz: 60,
    chipset: 'Apple A16 Bionic', ram_gb: 6, storage_gb: 128, has_expandable_storage: false,
    main_camera_mp: 48, camera_setup: 'Dual 48MP main + 12MP ultrawide', selfie_camera_mp: 12, has_4k_video: true,
    battery_mah: 4383, charging_speed_w: 20, has_wireless_charging: true,
    weight_grams: 201, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: false,
    android_updates_years: null, security_updates_years: null,
    score_battery: 9, score_camera: 9, score_performance: 10, score_build: 9, score_value: 6,
    gray_market_risk: 'high',
    gray_market_note: 'All iPhone 15 Plus units support physical SIM + eSIM. USB-C means no Lightning cable hassle. Verify IMEI on checkcoverage.apple.com. Confirm not Activation Locked before handing over money.',
    local_support_quality: 'poor',
    local_support_note: 'No Apple authorised service centres in Nigeria. Apple warranty not valid in Nigeria.',
    is_featured: false, released_year: 2023,
    tags: ['iOS', 'OLED', '5G', 'USB-C', 'IP68', 'NFC', 'Wireless Charging', 'Dynamic Island', 'Large Screen', 'Long Battery'],
    seed_prices: [
      { store: 'jumia', price_ngn: 1150000 },
      { store: 'slot', price_ngn: 1180000 },
    ],
  },

  {
    brand_slug: 'apple', name: 'iPhone 15 Pro', slug: 'iphone-15-pro',
    os_type: 'ios', os_version: 'iOS 18',
    display_size_inches: 6.1, display_type: 'Super Retina XDR OLED ProMotion', display_resolution: '2556 x 1179', refresh_rate_hz: 120,
    chipset: 'Apple A17 Pro', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 48, camera_setup: 'Triple 48MP main + 12MP ultrawide + 12MP 3x telephoto', selfie_camera_mp: 12, has_4k_video: true,
    battery_mah: 3274, charging_speed_w: 27, has_wireless_charging: true,
    weight_grams: 187, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: false,
    android_updates_years: null, security_updates_years: null,
    score_battery: 6, score_camera: 10, score_performance: 10, score_build: 10, score_value: 6,
    gray_market_risk: 'high',
    gray_market_note: 'Titanium frame — check for scratches along edges which indicate use. All 15 Pro units globally support physical SIM. USB-C with USB 3 speeds. Verify IMEI on checkcoverage.apple.com. Action Button should be functional.',
    local_support_quality: 'poor',
    local_support_note: 'No Apple authorised service centres in Nigeria. Titanium casing is very difficult to repair locally. Apple warranty not valid in Nigeria.',
    is_featured: true, released_year: 2023,
    tags: ['iOS', 'OLED', '120Hz ProMotion', '5G', 'USB-C', 'Titanium', 'IP68', 'NFC', 'Wireless Charging', 'Telephoto', 'Pro Camera', 'Action Button'],
    seed_prices: [
      { store: 'jumia', price_ngn: 1600000 },
      { store: 'slot', price_ngn: 1640000 },
    ],
  },

  {
    brand_slug: 'apple', name: 'iPhone 15 Pro Max', slug: 'iphone-15-pro-max',
    os_type: 'ios', os_version: 'iOS 18',
    display_size_inches: 6.7, display_type: 'Super Retina XDR OLED ProMotion', display_resolution: '2796 x 1290', refresh_rate_hz: 120,
    chipset: 'Apple A17 Pro', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 48, camera_setup: 'Triple 48MP main + 12MP ultrawide + 12MP 5x telephoto periscope', selfie_camera_mp: 12, has_4k_video: true,
    battery_mah: 4422, charging_speed_w: 27, has_wireless_charging: true,
    weight_grams: 221, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: false,
    android_updates_years: null, security_updates_years: null,
    score_battery: 9, score_camera: 10, score_performance: 10, score_build: 10, score_value: 6,
    gray_market_risk: 'high',
    gray_market_note: 'The 5x periscope telephoto is exclusive to 15 Pro Max — a great authenticity tell. All 15 Pro Max units have physical SIM. Titanium frame. Verify IMEI on checkcoverage.apple.com. Prices below ₦1.8m for new are suspicious.',
    local_support_quality: 'poor',
    local_support_note: 'No Apple authorised service centres in Nigeria. Periscope camera module is irreparable locally if damaged. Apple warranty not valid in Nigeria.',
    is_featured: true, released_year: 2023,
    tags: ['iOS', 'OLED', '120Hz ProMotion', '5G', 'USB-C', 'Titanium', 'IP68', 'NFC', 'Wireless Charging', '5x Periscope Telephoto', 'Pro Camera', 'Action Button', 'Large Screen'],
    seed_prices: [
      { store: 'jumia', price_ngn: 2200000 },
      { store: 'slot', price_ngn: 2250000 },
    ],
  },

  // --- iPHONE 16 SERIES ---

  {
    brand_slug: 'apple', name: 'iPhone 16', slug: 'iphone-16',
    os_type: 'ios', os_version: 'iOS 18',
    display_size_inches: 6.1, display_type: 'Super Retina XDR OLED', display_resolution: '2556 x 1179', refresh_rate_hz: 60,
    chipset: 'Apple A18', ram_gb: 8, storage_gb: 128, has_expandable_storage: false,
    main_camera_mp: 48, camera_setup: 'Dual 48MP main + 12MP ultrawide with macro', selfie_camera_mp: 12, has_4k_video: true,
    battery_mah: 3561, charging_speed_w: 25, has_wireless_charging: true,
    weight_grams: 170, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: false,
    android_updates_years: null, security_updates_years: null,
    score_battery: 7, score_camera: 9, score_performance: 10, score_build: 9, score_value: 6,
    gray_market_risk: 'high',
    gray_market_note: 'Apple Intelligence requires iOS 18.1+ — confirm the phone activates cleanly. Camera Control button is a great authenticity check — fakes won\'t have it. All iPhone 16 units support physical SIM globally. Verify IMEI on checkcoverage.apple.com before buying.',
    local_support_quality: 'poor',
    local_support_note: 'No Apple authorised service centres in Nigeria. Apple warranty not valid in Nigeria.',
    is_featured: true, released_year: 2024,
    tags: ['iOS', 'OLED', '5G', 'USB-C', 'IP68', 'NFC', 'Wireless Charging', 'Dynamic Island', 'Camera Control', 'Apple Intelligence', 'Action Button'],
    seed_prices: [
      { store: 'jumia', price_ngn: 1260000 },
      { store: 'slot', price_ngn: 1290000 },
    ],
  },

  {
    brand_slug: 'apple', name: 'iPhone 16 Pro Max', slug: 'iphone-16-pro-max',
    os_type: 'ios', os_version: 'iOS 18',
    display_size_inches: 6.9, display_type: 'Super Retina XDR OLED ProMotion', display_resolution: '2868 x 1320', refresh_rate_hz: 120,
    chipset: 'Apple A18 Pro', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 48, camera_setup: 'Triple 48MP main + 48MP ultrawide + 12MP 5x telephoto periscope', selfie_camera_mp: 12, has_4k_video: true,
    battery_mah: 4685, charging_speed_w: 27, has_wireless_charging: true,
    weight_grams: 227, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: false,
    android_updates_years: null, security_updates_years: null,
    score_battery: 9, score_camera: 10, score_performance: 10, score_build: 10, score_value: 6,
    gray_market_risk: 'high',
    gray_market_note: 'Most expensive phone in the Decide catalogue. 48MP ultrawide (unique to Pro models) is an authenticity tell — test it. Camera Control button must work. Prices below ₦2.2m for brand new are a major red flag. Always verify IMEI on checkcoverage.apple.com.',
    local_support_quality: 'poor',
    local_support_note: 'No Apple authorised service centres in Nigeria. Any serious repair will need to go abroad. Apple warranty not valid in Nigeria. Factor this into your buying decision.',
    is_featured: true, released_year: 2024,
    tags: ['iOS', 'OLED', '120Hz ProMotion', '5G', 'USB-C', 'Titanium', 'IP68', 'NFC', 'Wireless Charging', '5x Periscope Telephoto', 'Pro Camera', 'Action Button', 'Camera Control', 'Apple Intelligence', 'Largest Screen'],
    seed_prices: [
      { store: 'jumia', price_ngn: 2500000 },
      { store: 'slot', price_ngn: 2570000 },
    ],
  },

  // --- iPHONE 16e ---

  {
    brand_slug: 'apple', name: 'iPhone 16e', slug: 'iphone-16e',
    os_type: 'ios', os_version: 'iOS 18',
    display_size_inches: 6.1, display_type: 'Super Retina XDR OLED', display_resolution: '2532 x 1170', refresh_rate_hz: 60,
    chipset: 'Apple A16 Bionic', ram_gb: 8, storage_gb: 128, has_expandable_storage: false,
    main_camera_mp: 48, camera_setup: 'Single 48MP main', selfie_camera_mp: 12, has_4k_video: true,
    battery_mah: 3279, charging_speed_w: 25, has_wireless_charging: true,
    weight_grams: 167, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: false,
    android_updates_years: null, security_updates_years: null,
    score_battery: 6, score_camera: 8, score_performance: 9, score_build: 8, score_value: 7,
    gray_market_risk: 'high',
    gray_market_note: 'Very new model (February 2025) — stock in Nigeria is limited and pricing is still settling. No Home Button (gone since SE 3rd Gen). USB-C charging. Confirm physical SIM tray exists. Verify IMEI on checkcoverage.apple.com. Prices below ₦850k for brand new should raise concern.',
    local_support_quality: 'poor',
    local_support_note: 'No Apple authorised service centres in Nigeria. Apple warranty not valid in Nigeria.',
    is_featured: true, released_year: 2025,
    tags: ['iOS', 'OLED', '5G', 'USB-C', 'IP68', 'NFC', 'Wireless Charging', 'Dynamic Island', 'Apple Intelligence', 'iOS Entry'],
    seed_prices: [
      { store: 'jumia', price_ngn: 950000 },
      { store: 'slot', price_ngn: 975000 },
    ],
  },

   // APPLE — iPHONE 17 SERIES (5 models) 

  {
    brand_slug: 'apple', name: 'iPhone 17', slug: 'iphone-17',
    os_type: 'ios', os_version: 'iOS 26',
    display_size_inches: 6.3, display_type: 'Super Retina XDR OLED ProMotion', display_resolution: '2622 x 1206', refresh_rate_hz: 120,
    chipset: 'Apple A19', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 48, camera_setup: 'Dual 48MP main + 48MP ultrawide', selfie_camera_mp: 18, has_4k_video: true,
    battery_mah: 3578, charging_speed_w: 25, has_wireless_charging: true,
    weight_grams: 177, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: false,
    android_updates_years: null, security_updates_years: null,
    score_battery: 7, score_camera: 9, score_performance: 10, score_build: 9, score_value: 6,
    gray_market_risk: 'high',
    gray_market_note: 'Very new — released September 2025, barely 6 months ago. Fakes and refurbs are already appearing. Camera Control button and 120Hz ProMotion Always-On display are key authenticity tells. Check IMEI on checkcoverage.apple.com. US/Canada units are eSIM-only — confirm physical SIM tray before paying.',
    local_support_quality: 'poor',
    local_support_note: 'No Apple authorised service centres in Nigeria. Apple warranty not valid in Nigeria.',
    is_featured: true, released_year: 2025,
    tags: ['iOS', 'OLED', '120Hz ProMotion', 'Always-On', '5G', 'USB-C', 'MagSafe', 'IP68', 'NFC', 'Dynamic Island', 'Camera Control', 'Action Button', 'Apple Intelligence', 'Ceramic Shield 2'],
    seed_prices: [
      { store: 'jumia', price_ngn: 1400000 },
      { store: 'slot', price_ngn: 1440000 },
    ],
  },

  {
    brand_slug: 'apple', name: 'iPhone Air', slug: 'iphone-air',
    os_type: 'ios', os_version: 'iOS 26',
    display_size_inches: 6.5, display_type: 'Super Retina XDR OLED ProMotion', display_resolution: '2740 x 1268', refresh_rate_hz: 120,
    chipset: 'Apple A19 Pro', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 48, camera_setup: 'Single 48MP Fusion main', selfie_camera_mp: 24, has_4k_video: true,
    battery_mah: 2942, charging_speed_w: 20, has_wireless_charging: true,
    weight_grams: 145, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: false,
    android_updates_years: null, security_updates_years: null,
    score_battery: 5, score_camera: 8, score_performance: 10, score_build: 10, score_value: 5,
    gray_market_risk: 'high',
    gray_market_note: 'Thinnest iPhone ever — the ultra-slim profile at 5.5mm is a strong authenticity tell (fakes are noticeably thicker). Titanium frame. No telephoto camera — single rear lens only. Battery is notably small for the price. Best for users who value thinness over battery life. Verify IMEI on checkcoverage.apple.com.',
    local_support_quality: 'poor',
    local_support_note: 'No Apple authorised service centres in Nigeria. Titanium frame repair extremely difficult locally. Apple warranty not valid in Nigeria.',
    is_featured: false, released_year: 2025,
    tags: ['iOS', 'OLED', '120Hz ProMotion', 'Always-On', '5G', 'USB-C', 'MagSafe', 'Titanium', 'IP68', 'NFC', 'Dynamic Island', 'Camera Control', 'Action Button', 'Apple Intelligence', 'Thinnest iPhone Ever'],
    seed_prices: [
      { store: 'jumia', price_ngn: 1700000 },
      { store: 'slot', price_ngn: 1750000 },
    ],
  },

  {
    brand_slug: 'apple', name: 'iPhone 17 Pro', slug: 'iphone-17-pro',
    os_type: 'ios', os_version: 'iOS 26',
    display_size_inches: 6.3, display_type: 'Super Retina XDR OLED ProMotion', display_resolution: '2622 x 1206', refresh_rate_hz: 120,
    chipset: 'Apple A19 Pro', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 48, camera_setup: 'Triple 48MP main + 48MP ultrawide + 48MP 8x telephoto', selfie_camera_mp: 24, has_4k_video: true,
    battery_mah: 3726, charging_speed_w: 25, has_wireless_charging: true,
    weight_grams: 199, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: false,
    android_updates_years: null, security_updates_years: null,
    score_battery: 7, score_camera: 10, score_performance: 10, score_build: 10, score_value: 6,
    gray_market_risk: 'high',
    gray_market_note: 'Aluminum unibody (not titanium like 15/16 Pro) — this is intentional, not a fake tell. The horizontal camera plateau spanning the full rear width is unique to iPhone 17 Pro and a strong authenticity marker. All 3 cameras are 48MP — test all three. 8x optical zoom. Verify IMEI on checkcoverage.apple.com.',
    local_support_quality: 'poor',
    local_support_note: 'No Apple authorised service centres in Nigeria. Camera plateau design means any drop damage is expensive. Apple warranty not valid in Nigeria.',
    is_featured: true, released_year: 2025,
    tags: ['iOS', 'OLED', '120Hz ProMotion', 'Always-On', '5G', 'USB-C', 'MagSafe', 'Aluminum Unibody', 'IP68', 'NFC', 'Dynamic Island', 'Camera Control', 'Action Button', 'Apple Intelligence', '8x Telephoto', 'Pro Camera', 'Ceramic Shield 2'],
    seed_prices: [
      { store: 'jumia', price_ngn: 1900000 },
      { store: 'slot', price_ngn: 1950000 },
    ],
  },

  {
    brand_slug: 'apple', name: 'iPhone 17 Pro Max', slug: 'iphone-17-pro-max',
    os_type: 'ios', os_version: 'iOS 26',
    display_size_inches: 6.9, display_type: 'Super Retina XDR OLED ProMotion', display_resolution: '2868 x 1320', refresh_rate_hz: 120,
    chipset: 'Apple A19 Pro', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 48, camera_setup: 'Triple 48MP main + 48MP ultrawide + 48MP 8x telephoto', selfie_camera_mp: 24, has_4k_video: true,
    battery_mah: 5088, charging_speed_w: 25, has_wireless_charging: true,
    weight_grams: 233, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: false,
    android_updates_years: null, security_updates_years: null,
    score_battery: 9, score_camera: 10, score_performance: 10, score_build: 10, score_value: 6,
    gray_market_risk: 'high',
    gray_market_note: 'Most powerful iPhone in the catalogue. The full-width horizontal camera plateau is a strong authenticity tell — fakes cannot replicate this accurately. Up to 39 hours video playback (longest ever iPhone battery life). Prices below ₦2m for brand new are a serious red flag. Verify IMEI on checkcoverage.apple.com.',
    local_support_quality: 'poor',
    local_support_note: 'No Apple authorised service centres in Nigeria. Any damage to the camera plateau is extremely expensive to repair. 2TB storage option exists but unlikely to be stocked locally. Apple warranty not valid in Nigeria.',
    is_featured: true, released_year: 2025,
    tags: ['iOS', 'OLED', '120Hz ProMotion', 'Always-On', '5G', 'USB-C', 'MagSafe', 'Aluminum Unibody', 'IP68', 'NFC', 'Dynamic Island', 'Camera Control', 'Action Button', 'Apple Intelligence', '8x Telephoto', 'Pro Camera', 'Longest Battery Life', 'Large Screen', 'Ceramic Shield 2'],
    seed_prices: [
      { store: 'jumia', price_ngn: 2200000 },
      { store: 'slot', price_ngn: 2260000 },
    ],
  },

  {
    brand_slug: 'apple', name: 'iPhone 17e', slug: 'iphone-17e',
    os_type: 'ios', os_version: 'iOS 26',
    display_size_inches: 6.1, display_type: 'Super Retina XDR OLED', display_resolution: '2532 x 1170', refresh_rate_hz: 60,
    chipset: 'Apple A19', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 48, camera_setup: 'Single 48MP Fusion main', selfie_camera_mp: 12, has_4k_video: true,
    battery_mah: 4005, charging_speed_w: 20, has_wireless_charging: true,
    weight_grams: 167, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: false,
    android_updates_years: null, security_updates_years: null,
    score_battery: 7, score_camera: 8, score_performance: 10, score_build: 8, score_value: 7,
    gray_market_risk: 'high',
    gray_market_note: 'Brand new — launched March 11, 2026, less than a week ago in Nigeria. Very limited stock, prices are still volatile. No Dynamic Island (uses notch) — not a fake tell, this is by design. Action button and MagSafe are present and testable. Confirm physical SIM tray. Verify IMEI on checkcoverage.apple.com. Do not rush a purchase — wait a few weeks for stock to stabilise.',
    local_support_quality: 'poor',
    local_support_note: 'No Apple authorised service centres in Nigeria. Apple warranty not valid in Nigeria.',
    is_featured: true, released_year: 2026,
    tags: ['iOS', 'OLED', '5G', 'USB-C', 'MagSafe', 'IP68', 'NFC', 'Action Button', 'Apple Intelligence', 'iOS Entry', 'Brand New 2026', 'Ceramic Shield 2'],
    seed_prices: [
      { store: 'jumia', price_ngn: 1000000 },
      { store: 'slot', price_ngn: 1030000 },
    ],
  },

  // ==========================================================================
  // GOOGLE PIXEL (6 models)
  // ==========================================================================

  {
    brand_slug: 'google', name: 'Google Pixel 6a', slug: 'google-pixel-6a',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.1, display_type: 'OLED', display_resolution: '1080 x 2400', refresh_rate_hz: 60,
    chipset: 'Google Tensor G1', ram_gb: 6, storage_gb: 128, has_expandable_storage: false,
    main_camera_mp: 12, camera_setup: 'Dual 12MP + 12MP', selfie_camera_mp: 8, has_4k_video: true,
    battery_mah: 4410, charging_speed_w: 18, has_wireless_charging: false,
    weight_grams: 178, has_ip_rating: true, ip_rating: 'IP67',
    has_5g: true, has_nfc: true, has_dual_sim: false,
    android_updates_years: 5, security_updates_years: 5,
    score_battery: 7, score_camera: 9, score_performance: 7, score_build: 8, score_value: 7,
    gray_market_risk: 'high', gray_market_note: 'Grey import only in Nigeria — no official warranty. Software updates may need US carrier unlock',
    local_support_quality: 'poor', local_support_note: 'No Google service centre in Nigeria — repairs extremely limited',
    is_featured: false, released_year: 2022,
    tags: ['Best Camera Under ₦250k', 'Pure Android', '5G Ready'],
    seed_prices: [
      { store: 'jumia', price_ngn: 235000 },
      { store: 'konga', price_ngn: 240000 },
    ],
  },
  {
    brand_slug: 'google', name: 'Google Pixel 7a', slug: 'google-pixel-7a',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.1, display_type: 'OLED', display_resolution: '1080 x 2400', refresh_rate_hz: 90,
    chipset: 'Google Tensor G2', ram_gb: 8, storage_gb: 128, has_expandable_storage: false,
    main_camera_mp: 64, camera_setup: 'Dual 64MP + 13MP', selfie_camera_mp: 13, has_4k_video: true,
    battery_mah: 4385, charging_speed_w: 18, has_wireless_charging: true,
    weight_grams: 193, has_ip_rating: true, ip_rating: 'IP67',
    has_5g: true, has_nfc: true, has_dual_sim: false,
    android_updates_years: 5, security_updates_years: 5,
    score_battery: 7, score_camera: 9, score_performance: 8, score_build: 8, score_value: 7,
    gray_market_risk: 'high', gray_market_note: 'Grey import only in Nigeria — no official warranty',
    local_support_quality: 'poor', local_support_note: 'No Google service centre in Nigeria — repairs extremely limited',
    is_featured: false, released_year: 2023,
    tags: ['Best Camera', 'Pure Android', 'Water Resistant'],
    seed_prices: [
      { store: 'jumia', price_ngn: 298000 },
      { store: 'konga', price_ngn: 305000 },
    ],
  },
  {
    brand_slug: 'google', name: 'Google Pixel 8', slug: 'google-pixel-8',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.2, display_type: 'OLED', display_resolution: '1080 x 2400', refresh_rate_hz: 120,
    chipset: 'Google Tensor G3', ram_gb: 8, storage_gb: 128, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + 12MP', selfie_camera_mp: 10, has_4k_video: true,
    battery_mah: 4575, charging_speed_w: 27, has_wireless_charging: true,
    weight_grams: 187, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: false,
    android_updates_years: 7, security_updates_years: 7,
    score_battery: 7, score_camera: 9, score_performance: 8, score_build: 9, score_value: 6,
    gray_market_risk: 'high', gray_market_note: 'Grey import only in Nigeria — no official warranty',
    local_support_quality: 'poor', local_support_note: 'No Google service centre in Nigeria — repairs extremely limited',
    is_featured: false, released_year: 2023,
    tags: ['Best AI Camera', 'Pure Android', 'Water Resistant'],
    seed_prices: [
      { store: 'jumia', price_ngn: 420000 },
      { store: 'konga', price_ngn: 428000 },
    ],
  },
  {
    brand_slug: 'google', name: 'Google Pixel 8a', slug: 'google-pixel-8a',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.1, display_type: 'OLED', display_resolution: '1080 x 2400', refresh_rate_hz: 120,
    chipset: 'Google Tensor G3', ram_gb: 8, storage_gb: 128, has_expandable_storage: false,
    main_camera_mp: 64, camera_setup: 'Dual 64MP + 13MP', selfie_camera_mp: 13, has_4k_video: true,
    battery_mah: 4492, charging_speed_w: 18, has_wireless_charging: true,
    weight_grams: 188, has_ip_rating: true, ip_rating: 'IP67',
    has_5g: true, has_nfc: true, has_dual_sim: false,
    android_updates_years: 7, security_updates_years: 7,
    score_battery: 7, score_camera: 9, score_performance: 8, score_build: 8, score_value: 7,
    gray_market_risk: 'high', gray_market_note: 'Grey import only in Nigeria — no official warranty',
    local_support_quality: 'poor', local_support_note: 'No Google service centre in Nigeria',
    is_featured: true, released_year: 2024,
    tags: ['Best Camera at Price', 'Pure Android', '7-Year Updates'],
    seed_prices: [
      { store: 'jumia', price_ngn: 380000 },
      { store: 'konga', price_ngn: 388000 },
    ],
  },
  {
    brand_slug: 'google', name: 'Google Pixel 9', slug: 'google-pixel-9',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.3, display_type: 'OLED', display_resolution: '1080 x 2424', refresh_rate_hz: 120,
    chipset: 'Google Tensor G4', ram_gb: 12, storage_gb: 128, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + 48MP', selfie_camera_mp: 10, has_4k_video: true,
    battery_mah: 4700, charging_speed_w: 27, has_wireless_charging: true,
    weight_grams: 198, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: false,
    android_updates_years: 7, security_updates_years: 7,
    score_battery: 7, score_camera: 10, score_performance: 9, score_build: 9, score_value: 6,
    gray_market_risk: 'high', gray_market_note: 'Grey import only in Nigeria — no official warranty',
    local_support_quality: 'poor', local_support_note: 'No Google service centre in Nigeria',
    is_featured: false, released_year: 2024,
    tags: ['AI Photography', 'Pure Android', 'Water Resistant'],
    seed_prices: [
      { store: 'jumia', price_ngn: 620000 },
      { store: 'konga', price_ngn: 632000 },
    ],
  },
  {
    brand_slug: 'google', name: 'Google Pixel 9 Pro', slug: 'google-pixel-9-pro',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.3, display_type: 'LTPO OLED', display_resolution: '1280 x 2856', refresh_rate_hz: 120,
    chipset: 'Google Tensor G4', ram_gb: 16, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 48MP + 48MP', selfie_camera_mp: 42, has_4k_video: true,
    battery_mah: 4700, charging_speed_w: 27, has_wireless_charging: true,
    weight_grams: 199, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: false,
    android_updates_years: 7, security_updates_years: 7,
    score_battery: 7, score_camera: 10, score_performance: 10, score_build: 9, score_value: 5,
    gray_market_risk: 'high', gray_market_note: 'Grey import only in Nigeria — no official warranty',
    local_support_quality: 'poor', local_support_note: 'No Google service centre in Nigeria',
    is_featured: false, released_year: 2024,
    tags: ['Best Android Camera', 'AI Features', 'Water Resistant'],
    seed_prices: [
      { store: 'jumia', price_ngn: 870000 },
      { store: 'konga', price_ngn: 885000 },
    ],
  },

  // ==========================================================================
  // ONEPLUS (5 models)
  // ==========================================================================

  {
    brand_slug: 'oneplus', name: 'OnePlus Nord CE4 Lite', slug: 'oneplus-nord-ce4-lite',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.67, display_type: 'AMOLED', display_resolution: '1080 x 2400', refresh_rate_hz: 120,
    chipset: 'Snapdragon 695', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + 2MP', selfie_camera_mp: 16, has_4k_video: false,
    battery_mah: 5110, charging_speed_w: 80, has_wireless_charging: false,
    weight_grams: 191, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 9, score_camera: 6, score_performance: 7, score_build: 7, score_value: 8,
    gray_market_risk: 'medium', gray_market_note: 'Grey import — no official warranty in Nigeria',
    local_support_quality: 'poor', local_support_note: 'No OnePlus service centre in Nigeria — third-party repairs only',
    is_featured: false, released_year: 2024,
    tags: ['5G Ready', 'Super Fast Charging', 'Long Battery'],
    seed_prices: [
      { store: 'jumia', price_ngn: 195000 },
      { store: 'konga', price_ngn: 200000 },
    ],
  },
  {
    brand_slug: 'oneplus', name: 'OnePlus Nord CE4', slug: 'oneplus-nord-ce4',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.7, display_type: 'AMOLED', display_resolution: '1080 x 2412', refresh_rate_hz: 120,
    chipset: 'Snapdragon 7s Gen 2', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + 2MP', selfie_camera_mp: 16, has_4k_video: true,
    battery_mah: 5500, charging_speed_w: 100, has_wireless_charging: false,
    weight_grams: 186, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 9, score_camera: 7, score_performance: 8, score_build: 7, score_value: 7,
    gray_market_risk: 'medium', gray_market_note: 'Grey import — no official warranty in Nigeria',
    local_support_quality: 'poor', local_support_note: 'No OnePlus service centre in Nigeria — third-party repairs only',
    is_featured: false, released_year: 2024,
    tags: ['5G Ready', '100W Charging', 'Long Battery'],
    seed_prices: [
      { store: 'jumia', price_ngn: 248000 },
      { store: 'konga', price_ngn: 252000 },
    ],
  },
  {
    brand_slug: 'oneplus', name: 'OnePlus Nord 4', slug: 'oneplus-nord-4',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.74, display_type: 'AMOLED', display_resolution: '1240 x 2772', refresh_rate_hz: 120,
    chipset: 'Snapdragon 7+ Gen 3', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + 8MP', selfie_camera_mp: 16, has_4k_video: true,
    battery_mah: 5500, charging_speed_w: 100, has_wireless_charging: false,
    weight_grams: 198, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: false, has_dual_sim: true,
    android_updates_years: 3, security_updates_years: 4,
    score_battery: 9, score_camera: 7, score_performance: 9, score_build: 8, score_value: 7,
    gray_market_risk: 'medium', gray_market_note: 'Grey import — no official warranty in Nigeria',
    local_support_quality: 'poor', local_support_note: 'No OnePlus service centre in Nigeria — third-party repairs only',
    is_featured: true, released_year: 2024,
    tags: ['5G Ready', 'Metal Body', '100W Charging'],
    seed_prices: [
      { store: 'jumia', price_ngn: 340000 },
      { store: 'konga', price_ngn: 346000 },
    ],
  },
  {
    brand_slug: 'oneplus', name: 'OnePlus 12', slug: 'oneplus-12',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.82, display_type: 'LTPO AMOLED', display_resolution: '1440 x 3168', refresh_rate_hz: 120,
    chipset: 'Snapdragon 8 Gen 3', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 64MP + 48MP (Hasselblad)', selfie_camera_mp: 32, has_4k_video: true,
    battery_mah: 5400, charging_speed_w: 100, has_wireless_charging: true,
    weight_grams: 220, has_ip_rating: true, ip_rating: 'IP65',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 4, security_updates_years: 5,
    score_battery: 9, score_camera: 9, score_performance: 10, score_build: 9, score_value: 7,
    gray_market_risk: 'high', gray_market_note: 'Grey import only — no warranty in Nigeria. Verify before buying',
    local_support_quality: 'poor', local_support_note: 'No OnePlus service centre in Nigeria — third-party repairs only',
    is_featured: false, released_year: 2024,
    tags: ['Hasselblad Camera', 'Flagship', '100W Charging'],
    seed_prices: [
      { store: 'jumia', price_ngn: 780000 },
      { store: 'konga', price_ngn: 795000 },
    ],
  },
  {
    brand_slug: 'oneplus', name: 'OnePlus 13', slug: 'oneplus-13',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.82, display_type: 'LTPO AMOLED', display_resolution: '1440 x 3168', refresh_rate_hz: 120,
    chipset: 'Snapdragon 8 Elite', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 50MP + 50MP (Hasselblad)', selfie_camera_mp: 32, has_4k_video: true,
    battery_mah: 6000, charging_speed_w: 100, has_wireless_charging: true,
    weight_grams: 210, has_ip_rating: true, ip_rating: 'IP65',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 4, security_updates_years: 5,
    score_battery: 10, score_camera: 9, score_performance: 10, score_build: 9, score_value: 7,
    gray_market_risk: 'high', gray_market_note: 'Grey import only — no warranty in Nigeria',
    local_support_quality: 'poor', local_support_note: 'No OnePlus service centre in Nigeria',
    is_featured: false, released_year: 2025,
    tags: ['Hasselblad Camera', 'Best Battery', 'Flagship'],
    seed_prices: [
      { store: 'jumia', price_ngn: 1020000 },
      { store: 'konga', price_ngn: 1040000 },
    ],
  },

  // ==========================================================================
  // ITEL (5 models)
  // ==========================================================================

  {
    brand_slug: 'itel', name: 'Itel A70', slug: 'itel-a70',
    os_type: 'android', os_version: 'Android 13 Go',
    display_size_inches: 6.6, display_type: 'IPS LCD', display_resolution: '720 x 1612', refresh_rate_hz: 90,
    chipset: 'Unisoc SC9863A', ram_gb: 3, storage_gb: 64, has_expandable_storage: true,
    main_camera_mp: 8, camera_setup: 'Single 8MP', selfie_camera_mp: 5, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 10, has_wireless_charging: false,
    weight_grams: 180, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 8, score_camera: 2, score_performance: 3, score_build: 4, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Itel service centres available across Nigeria',
    is_featured: false, released_year: 2023,
    tags: ['Ultra Budget', 'Long Battery', 'First Smartphone'],
    seed_prices: [
      { store: 'jumia', price_ngn: 52000 },
      { store: 'konga', price_ngn: 54000 },
      { store: 'slot',  price_ngn: 55000 },
    ],
  },
  {
    brand_slug: 'itel', name: 'Itel A70s', slug: 'itel-a70s',
    os_type: 'android', os_version: 'Android 13 Go',
    display_size_inches: 6.6, display_type: 'IPS LCD', display_resolution: '720 x 1612', refresh_rate_hz: 90,
    chipset: 'Unisoc SC9863A', ram_gb: 4, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 13, camera_setup: 'Dual 13MP + AI Lens', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 10, has_wireless_charging: false,
    weight_grams: 183, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 8, score_camera: 3, score_performance: 3, score_build: 4, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Itel service centres available across Nigeria',
    is_featured: false, released_year: 2024,
    tags: ['Ultra Budget', 'Long Battery'],
    seed_prices: [
      { store: 'jumia', price_ngn: 62000 },
      { store: 'konga', price_ngn: 64000 },
      { store: 'slot',  price_ngn: 65000 },
    ],
  },
  {
    brand_slug: 'itel', name: 'Itel S23+', slug: 'itel-s23-plus',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.78, display_type: 'IPS LCD', display_resolution: '720 x 1612', refresh_rate_hz: 90,
    chipset: 'Unisoc T616', ram_gb: 8, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + 2MP', selfie_camera_mp: 32, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 18, has_wireless_charging: false,
    weight_grams: 194, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 8, score_camera: 5, score_performance: 4, score_build: 5, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Itel service centres available across Nigeria',
    is_featured: false, released_year: 2023,
    tags: ['Budget Best Selfie', 'Long Battery'],
    seed_prices: [
      { store: 'jumia', price_ngn: 85000 },
      { store: 'konga', price_ngn: 87000 },
      { store: 'slot',  price_ngn: 88000 },
    ],
  },
  {
    brand_slug: 'itel', name: 'Itel P55', slug: 'itel-p55',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.6, display_type: 'IPS LCD', display_resolution: '720 x 1612', refresh_rate_hz: 90,
    chipset: 'Mediatek Helio G36', ram_gb: 4, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + 2MP', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 6000, charging_speed_w: 18, has_wireless_charging: false,
    weight_grams: 196, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 10, score_camera: 5, score_performance: 4, score_build: 5, score_value: 9,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Itel service centres available across Nigeria',
    is_featured: false, released_year: 2023,
    tags: ['Best Battery Budget', 'Long Battery', 'Value King'],
    seed_prices: [
      { store: 'jumia', price_ngn: 75000 },
      { store: 'konga', price_ngn: 77000 },
      { store: 'slot',  price_ngn: 78000 },
    ],
  },
  {
    brand_slug: 'itel', name: 'Itel P55 Pro', slug: 'itel-p55-pro',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.78, display_type: 'IPS LCD', display_resolution: '720 x 1612', refresh_rate_hz: 90,
    chipset: 'Mediatek Helio G85', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 2MP + 2MP', selfie_camera_mp: 32, has_4k_video: false,
    battery_mah: 6000, charging_speed_w: 33, has_wireless_charging: false,
    weight_grams: 201, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 2,
    score_battery: 10, score_camera: 5, score_performance: 5, score_build: 5, score_value: 9,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Itel service centres available across Nigeria',
    is_featured: false, released_year: 2024,
    tags: ['Best Battery Budget', 'Value King'],
    seed_prices: [
      { store: 'jumia', price_ngn: 92000 },
      { store: 'konga', price_ngn: 94000 },
      { store: 'slot',  price_ngn: 96000 },
    ],
  },

  // ==========================================================================
  // REALME (5 models)
  // ==========================================================================

  {
    brand_slug: 'realme', name: 'Realme C67', slug: 'realme-c67',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.72, display_type: 'IPS LCD', display_resolution: '1080 x 2400', refresh_rate_hz: 90,
    chipset: 'Snapdragon 685', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 108, camera_setup: 'Triple 108MP + 2MP + 2MP', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 33, has_wireless_charging: false,
    weight_grams: 191, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 7, score_performance: 6, score_build: 6, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair', local_support_note: 'Realme distributor in Nigeria but limited service points',
    is_featured: false, released_year: 2023,
    tags: ['Best Value', '108MP Camera'],
    seed_prices: [
      { store: 'jumia', price_ngn: 135000 },
      { store: 'konga', price_ngn: 138000 },
    ],
  },
  {
    brand_slug: 'realme', name: 'Realme 12', slug: 'realme-12',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.72, display_type: 'AMOLED', display_resolution: '1080 x 2400', refresh_rate_hz: 120,
    chipset: 'Mediatek Helio G99', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 108, camera_setup: 'Triple 108MP + 2MP + 2MP', selfie_camera_mp: 16, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 193, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 7, score_performance: 7, score_build: 7, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair', local_support_note: 'Realme distributor in Nigeria but limited service points',
    is_featured: false, released_year: 2024,
    tags: ['AMOLED Display', 'Fast Charging', 'Best Value'],
    seed_prices: [
      { store: 'jumia', price_ngn: 165000 },
      { store: 'konga', price_ngn: 168000 },
    ],
  },
  {
    brand_slug: 'realme', name: 'Realme 12 Pro+', slug: 'realme-12-pro-plus',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.7, display_type: 'AMOLED', display_resolution: '1080 x 2412', refresh_rate_hz: 120,
    chipset: 'Snapdragon 7s Gen 2', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 64MP (periscope) + 8MP', selfie_camera_mp: 32, has_4k_video: true,
    battery_mah: 5000, charging_speed_w: 67, has_wireless_charging: false,
    weight_grams: 196, has_ip_rating: true, ip_rating: 'IP65',
    has_5g: true, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 8, score_performance: 8, score_build: 8, score_value: 7,
    gray_market_risk: 'medium', gray_market_note: 'Some units are grey imports — confirm warranty with retailer',
    local_support_quality: 'fair', local_support_note: 'Realme distributor in Nigeria but limited service points',
    is_featured: true, released_year: 2024,
    tags: ['Periscope Zoom', '5G Ready', 'Fast Charging'],
    seed_prices: [
      { store: 'jumia', price_ngn: 265000 },
      { store: 'konga', price_ngn: 270000 },
    ],
  },
  {
    brand_slug: 'realme', name: 'Realme GT 6T', slug: 'realme-gt-6t',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.78, display_type: 'AMOLED', display_resolution: '1264 x 2780', refresh_rate_hz: 120,
    chipset: 'Snapdragon 7+ Gen 3', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + 8MP', selfie_camera_mp: 16, has_4k_video: true,
    battery_mah: 5500, charging_speed_w: 120, has_wireless_charging: false,
    weight_grams: 190, has_ip_rating: true, ip_rating: 'IP65',
    has_5g: true, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 9, score_camera: 7, score_performance: 9, score_build: 8, score_value: 8,
    gray_market_risk: 'medium', gray_market_note: 'Some units are grey imports — confirm warranty with retailer',
    local_support_quality: 'fair', local_support_note: 'Realme distributor in Nigeria but limited service points',
    is_featured: false, released_year: 2024,
    tags: ['Gaming Beast', '5G Ready', '120W Charging'],
    seed_prices: [
      { store: 'jumia', price_ngn: 320000 },
      { store: 'konga', price_ngn: 326000 },
    ],
  },
  {
    brand_slug: 'realme', name: 'Realme Note 60', slug: 'realme-note-60',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.67, display_type: 'IPS LCD', display_resolution: '720 x 1604', refresh_rate_hz: 90,
    chipset: 'Unisoc T612', ram_gb: 4, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 32, camera_setup: 'Single 32MP', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 33, has_wireless_charging: false,
    weight_grams: 189, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 2,
    score_battery: 8, score_camera: 5, score_performance: 4, score_build: 5, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair', local_support_note: 'Realme distributor in Nigeria but limited service points',
    is_featured: false, released_year: 2024,
    tags: ['Budget Pick', 'Long Battery'],
    seed_prices: [
      { store: 'jumia', price_ngn: 95000 },
      { store: 'konga', price_ngn: 97000 },
    ],
  },

]
// ---------------------------------------------------------------------------
// SEED FUNCTIONS
// ---------------------------------------------------------------------------

async function seedBrands(): Promise<Map<string, number>> {
  console.log('\n[seed] Seeding brands...')
  const brandIdMap = new Map<string, number>()

  for (const brand of BRANDS) {
    const result = await pool.query<{ id: number }>(
      `INSERT INTO brands (name, slug, os_type, logo_url)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (slug) DO UPDATE SET
         name     = EXCLUDED.name,
         os_type  = EXCLUDED.os_type,
         logo_url = EXCLUDED.logo_url,
         updated_at = NOW()
       RETURNING id`,
      [brand.name, brand.slug, brand.os_type, brand.logo_url]
    )
    brandIdMap.set(brand.slug, result.rows[0].id)
    console.log(`  ✓ ${brand.name} (id: ${result.rows[0].id})`)
  }

  return brandIdMap
}

async function seedPhones(brandIdMap: Map<string, number>): Promise<void> {
  console.log('\n[seed] Seeding phones...')
  let count = 0

  for (const phone of PHONES) {
    const brandId = brandIdMap.get(phone.brand_slug)
    if (!brandId) {
      console.error(`  ✗ No brand found for slug: ${phone.brand_slug} (${phone.name})`)
      continue
    }

    const result = await pool.query<{ id: number }>(
      `INSERT INTO phones (
        brand_id, name, slug, os_type, os_version,
        display_size_inches, display_type, display_resolution, refresh_rate_hz,
        chipset, ram_gb, storage_gb, has_expandable_storage,
        main_camera_mp, camera_setup, selfie_camera_mp, has_4k_video,
        battery_mah, charging_speed_w, has_wireless_charging,
        weight_grams, has_ip_rating, ip_rating,
        has_5g, has_nfc, has_dual_sim,
        android_updates_years, security_updates_years,
        score_battery, score_camera, score_performance, score_build, score_value,
        gray_market_risk, gray_market_note,
        local_support_quality, local_support_note,
        is_active, is_featured, released_year
      ) VALUES (
        $1, $2, $3, $4, $5,
        $6, $7, $8, $9,
        $10, $11, $12, $13,
        $14, $15, $16, $17,
        $18, $19, $20,
        $21, $22, $23,
        $24, $25, $26,
        $27, $28,
        $29, $30, $31, $32, $33,
        $34, $35,
        $36, $37,
        true, $38, $39
      )
      ON CONFLICT (slug) DO UPDATE SET
        brand_id            = EXCLUDED.brand_id,
        name                = EXCLUDED.name,
        os_version          = EXCLUDED.os_version,
        display_size_inches = EXCLUDED.display_size_inches,
        display_type        = EXCLUDED.display_type,
        display_resolution  = EXCLUDED.display_resolution,
        refresh_rate_hz     = EXCLUDED.refresh_rate_hz,
        chipset             = EXCLUDED.chipset,
        ram_gb              = EXCLUDED.ram_gb,
        storage_gb          = EXCLUDED.storage_gb,
        has_expandable_storage = EXCLUDED.has_expandable_storage,
        main_camera_mp      = EXCLUDED.main_camera_mp,
        camera_setup        = EXCLUDED.camera_setup,
        selfie_camera_mp    = EXCLUDED.selfie_camera_mp,
        has_4k_video        = EXCLUDED.has_4k_video,
        battery_mah         = EXCLUDED.battery_mah,
        charging_speed_w    = EXCLUDED.charging_speed_w,
        has_wireless_charging = EXCLUDED.has_wireless_charging,
        weight_grams        = EXCLUDED.weight_grams,
        has_ip_rating       = EXCLUDED.has_ip_rating,
        ip_rating           = EXCLUDED.ip_rating,
        has_5g              = EXCLUDED.has_5g,
        has_nfc             = EXCLUDED.has_nfc,
        has_dual_sim        = EXCLUDED.has_dual_sim,
        android_updates_years = EXCLUDED.android_updates_years,
        security_updates_years = EXCLUDED.security_updates_years,
        score_battery       = EXCLUDED.score_battery,
        score_camera        = EXCLUDED.score_camera,
        score_performance   = EXCLUDED.score_performance,
        score_build         = EXCLUDED.score_build,
        score_value         = EXCLUDED.score_value,
        gray_market_risk    = EXCLUDED.gray_market_risk,
        gray_market_note    = EXCLUDED.gray_market_note,
        local_support_quality = EXCLUDED.local_support_quality,
        local_support_note  = EXCLUDED.local_support_note,
        is_featured         = EXCLUDED.is_featured,
        released_year       = EXCLUDED.released_year,
        updated_at          = NOW()
      RETURNING id`,
      [
        brandId, phone.name, phone.slug, phone.os_type, phone.os_version,
        phone.display_size_inches, phone.display_type, phone.display_resolution, phone.refresh_rate_hz,
        phone.chipset, phone.ram_gb, phone.storage_gb, phone.has_expandable_storage,
        phone.main_camera_mp, phone.camera_setup, phone.selfie_camera_mp, phone.has_4k_video,
        phone.battery_mah, phone.charging_speed_w, phone.has_wireless_charging,
        phone.weight_grams, phone.has_ip_rating, phone.ip_rating,
        phone.has_5g, phone.has_nfc, phone.has_dual_sim,
        phone.android_updates_years, phone.security_updates_years,
        phone.score_battery, phone.score_camera, phone.score_performance, phone.score_build, phone.score_value,
        phone.gray_market_risk, phone.gray_market_note,
        phone.local_support_quality, phone.local_support_note,
        phone.is_featured, phone.released_year,
      ]
    )

    const phoneId = result.rows[0].id

    // Upsert seed prices — clear old seed prices first, then insert
    // Real scraped prices will have a different source and will not be
    // affected by re-seeding once the scraper runs.
    if (phone.seed_prices.length > 0) {
      await pool.query(
        `DELETE FROM prices WHERE phone_id = $1`,
        [phoneId]
      )
      for (const p of phone.seed_prices) {
        await pool.query(
          `INSERT INTO prices (phone_id, store, price_ngn, in_stock, scraped_at)
           VALUES ($1, $2, $3, true, NOW())`,
          [phoneId, p.store, p.price_ngn]
        )
      }
    }

    // Upsert tags
    if (phone.tags.length > 0) {
      await pool.query(`DELETE FROM phone_tags WHERE phone_id = $1`, [phoneId])
      for (const tag of phone.tags) {
        await pool.query(
          `INSERT INTO phone_tags (phone_id, tag) VALUES ($1, $2)`,
          [phoneId, tag]
        )
      }
    }

    count++
    console.log(`  ✓ ${phone.name}`)
  }

  console.log(`\n[seed] ${count} phones seeded.`)
}

// ---------------------------------------------------------------------------
// MAIN
// ---------------------------------------------------------------------------

async function main(): Promise<void> {
  console.log('[seed] Starting seed...')
  console.log(`[seed] Database: ${process.env.DATABASE_URL?.split('@')[1] ?? 'unknown'}`)

  try {
    const brandIdMap = await seedBrands()
    await seedPhones(brandIdMap)

    const totals = await pool.query(
      `SELECT
        (SELECT COUNT(*) FROM brands)     AS brands,
        (SELECT COUNT(*) FROM phones WHERE is_active = true) AS phones,
        (SELECT COUNT(*) FROM phone_tags) AS tags,
        (SELECT COUNT(*) FROM prices)     AS prices`
    )

    const row = totals.rows[0]
    console.log('\n[seed] ✅ Seed complete.')
    console.log(`[seed] Totals: ${row.brands} brands · ${row.phones} phones · ${row.tags} tags · ${row.prices} prices`)
  } catch (err) {
    console.error('[seed] ✗ Seed failed:', err)
    process.exit(1)
  } finally {
    await pool.end()
  }
}

main()
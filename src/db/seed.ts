// decide-api/src/db/seed.ts
// Full seed file for Decide MVP.
// Covers 12 brands (11 Android + Apple) with a growing catalogue.
// This file now mixes legacy seeded rows with authority-audited lineup work.
// Specs, support notes, and score signals are curated here, while live store
// prices overwrite seeded prices in production.
//
// Legacy seed prices came from Jumia, Slot, Konga, and desk research.
// New authority-only additions may intentionally ship with no seeded prices
// until local Jumia/Slot availability is verified.
// Price rule: 0 prices are treated as "no data" by the recommendation engine.
//
// Run with: npx ts-node src/db/seed.ts
// Safer catalog-only refresh: npx ts-node src/db/seed.ts --skip-prices
// Requires DATABASE_URL in .env

import 'dotenv/config'
import pool from '../config/db'
import { normalizeCatalogSeedNameIdentity } from '../services/catalogSeedIdentity'

const SKIP_SEED_PRICES = process.argv.includes('--skip-prices')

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
  weight_grams: number | null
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

const assertSeedInteger = (
  phoneName: string,
  field: string,
  value: number | null
): void => {
  if (value === null) {
    return
  }

  if (!Number.isInteger(value)) {
    throw new Error(
      `[seed] ${phoneName}: ${field} must be an integer for the current schema, received ${value}`
    )
  }
}

const normalizeDatabaseId = (
  value: string | number | bigint | null | undefined
): number | null => {
  if (value === null || value === undefined) {
    return null
  }

  const normalized = Number(value)
  return Number.isFinite(normalized) ? normalized : null
}

type LegacyPhoneReconciliationAlias = {
  legacy_names?: string[]
  legacy_slugs?: string[]
}

const LEGACY_PHONE_RECONCILIATION_ALIASES: Record<
  string,
  LegacyPhoneReconciliationAlias
> = {
  'oneplus-nord-ce4-lite-5g': {
    legacy_names: ['OnePlus Nord CE4 Lite'],
    legacy_slugs: ['oneplus-nord-ce4-lite'],
  },
  'itel-p55-plus': {
    legacy_names: ['Itel P55 Pro'],
    legacy_slugs: ['itel-p55-pro'],
  },
  'itel-s26-ultra': {
    legacy_names: ['Itel Super 26 Ultra'],
    legacy_slugs: ['itel-super-26-ultra'],
  },
}

const getLegacyPhoneReconciliationAlias = (
  phone: Pick<PhoneSeed, 'slug' | 'brand_slug' | 'name'>
): LegacyPhoneReconciliationAlias | null => {
  const directMatch = LEGACY_PHONE_RECONCILIATION_ALIASES[phone.slug]
  if (directMatch) {
    return directMatch
  }

  const phoneIdentity = normalizeCatalogSeedNameIdentity(phone.brand_slug, phone.name)
  for (const [canonicalSlug, alias] of Object.entries(
    LEGACY_PHONE_RECONCILIATION_ALIASES
  )) {
    if (!canonicalSlug.length) {
      continue
    }

    const aliasIdentities = (alias.legacy_names ?? []).map((legacyName) =>
      normalizeCatalogSeedNameIdentity(phone.brand_slug, legacyName)
    )

    if (aliasIdentities.includes(phoneIdentity)) {
      return alias
    }
  }

  return null
}

// ---------------------------------------------------------------------------
// BRANDS
// ---------------------------------------------------------------------------

export const BRANDS: BrandSeed[] = [
  { name: 'Samsung',  slug: 'samsung', os_type: 'android', logo_url: '/images/brands/samsung.svg'  },
  { name: 'Tecno',    slug: 'tecno',   os_type: 'android', logo_url: '/images/brands/tecno.svg'    },
  { name: 'Infinix',  slug: 'infinix', os_type: 'android', logo_url: '/images/brands/infinix.svg'  },
  { name: 'Xiaomi',   slug: 'xiaomi',  os_type: 'android', logo_url: '/images/brands/xiaomi.svg'   },
  { name: 'Google',   slug: 'google',  os_type: 'android', logo_url: '/images/brands/google.svg'   },
  { name: 'OnePlus',  slug: 'oneplus', os_type: 'android', logo_url: '/images/brands/oneplus.svg'  },
  { name: 'Itel',     slug: 'itel',    os_type: 'android', logo_url: '/images/brands/itel.svg'     },
  { name: 'Realme',   slug: 'realme',  os_type: 'android', logo_url: '/images/brands/realme.svg'   },
  { name: 'Oppo',  slug: 'oppo',  os_type: 'android', logo_url: '/images/brands/oppo.svg'         },
  { name: 'Vivo',  slug: 'vivo',  os_type: 'android', logo_url: '/images/brands/vivo.svg'         },
  { name: 'Nokia', slug: 'nokia', os_type: 'android', logo_url: '/images/brands/nokia.svg'         },
  { name: 'Apple',    slug: 'apple',   os_type: 'ios',     logo_url: '/images/brands/apple.svg'    },
]

// ---------------------------------------------------------------------------
// PHONES
// Prices are realistic 2025 Nigerian market rates (Jumia/Konga/Slot).
// ---------------------------------------------------------------------------

export const PHONES: PhoneSeed[] = [

  // ==========================================================================
  // SAMSUNG
  // ==========================================================================

  // ==========================================================================
  // SAMSUNG A-SERIES (20 models) â€” replace existing Samsung block in seed.ts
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
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.7, display_type: 'PLS LCD', display_resolution: '720 x 1600', refresh_rate_hz: 90,
    chipset: 'Mediatek Dimensity 6300', ram_gb: 4, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + 2MP', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 25, has_wireless_charging: false,
    weight_grams: 191, has_ip_rating: true, ip_rating: 'IP54',
    has_5g: true, has_nfc: false, has_dual_sim: true,
    android_updates_years: 4, security_updates_years: 4,
    score_battery: 8, score_camera: 5, score_performance: 5, score_build: 5, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Samsung service centres available in major Nigerian cities',
    is_featured: false, released_year: 2025,
    tags: ['Budget Pick', '5G', '90Hz', 'Long Battery', 'Water Resistant'],
    seed_prices: [
      { store: 'jumia', price_ngn: 179500 },
      { store: 'konga', price_ngn: 182000 },
    ],
  },

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy A07', slug: 'samsung-galaxy-a07',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.7, display_type: 'PLS LCD', display_resolution: '720 x 1600', refresh_rate_hz: 90,
    chipset: 'Samsung 6nm Octa-Core', ram_gb: 4, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + 2MP', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 15, has_wireless_charging: false,
    weight_grams: 184, has_ip_rating: true, ip_rating: 'IP54',
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 6, security_updates_years: 6,
    score_battery: 8, score_camera: 5, score_performance: 4, score_build: 5, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Samsung service centres available in major Nigerian cities',
    is_featured: false, released_year: 2026,
    tags: ['Budget Pick', '90Hz', 'Long Battery', 'Water Resistant', '6 Years Updates'],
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
    brand_slug: 'samsung', name: 'Samsung Galaxy A23 5G', slug: 'samsung-galaxy-a23-5g',
    os_type: 'android', os_version: 'Android 12',
    display_size_inches: 6.6, display_type: 'PLS LCD', display_resolution: '1080 x 2408', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 695 5G', ram_gb: 6, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 5MP + 2MP', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 25, has_wireless_charging: false,
    weight_grams: 197, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 4, security_updates_years: 5,
    score_battery: 8, score_camera: 6, score_performance: 6, score_build: 6, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Samsung service centres available in major Nigerian cities',
    is_featured: false, released_year: 2022,
    tags: ['Budget Pick', '5G', '120Hz', 'Long Battery', 'Expandable Storage'],
    seed_prices: [],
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
    brand_slug: 'samsung', name: 'Samsung Galaxy A25 5G', slug: 'samsung-galaxy-a25-5g',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.5, display_type: 'Super AMOLED', display_resolution: '1080 x 2340', refresh_rate_hz: 120,
    chipset: 'Samsung Exynos 1280', ram_gb: 6, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 8MP + 2MP', selfie_camera_mp: 13, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 25, has_wireless_charging: false,
    weight_grams: 197, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: false, has_dual_sim: true,
    android_updates_years: 4, security_updates_years: 5,
    score_battery: 8, score_camera: 7, score_performance: 7, score_build: 7, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Samsung service centres available in major Nigerian cities',
    is_featured: false, released_year: 2023,
    tags: ['Best Value', 'AMOLED', '120Hz', '5G', 'Long Battery'],
    seed_prices: [
      { store: 'jumia', price_ngn: 360000 },
      { store: 'konga', price_ngn: 365000 },
    ],
  },

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy A26 5G', slug: 'samsung-galaxy-a26',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.7, display_type: 'Super AMOLED', display_resolution: '1080 x 2340', refresh_rate_hz: 120,
    chipset: 'Samsung Exynos 1380', ram_gb: 6, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 8MP + 2MP', selfie_camera_mp: 13, has_4k_video: true,
    battery_mah: 5000, charging_speed_w: 25, has_wireless_charging: false,
    weight_grams: 198, has_ip_rating: true, ip_rating: 'IP67',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 6, security_updates_years: 6,
    score_battery: 8, score_camera: 8, score_performance: 7, score_build: 8, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Samsung service centres available in major Nigerian cities',
    is_featured: true, released_year: 2025,
    tags: ['Best Value', 'AMOLED', '120Hz', '5G', 'Water Resistant', 'NFC', '6 Years Updates', '4K Video'],
    seed_prices: [
      { store: 'jumia', price_ngn: 365000 },
      { store: 'konga', price_ngn: 370000 },
    ],
  },

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy A34 5G', slug: 'samsung-galaxy-a34',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.6, display_type: 'Super AMOLED', display_resolution: '1080 x 2340', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 1080', ram_gb: 6, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 48, camera_setup: 'Triple 48MP + 8MP + 5MP', selfie_camera_mp: 13, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 25, has_wireless_charging: false,
    weight_grams: 199, has_ip_rating: true, ip_rating: 'IP67',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 4, security_updates_years: 5,
    score_battery: 8, score_camera: 8, score_performance: 7, score_build: 8, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Samsung service centres available in major Nigerian cities',
    is_featured: false, released_year: 2023,
    tags: ['AMOLED', '120Hz', '5G', 'Water Resistant', 'NFC'],
    seed_prices: [
      { store: 'jumia', price_ngn: 444900 },
      { store: 'konga', price_ngn: 450000 },
    ],
  },

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy A35 5G', slug: 'samsung-galaxy-a35-5g',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.6, display_type: 'Super AMOLED', display_resolution: '1080 x 2340', refresh_rate_hz: 120,
    chipset: 'Samsung Exynos 1380', ram_gb: 6, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 8MP + 5MP', selfie_camera_mp: 13, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 25, has_wireless_charging: false,
    weight_grams: 210, has_ip_rating: true, ip_rating: 'IP67',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 4, security_updates_years: 5,
    score_battery: 8, score_camera: 8, score_performance: 7, score_build: 8, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Samsung service centres available in major Nigerian cities',
    is_featured: false, released_year: 2024,
    tags: ['AMOLED', '120Hz', '5G', 'Water Resistant', 'NFC'],
    seed_prices: [
      { store: 'jumia', price_ngn: 455000 },
      { store: 'konga', price_ngn: 460000 },
    ],
  },

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy A36 5G', slug: 'samsung-galaxy-a36',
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
    brand_slug: 'samsung', name: 'Samsung Galaxy A53 5G', slug: 'samsung-galaxy-a53-5g',
    os_type: 'android', os_version: 'Android 12',
    display_size_inches: 6.5, display_type: 'Super AMOLED', display_resolution: '1080 x 2400', refresh_rate_hz: 120,
    chipset: 'Samsung Exynos 1280', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 64, camera_setup: 'Quad 64MP OIS + 12MP ultrawide + 5MP macro + 5MP depth', selfie_camera_mp: 32, has_4k_video: true,
    battery_mah: 5000, charging_speed_w: 25, has_wireless_charging: false,
    weight_grams: 189, has_ip_rating: true, ip_rating: 'IP67',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 4, security_updates_years: 5,
    score_battery: 8, score_camera: 8, score_performance: 7, score_build: 8, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Samsung service centres available in major Nigerian cities',
    is_featured: false, released_year: 2022,
    tags: ['AMOLED', '120Hz', '5G', 'Water Resistant', 'NFC', 'OIS'],
    seed_prices: [],
  },

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy A54 5G', slug: 'samsung-galaxy-a54',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.4, display_type: 'Super AMOLED', display_resolution: '1080 x 2340', refresh_rate_hz: 120,
    chipset: 'Samsung Exynos 1380', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 12MP + 5MP', selfie_camera_mp: 32, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 25, has_wireless_charging: false,
    weight_grams: 202, has_ip_rating: true, ip_rating: 'IP67',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 4, security_updates_years: 5,
    score_battery: 8, score_camera: 8, score_performance: 8, score_build: 8, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Samsung service centres available in major Nigerian cities',
    is_featured: false, released_year: 2023,
    tags: ['AMOLED', '120Hz', '5G', 'Water Resistant', 'NFC'],
    seed_prices: [
      { store: 'jumia', price_ngn: 554000 },
      { store: 'konga', price_ngn: 560000 },
    ],
  },

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy A55 5G', slug: 'samsung-galaxy-a55-5g',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.6, display_type: 'Super AMOLED', display_resolution: '1080 x 2340', refresh_rate_hz: 120,
    chipset: 'Samsung Exynos 1480', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 12MP + 5MP', selfie_camera_mp: 32, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 25, has_wireless_charging: false,
    weight_grams: 213, has_ip_rating: true, ip_rating: 'IP67',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 4, security_updates_years: 5,
    score_battery: 8, score_camera: 8, score_performance: 8, score_build: 8, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Samsung service centres available in major Nigerian cities',
    is_featured: false, released_year: 2024,
    tags: ['AMOLED', '120Hz', '5G', 'Water Resistant', 'NFC'],
    seed_prices: [
      { store: 'jumia', price_ngn: 599000 },
      { store: 'konga', price_ngn: 605000 },
    ],
  },

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy A56 5G', slug: 'samsung-galaxy-a56',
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
  // SAMSUNG S-SERIES (14 models) â€” paste after A-Series block in seed.ts
  // ==========================================================================

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy S22', slug: 'samsung-galaxy-s22',
    os_type: 'android', os_version: 'Android 12',
    display_size_inches: 6.1, display_type: 'Dynamic AMOLED 2X', display_resolution: '1080 x 2340', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 8 Gen 1', ram_gb: 8, storage_gb: 128, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 12MP + 10MP', selfie_camera_mp: 10, has_4k_video: true,
    battery_mah: 3700, charging_speed_w: 25, has_wireless_charging: true,
    weight_grams: 168, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 4, security_updates_years: 5,
    score_battery: 5, score_camera: 8, score_performance: 8, score_build: 9, score_value: 6,
    gray_market_risk: 'medium',
    gray_market_note: 'Genuine new stock is now uncommon. Most units are UK used or refurbished. Verify Knox status and activation date before buying.',
    local_support_quality: 'good', local_support_note: 'Samsung service centres available in major Nigerian cities',
    is_featured: false, released_year: 2022,
    tags: ['Flagship', 'AMOLED', '120Hz', '5G', 'Water Resistant', 'Wireless Charging', 'NFC', '4K Video'],
    seed_prices: [],
  },

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy S22+', slug: 'samsung-galaxy-s22-plus',
    os_type: 'android', os_version: 'Android 12',
    display_size_inches: 6.6, display_type: 'Dynamic AMOLED 2X', display_resolution: '1080 x 2340', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 8 Gen 1', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 12MP + 10MP', selfie_camera_mp: 10, has_4k_video: true,
    battery_mah: 4500, charging_speed_w: 45, has_wireless_charging: true,
    weight_grams: 195, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 4, security_updates_years: 5,
    score_battery: 7, score_camera: 8, score_performance: 8, score_build: 9, score_value: 6,
    gray_market_risk: 'medium',
    gray_market_note: 'Genuine new stock is now uncommon. Most units are UK used or refurbished. Verify Knox status and activation date before buying.',
    local_support_quality: 'good', local_support_note: 'Samsung service centres available in major Nigerian cities',
    is_featured: false, released_year: 2022,
    tags: ['Flagship', 'AMOLED', '120Hz', '5G', 'Water Resistant', 'Wireless Charging', 'NFC', '4K Video'],
    seed_prices: [],
  },

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy S22 Ultra', slug: 'samsung-galaxy-s22-ultra',
    os_type: 'android', os_version: 'Android 12',
    display_size_inches: 6.8, display_type: 'Dynamic AMOLED 2X', display_resolution: '1440 x 3088', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 8 Gen 1', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 108, camera_setup: 'Quad 108MP + 12MP + 10MP + 10MP', selfie_camera_mp: 40, has_4k_video: true,
    battery_mah: 5000, charging_speed_w: 45, has_wireless_charging: true,
    weight_grams: 228, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 4, security_updates_years: 5,
    score_battery: 8, score_camera: 10, score_performance: 8, score_build: 10, score_value: 6,
    gray_market_risk: 'medium',
    gray_market_note: 'Genuine new stock is now uncommon. Most units are UK used or refurbished. Verify Knox status and activation date before buying.',
    local_support_quality: 'good', local_support_note: 'Samsung service centres available in major Nigerian cities',
    is_featured: false, released_year: 2022,
    tags: ['Flagship', 'Ultra', 'AMOLED', '120Hz', '5G', 'Water Resistant', 'Wireless Charging', 'NFC', '4K Video', 'S Pen'],
    seed_prices: [],
  },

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
    display_size_inches: 6.7, display_type: 'Dynamic AMOLED 2X', display_resolution: '3120 x 1440', refresh_rate_hz: 120,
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
    chipset: 'Samsung Exynos 2400e', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 12MP + 8MP', selfie_camera_mp: 10, has_4k_video: true,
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
    display_size_inches: 6.7, display_type: 'Dynamic AMOLED 2X', display_resolution: '3120 x 1440', refresh_rate_hz: 120,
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
    chipset: 'Samsung Exynos 2400', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 12MP + 8MP', selfie_camera_mp: 12, has_4k_video: true,
    battery_mah: 4900, charging_speed_w: 45, has_wireless_charging: true,
    weight_grams: 190, has_ip_rating: true, ip_rating: 'IP68',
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
    chipset: 'Qualcomm Snapdragon 8 Elite Gen 5 for Galaxy', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 12MP + 10MP', selfie_camera_mp: 12, has_4k_video: true,
    battery_mah: 4300, charging_speed_w: 25, has_wireless_charging: true,
    weight_grams: 167, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 7, security_updates_years: 7,
    score_battery: 6, score_camera: 9, score_performance: 10, score_build: 9, score_value: 7,
    gray_market_risk: 'low',
    gray_market_note: 'Released March 2026. Not yet widely stocked in Nigeria. Buy from authorised dealers only â€” verify receipt and IMEI.',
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
    display_size_inches: 6.7, display_type: 'Dynamic LTPO AMOLED 2X', display_resolution: '3120 x 1440', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 8 Elite Gen 5 for Galaxy', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 12MP + 10MP', selfie_camera_mp: 12, has_4k_video: true,
    battery_mah: 4900, charging_speed_w: 45, has_wireless_charging: true,
    weight_grams: 190, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 7, security_updates_years: 7,
    score_battery: 7, score_camera: 9, score_performance: 10, score_build: 9, score_value: 6,
    gray_market_risk: 'low',
    gray_market_note: 'Released March 2026. Not yet widely stocked in Nigeria. Buy from authorised dealers only â€” verify receipt and IMEI.',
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
    chipset: 'Qualcomm Snapdragon 8 Elite Gen 5 for Galaxy', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 200, camera_setup: 'Quad 200MP + 50MP + 50MP + 10MP', selfie_camera_mp: 12, has_4k_video: true,
    battery_mah: 5000, charging_speed_w: 60, has_wireless_charging: true,
    weight_grams: 214, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 7, security_updates_years: 7,
    score_battery: 8, score_camera: 10, score_performance: 10, score_build: 10, score_value: 6,
    gray_market_risk: 'low',
    gray_market_note: 'Released March 2026. Not yet widely stocked in Nigeria. Buy from authorised dealers only â€” verify receipt and IMEI.',
    local_support_quality: 'good', local_support_note: 'Samsung service centres available in major Nigerian cities',
    is_featured: true, released_year: 2026,
    tags: ['Flagship', 'Ultra', 'AMOLED', '120Hz', '5G', 'Water Resistant', 'Wireless Charging', 'NFC', '4K Video', '7 Years Updates', 'Galaxy AI', 'S Pen', 'New 2026', 'Privacy Display'],
    seed_prices: [
      { store: 'jumia', price_ngn: 1948500 },
      { store: 'konga', price_ngn: 1980000 },
    ],
  },

  {
    // S25 Edge - keep this unique row; the other addendum S25/S26 rows are duplicate real-world phones already represented canonically above.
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
    brand_slug: 'samsung', name: 'Samsung Galaxy Z Flip 4', slug: 'samsung-galaxy-z-flip-4',
    os_type: 'android', os_version: 'Android 12',
    display_size_inches: 6.7, display_type: 'Dynamic AMOLED 2X', display_resolution: '1080 x 2640', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 8+ Gen 1', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 12, camera_setup: 'Dual 12MP + 12MP', selfie_camera_mp: 10, has_4k_video: true,
    battery_mah: 3700, charging_speed_w: 25, has_wireless_charging: true,
    weight_grams: 187, has_ip_rating: true, ip_rating: 'IPX8',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 4, security_updates_years: 5,
    score_battery: 5, score_camera: 7, score_performance: 8, score_build: 9, score_value: 5,
    gray_market_risk: 'medium',
    gray_market_note: 'Foldable screens are expensive to repair. Verify Knox status, hinge condition, and crease wear before buying used units.',
    local_support_quality: 'fair', local_support_note: 'Foldable repair requires Samsung authorised centre — limited availability in Nigeria. Budget extra for potential screen repairs.',
    is_featured: false, released_year: 2022,
    tags: ['Foldable', 'Flip', 'AMOLED', '120Hz', '5G', 'Water Resistant', 'Wireless Charging', 'NFC', '4K Video'],
    seed_prices: [],
  },

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy Z Fold 4', slug: 'samsung-galaxy-z-fold-4',
    os_type: 'android', os_version: 'Android 12',
    display_size_inches: 7.6, display_type: 'Dynamic AMOLED 2X', display_resolution: '1812 x 2176', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 8+ Gen 1', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 12MP + 10MP', selfie_camera_mp: 10, has_4k_video: true,
    battery_mah: 4400, charging_speed_w: 25, has_wireless_charging: true,
    weight_grams: 263, has_ip_rating: true, ip_rating: 'IPX8',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 4, security_updates_years: 5,
    score_battery: 6, score_camera: 8, score_performance: 8, score_build: 9, score_value: 4,
    gray_market_risk: 'medium',
    gray_market_note: 'Foldable screens are expensive to repair in Nigeria. Always verify Knox status, hinge condition, and inner-screen health before buying.',
    local_support_quality: 'fair', local_support_note: 'Foldable repair requires Samsung authorised centre — limited availability in Nigeria. Budget extra for potential screen repairs.',
    is_featured: false, released_year: 2022,
    tags: ['Foldable', 'Fold', 'AMOLED', '120Hz', '5G', 'Water Resistant', 'Wireless Charging', 'NFC', '4K Video', 'S Pen'],
    seed_prices: [],
  },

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
    local_support_quality: 'fair', local_support_note: 'Foldable repair requires Samsung authorised centre â€” limited availability in Nigeria. Budget extra for potential screen repairs.',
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
    local_support_quality: 'fair', local_support_note: 'Foldable repair requires Samsung authorised centre â€” limited availability in Nigeria. Budget extra for potential screen repairs.',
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
    local_support_quality: 'fair', local_support_note: 'Foldable repair requires Samsung authorised centre â€” limited availability in Nigeria. Budget extra for potential screen repairs.',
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
    local_support_quality: 'fair', local_support_note: 'Foldable repair requires Samsung authorised centre â€” limited availability in Nigeria. Budget extra for potential screen repairs.',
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
    gray_market_note: 'New 2025 release â€” genuine stock exists but foldable screens are still expensive to repair in Nigeria. Verify hinge and screen condition before buying.',
    local_support_quality: 'fair', local_support_note: 'Foldable repair requires Samsung authorised centre â€” limited availability in Nigeria. Budget extra for potential screen repairs.',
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
    gray_market_note: 'New 2025 release â€” genuine stock exists but foldable screens are still expensive to repair in Nigeria. Verify hinge and screen condition before buying.',
    local_support_quality: 'fair', local_support_note: 'Foldable repair requires Samsung authorised centre â€” limited availability in Nigeria. Budget extra for potential screen repairs.',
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
    gray_market_note: 'New 2025 release â€” genuine stock exists but foldable screens are expensive to repair in Nigeria. Verify hinge and screen condition before buying.',
    local_support_quality: 'fair', local_support_note: 'Foldable repair requires Samsung authorised centre â€” limited availability in Nigeria. Budget extra for potential screen repairs.',
    is_featured: false, released_year: 2025,
    tags: ['Foldable', 'Fold', 'AMOLED', '120Hz', '5G', 'Water Resistant', 'Wireless Charging', 'NFC', '4K Video', '7 Years Updates', 'Galaxy AI', 'S Pen'],
    seed_prices: [
      { store: 'jumia', price_ngn: 1999000 },
      { store: 'konga', price_ngn: 2030000 },
    ],
  },

  // ==========================================================================
  // SAMSUNG OFFICIAL LINEUP FOLLOW-THROUGH
  // Added after the broader catalog-authority sweep so current A / M / F
  // families are present in seed truth even before live prices arrive.
  // ==========================================================================

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy A37 5G', slug: 'samsung-galaxy-a37',
    os_type: 'android', os_version: 'Android 16',
    display_size_inches: 6.7, display_type: 'Super AMOLED', display_resolution: '1080 x 2340', refresh_rate_hz: 120,
    chipset: 'Samsung Exynos 1480', ram_gb: 6, storage_gb: 128, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 8MP + 5MP', selfie_camera_mp: 12, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 196, has_ip_rating: true, ip_rating: 'IP67',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 6, security_updates_years: 6,
    score_battery: 8, score_camera: 8, score_performance: 8, score_build: 8, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Samsung service centres available in major Nigerian cities',
    is_featured: false, released_year: 2026,
    tags: ['AMOLED', '120Hz', '5G', 'Water Resistant', 'NFC', '6 Years Updates'],
    seed_prices: [],
  },

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy A57 5G', slug: 'samsung-galaxy-a57',
    os_type: 'android', os_version: 'Android 16',
    display_size_inches: 6.7, display_type: 'Super AMOLED+', display_resolution: '1080 x 2340', refresh_rate_hz: 120,
    chipset: 'Samsung Exynos 1680', ram_gb: 8, storage_gb: 128, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 12MP + 5MP', selfie_camera_mp: 12, has_4k_video: true,
    battery_mah: 5000, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 179, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 6, security_updates_years: 6,
    score_battery: 8, score_camera: 9, score_performance: 9, score_build: 9, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Samsung service centres available in major Nigerian cities',
    is_featured: false, released_year: 2026,
    tags: ['AMOLED', '120Hz', '5G', 'Water Resistant', 'NFC', '6 Years Updates', '4K Video'],
    seed_prices: [],
  },

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy M06 5G', slug: 'samsung-galaxy-m06-5g',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.7, display_type: 'PLS LCD', display_resolution: '720 x 1600', refresh_rate_hz: 60,
    chipset: 'Mediatek Dimensity 6300', ram_gb: 4, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + 2MP', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 25, has_wireless_charging: false,
    weight_grams: 191, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: false, has_dual_sim: true,
    android_updates_years: 4, security_updates_years: 4,
    score_battery: 8, score_camera: 5, score_performance: 5, score_build: 5, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Samsung service centres available in major Nigerian cities',
    is_featured: false, released_year: 2025,
    tags: ['Budget Pick', '5G', 'Long Battery'],
    seed_prices: [],
  },

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy M16 5G', slug: 'samsung-galaxy-m16-5g',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.7, display_type: 'Super AMOLED', display_resolution: '1080 x 2340', refresh_rate_hz: 90,
    chipset: 'Mediatek Dimensity 6300', ram_gb: 4, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 5MP + 2MP', selfie_camera_mp: 13, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 25, has_wireless_charging: false,
    weight_grams: null, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 6, security_updates_years: 6,
    score_battery: 8, score_camera: 7, score_performance: 6, score_build: 7, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Samsung service centres available in major Nigerian cities',
    is_featured: false, released_year: 2025,
    tags: ['5G', 'AMOLED', 'Long Battery', 'NFC', '6 Years Updates'],
    seed_prices: [],
  },

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy M17 5G', slug: 'samsung-galaxy-m17-5g',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.7, display_type: 'Super AMOLED', display_resolution: '1080 x 2340', refresh_rate_hz: 90,
    chipset: 'Samsung Exynos 1330', ram_gb: 4, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 5MP + 2MP', selfie_camera_mp: 13, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 25, has_wireless_charging: false,
    weight_grams: null, has_ip_rating: true, ip_rating: 'IP54',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 6, security_updates_years: 6,
    score_battery: 8, score_camera: 7, score_performance: 6, score_build: 7, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Samsung service centres available in major Nigerian cities',
    is_featured: false, released_year: 2026,
    tags: ['5G', 'AMOLED', 'Long Battery', 'Water Resistant', 'NFC', '6 Years Updates'],
    seed_prices: [],
  },

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy M17e 5G', slug: 'samsung-galaxy-m17e-5g',
    os_type: 'android', os_version: 'Android 16',
    display_size_inches: 6.7, display_type: 'PLS LCD', display_resolution: '720 x 1600', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 6300', ram_gb: 4, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + 2MP', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 6000, charging_speed_w: 25, has_wireless_charging: false,
    weight_grams: null, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: false, has_dual_sim: true,
    android_updates_years: 6, security_updates_years: 6,
    score_battery: 9, score_camera: 5, score_performance: 6, score_build: 6, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Samsung service centres available in major Nigerian cities',
    is_featured: false, released_year: 2026,
    tags: ['Budget Pick', '5G', '120Hz', 'Long Battery', '6 Years Updates'],
    seed_prices: [],
  },

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy M36 5G', slug: 'samsung-galaxy-m36-5g',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.7, display_type: 'Super AMOLED', display_resolution: '1080 x 2340', refresh_rate_hz: 120,
    chipset: 'Samsung Exynos 1380', ram_gb: 6, storage_gb: 128, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 8MP + 2MP', selfie_camera_mp: 13, has_4k_video: true,
    battery_mah: 5000, charging_speed_w: 25, has_wireless_charging: false,
    weight_grams: null, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 6, security_updates_years: 6,
    score_battery: 8, score_camera: 8, score_performance: 7, score_build: 8, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Samsung service centres available in major Nigerian cities',
    is_featured: false, released_year: 2025,
    tags: ['5G', 'AMOLED', '120Hz', 'NFC', '6 Years Updates', '4K Video'],
    seed_prices: [],
  },

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy M56 5G', slug: 'samsung-galaxy-m56-5g',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.7, display_type: 'Super AMOLED+', display_resolution: '1080 x 2340', refresh_rate_hz: 120,
    chipset: 'Samsung Exynos 1480', ram_gb: 8, storage_gb: 128, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 8MP + 2MP', selfie_camera_mp: 12, has_4k_video: true,
    battery_mah: 5000, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: null, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: false, has_dual_sim: true,
    android_updates_years: 6, security_updates_years: 6,
    score_battery: 8, score_camera: 9, score_performance: 8, score_build: 9, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Samsung service centres available in major Nigerian cities',
    is_featured: false, released_year: 2025,
    tags: ['5G', 'AMOLED', '120Hz', '6 Years Updates', '4K Video'],
    seed_prices: [],
  },

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy F06 5G', slug: 'samsung-galaxy-f06-5g',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.7, display_type: 'PLS LCD', display_resolution: '720 x 1600', refresh_rate_hz: 60,
    chipset: 'Mediatek Dimensity 6300', ram_gb: 4, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + 2MP', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 25, has_wireless_charging: false,
    weight_grams: 191, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: false, has_dual_sim: true,
    android_updates_years: 4, security_updates_years: 4,
    score_battery: 8, score_camera: 5, score_performance: 5, score_build: 5, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Samsung service centres available in major Nigerian cities',
    is_featured: false, released_year: 2025,
    tags: ['Budget Pick', '5G', 'Long Battery'],
    seed_prices: [],
  },

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy F16 5G', slug: 'samsung-galaxy-f16-5g',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.7, display_type: 'Super AMOLED', display_resolution: '1080 x 2340', refresh_rate_hz: 90,
    chipset: 'Mediatek Dimensity 6300', ram_gb: 4, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 5MP + 2MP', selfie_camera_mp: 13, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 25, has_wireless_charging: false,
    weight_grams: null, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 6, security_updates_years: 6,
    score_battery: 8, score_camera: 7, score_performance: 6, score_build: 7, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Samsung service centres available in major Nigerian cities',
    is_featured: false, released_year: 2025,
    tags: ['5G', 'AMOLED', 'Long Battery', 'NFC', '6 Years Updates'],
    seed_prices: [],
  },

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy F17 5G', slug: 'samsung-galaxy-f17-5g',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.7, display_type: 'Super AMOLED', display_resolution: '1080 x 2340', refresh_rate_hz: 90,
    chipset: 'Samsung Exynos 1330', ram_gb: 4, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 5MP + 2MP', selfie_camera_mp: 13, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 25, has_wireless_charging: false,
    weight_grams: null, has_ip_rating: true, ip_rating: 'IP54',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 6, security_updates_years: 6,
    score_battery: 8, score_camera: 7, score_performance: 6, score_build: 8, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Samsung service centres available in major Nigerian cities',
    is_featured: false, released_year: 2026,
    tags: ['5G', 'AMOLED', 'Long Battery', 'Water Resistant', 'NFC', '6 Years Updates'],
    seed_prices: [],
  },

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy F36 5G', slug: 'samsung-galaxy-f36-5g',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.7, display_type: 'Super AMOLED', display_resolution: '1080 x 2340', refresh_rate_hz: 120,
    chipset: 'Samsung Exynos 1380', ram_gb: 6, storage_gb: 128, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 8MP + 2MP', selfie_camera_mp: 13, has_4k_video: true,
    battery_mah: 5000, charging_speed_w: 25, has_wireless_charging: false,
    weight_grams: null, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 6, security_updates_years: 6,
    score_battery: 8, score_camera: 8, score_performance: 7, score_build: 8, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Samsung service centres available in major Nigerian cities',
    is_featured: false, released_year: 2025,
    tags: ['5G', 'AMOLED', '120Hz', 'NFC', '6 Years Updates', '4K Video'],
    seed_prices: [],
  },

  {
    brand_slug: 'samsung', name: 'Samsung Galaxy F56 5G', slug: 'samsung-galaxy-f56-5g',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.7, display_type: 'Super AMOLED+', display_resolution: '1080 x 2340', refresh_rate_hz: 120,
    chipset: 'Samsung Exynos 1480', ram_gb: 8, storage_gb: 128, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 8MP + 2MP', selfie_camera_mp: 12, has_4k_video: true,
    battery_mah: 5000, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: null, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 6, security_updates_years: 6,
    score_battery: 8, score_camera: 9, score_performance: 8, score_build: 9, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Samsung service centres available in major Nigerian cities',
    is_featured: false, released_year: 2025,
    tags: ['5G', 'AMOLED', '120Hz', 'NFC', '6 Years Updates', '4K Video'],
    seed_prices: [],
  },



  // ==========================================================================
  // TECNO
  // ==========================================================================

  // ==========================================================================
  // TECNO — POP, SPARK, POVA SERIES — batch 1 of 2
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
    display_size_inches: 6.67, display_type: 'IPS LCD', display_resolution: '720 x 1600', refresh_rate_hz: 120,
    chipset: 'Unisoc T615', ram_gb: 4, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 13, camera_setup: 'Single 13MP', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 15, has_wireless_charging: false,
    weight_grams: 187, has_ip_rating: true, ip_rating: 'IP54',
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 8, score_camera: 4, score_performance: 3, score_build: 4, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Tecno has wide service coverage across Nigeria including smaller cities',
    is_featured: false, released_year: 2024,
    tags: ['Budget Pick', '120Hz', 'Long Battery', 'Water Resistant'],
    seed_prices: [
      { store: 'jumia', price_ngn: 123900 },
      { store: 'konga', price_ngn: 126000 },
    ],
  },

  {
    brand_slug: 'tecno', name: 'Tecno Pop 10', slug: 'tecno-pop-10',
    os_type: 'android', os_version: 'Android 15',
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
    brand_slug: 'tecno', name: 'Tecno Pop 10 Pro', slug: 'tecno-pop-10-pro',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.67, display_type: 'IPS LCD', display_resolution: '720 x 1600', refresh_rate_hz: 120,
    chipset: 'Mediatek Helio G81', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 13, camera_setup: 'Single 13MP', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 6000, charging_speed_w: 18, has_wireless_charging: false,
    weight_grams: null, has_ip_rating: true, ip_rating: 'IP64',
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 9, score_camera: 4, score_performance: 4, score_build: 5, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Tecno has wide service coverage across Nigeria including smaller cities',
    is_featured: false, released_year: 2025,
    tags: ['Budget Pick', 'Long Battery', '120Hz', 'Water Resistant'],
    seed_prices: [],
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

  // --- SPARK SERIES (Budgetâ€“Mid) ---

  {
    brand_slug: 'tecno', name: 'Tecno Spark Go 1', slug: 'tecno-spark-go-1',
    os_type: 'android', os_version: 'Android 14 Go',
    display_size_inches: 6.67, display_type: 'IPS LCD', display_resolution: '720 x 1600', refresh_rate_hz: 120,
    chipset: 'Unisoc T615', ram_gb: 8, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 13, camera_setup: 'Single 13MP', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 15, has_wireless_charging: false,
    weight_grams: null, has_ip_rating: true, ip_rating: 'IP54',
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 8, score_camera: 4, score_performance: 3, score_build: 4, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Tecno has wide service coverage across Nigeria including smaller cities',
    is_featured: false, released_year: 2024,
    tags: ['Budget Pick', '120Hz', 'Long Battery', 'Water Resistant'],
    seed_prices: [],
  },

  {
    brand_slug: 'tecno', name: 'Tecno Spark Go 1S', slug: 'tecno-spark-go-1s',
    os_type: 'android', os_version: 'Android 14 Go',
    display_size_inches: 6.67, display_type: 'IPS LCD', display_resolution: '720 x 1600', refresh_rate_hz: 90,
    chipset: 'Unisoc G50', ram_gb: 6, storage_gb: 64, has_expandable_storage: true,
    main_camera_mp: 13, camera_setup: 'Single 13MP', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 15, has_wireless_charging: false,
    weight_grams: null, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 8, score_camera: 4, score_performance: 3, score_build: 4, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Tecno has wide service coverage across Nigeria including smaller cities',
    is_featured: false, released_year: 2024,
    tags: ['Budget Pick', 'Long Battery', '90Hz'],
    seed_prices: [],
  },

  {
    brand_slug: 'tecno', name: 'Tecno Spark Go 2', slug: 'tecno-spark-go-2',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.67, display_type: 'IPS LCD', display_resolution: '720 x 1600', refresh_rate_hz: 120,
    chipset: 'Unisoc T7250', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 13, camera_setup: 'Single 13MP', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 15, has_wireless_charging: false,
    weight_grams: null, has_ip_rating: true, ip_rating: 'IP64',
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 8, score_camera: 4, score_performance: 3, score_build: 5, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Tecno has wide service coverage across Nigeria including smaller cities',
    is_featured: false, released_year: 2025,
    tags: ['Budget Pick', '120Hz', 'Long Battery', 'Water Resistant'],
    seed_prices: [],
  },

  {
    brand_slug: 'tecno', name: 'Tecno Spark Go 3', slug: 'tecno-spark-go-3',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.75, display_type: 'IPS LCD', display_resolution: '720 x 1600', refresh_rate_hz: 120,
    chipset: 'Unisoc T7250', ram_gb: 8, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 13, camera_setup: 'Single 13MP', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 15, has_wireless_charging: false,
    weight_grams: null, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 8, score_camera: 4, score_performance: 3, score_build: 4, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Tecno has wide service coverage across Nigeria including smaller cities',
    is_featured: false, released_year: 2025,
    tags: ['Budget Pick', '120Hz', 'Long Battery'],
    seed_prices: [],
  },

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
    brand_slug: 'tecno', name: 'Tecno Spark 20 Pro+', slug: 'tecno-spark-20-pro-plus',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.8, display_type: 'AMOLED', display_resolution: '1080 x 2436', refresh_rate_hz: 120,
    chipset: 'Mediatek Helio G99', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 108, camera_setup: 'Triple 108MP + 13MP + 2MP', selfie_camera_mp: 50, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 33, has_wireless_charging: false,
    weight_grams: 195, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 7, score_performance: 6, score_build: 7, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Tecno has authorised service centres across Nigeria',
    is_featured: true, released_year: 2023,
    tags: ['120Hz', 'AMOLED Display', 'Best Value'],
    seed_prices: [],
  },
  
  {
    brand_slug: 'tecno', name: 'Tecno Spark 30', slug: 'tecno-spark-30',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.78, display_type: 'IPS LCD', display_resolution: '1080 x 2460', refresh_rate_hz: 90,
    chipset: 'Mediatek Helio G91', ram_gb: 8, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 64, camera_setup: 'Single 64MP', selfie_camera_mp: 13, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 18, has_wireless_charging: false,
    weight_grams: 190, has_ip_rating: true, ip_rating: 'IP64',
    has_5g: false, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 6, score_performance: 5, score_build: 6, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Tecno has wide service coverage across Nigeria including smaller cities',
    is_featured: false, released_year: 2024,
    tags: ['Budget Pick', '90Hz', 'Long Battery', 'NFC', 'Water Resistant'],
    seed_prices: [],
  },
  
  {
    brand_slug: 'tecno', name: 'Tecno Spark 30 5G', slug: 'tecno-spark-30-5g',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.67, display_type: 'IPS LCD', display_resolution: '720 x 1600', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 6300', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 108, camera_setup: 'Single 108MP', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 18, has_wireless_charging: false,
    weight_grams: 190, has_ip_rating: true, ip_rating: 'IP54',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 7, score_performance: 6, score_build: 6, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Tecno has wide service coverage across Nigeria including smaller cities',
    is_featured: false, released_year: 2024,
    tags: ['Budget 5G Pick', '5G', '120Hz', 'Long Battery', 'NFC', 'Water Resistant'],
    seed_prices: [],
  },
  {
    brand_slug: 'tecno', name: 'Tecno Spark 30C', slug: 'tecno-spark-30c',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.67, display_type: 'IPS LCD', display_resolution: '720 x 1600', refresh_rate_hz: 90,
    chipset: 'Mediatek Helio G81', ram_gb: 8, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Single 50MP', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 18, has_wireless_charging: false,
    weight_grams: 188, has_ip_rating: true, ip_rating: 'IP54',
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
    display_size_inches: 6.78, display_type: 'AMOLED', display_resolution: '1080 x 2436', refresh_rate_hz: 120,
    chipset: 'Mediatek Helio G100', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 108, camera_setup: 'Single 108MP', selfie_camera_mp: 13, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 33, has_wireless_charging: false,
    weight_grams: 190, has_ip_rating: true, ip_rating: 'IP54',
    has_5g: false, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 7, score_performance: 6, score_build: 6, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Tecno has wide service coverage across Nigeria including smaller cities',
    is_featured: false, released_year: 2024,
    tags: ['Best Value', 'AMOLED', '120Hz', 'Long Battery', 'NFC', 'Water Resistant'],
    seed_prices: [
      { store: 'jumia', price_ngn: 225000 },
      { store: 'konga', price_ngn: 229000 },
    ],
  },

  {
    brand_slug: 'tecno', name: 'Tecno Spark 40', slug: 'tecno-spark-40',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.67, display_type: 'IPS LCD', display_resolution: '720 x 1600', refresh_rate_hz: 120,
    chipset: 'Mediatek Helio G91', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Single 50MP', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5200, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 188, has_ip_rating: true, ip_rating: 'IP64',
    has_5g: false, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 6, score_performance: 5, score_build: 5, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Tecno has wide service coverage across Nigeria including smaller cities',
    is_featured: false, released_year: 2025,
    tags: ['Budget Pick', 'Long Battery', '120Hz', 'NFC', 'Water Resistant', 'Fast Charging'],
    seed_prices: [
      { store: 'jumia', price_ngn: 160000 },
      { store: 'konga', price_ngn: 163000 },
    ],
  },

  {
    brand_slug: 'tecno', name: 'Tecno Spark 40C', slug: 'tecno-spark-40c',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.67, display_type: 'IPS LCD', display_resolution: '720 x 1600', refresh_rate_hz: 120,
    chipset: 'Mediatek Helio G81', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 13, camera_setup: 'Single 13MP', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 6000, charging_speed_w: 18, has_wireless_charging: false,
    weight_grams: null, has_ip_rating: true, ip_rating: 'IP64',
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 9, score_camera: 4, score_performance: 4, score_build: 5, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Tecno has wide service coverage across Nigeria including smaller cities',
    is_featured: false, released_year: 2025,
    tags: ['Budget Pick', 'Long Battery', '120Hz', 'Water Resistant'],
    seed_prices: [],
  },

  {
    brand_slug: 'tecno', name: 'Tecno Spark 40 5G', slug: 'tecno-spark-40-5g',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.75, display_type: 'IPS LCD', display_resolution: '720 x 1600', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 6400 5G+', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Single 50MP', selfie_camera_mp: 5, has_4k_video: false,
    battery_mah: 6000, charging_speed_w: 18, has_wireless_charging: false,
    weight_grams: null, has_ip_rating: true, ip_rating: 'IP64',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 9, score_camera: 5, score_performance: 6, score_build: 5, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Tecno has wide service coverage across Nigeria including smaller cities',
    is_featured: false, released_year: 2025,
    tags: ['Budget 5G Pick', '5G', '120Hz', 'Long Battery', 'NFC', 'Water Resistant'],
    seed_prices: [],
  },

  {
    brand_slug: 'tecno', name: 'Tecno Spark 40 Pro', slug: 'tecno-spark-40-pro',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.78, display_type: 'AMOLED', display_resolution: '1224 x 2720', refresh_rate_hz: 144,
    chipset: 'Mediatek Helio G100 Ultimate', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Single 50MP', selfie_camera_mp: 13, has_4k_video: false,
    battery_mah: 5200, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 170, has_ip_rating: true, ip_rating: 'IP64',
    has_5g: false, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 7, score_performance: 6, score_build: 6, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Tecno has wide service coverage across Nigeria including smaller cities',
    is_featured: false, released_year: 2025,
    tags: ['Best Value', 'AMOLED', '144Hz', 'Long Battery', 'NFC', 'Water Resistant', 'Fast Charging'],
    seed_prices: [
      { store: 'jumia', price_ngn: 221000 },
      { store: 'konga', price_ngn: 225000 },
    ],
  },

  {
    brand_slug: 'tecno', name: 'Tecno Spark 40 Pro+', slug: 'tecno-spark-40-pro-plus',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.78, display_type: '3D AMOLED', display_resolution: '1224 x 2720', refresh_rate_hz: 144,
    chipset: 'Mediatek Helio G200', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Single 50MP with EIS', selfie_camera_mp: 13, has_4k_video: false,
    battery_mah: 5200, charging_speed_w: 45, has_wireless_charging: true,
    weight_grams: 160, has_ip_rating: true, ip_rating: 'IP64',
    has_5g: false, has_nfc: true, has_dual_sim: true,
    android_updates_years: 3, security_updates_years: 4,
    score_battery: 8, score_camera: 7, score_performance: 7, score_build: 7, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Tecno has wide service coverage across Nigeria including smaller cities',
    is_featured: true, released_year: 2025,
    tags: ['Best Value', 'AMOLED', '144Hz', 'Long Battery', 'Wireless Charging', 'NFC', 'Water Resistant', 'Gorilla Glass 7i'],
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
    brand_slug: 'tecno', name: 'Tecno Pova Curve 5G', slug: 'tecno-pova-curve-5g',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.78, display_type: 'Curved AMOLED', display_resolution: '1080 x 2436', refresh_rate_hz: 144,
    chipset: 'Mediatek Dimensity 7300 Ultimate', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 64, camera_setup: 'Dual 64MP + 2MP', selfie_camera_mp: 13, has_4k_video: false,
    battery_mah: 5500, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 176, has_ip_rating: true, ip_rating: 'IP64',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 9, score_camera: 6, score_performance: 8, score_build: 7, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Carlcare service centres nationwide.',
    is_featured: false, released_year: 2025,
    tags: ['5G', 'AMOLED', '144Hz', 'Long Battery', 'Fast Charging', 'NFC', 'Water Resistant', 'Gaming'],
    seed_prices: [],
  },

  {
    // Pova 7 â€” non-5G, Helio G100, 6000mAh battery. Pure battery-life-first phone.
    brand_slug: 'tecno', name: 'Tecno Pova 7', slug: 'tecno-pova-7',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.78, display_type: 'IPS LCD', display_resolution: '1080 x 2460', refresh_rate_hz: 120,
    chipset: 'Mediatek Helio G100', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 108, camera_setup: 'Dual 108MP + 2MP', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 7000, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 230, has_ip_rating: true, ip_rating: 'IP64',
    has_5g: false, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 10, score_camera: 6, score_performance: 6, score_build: 6, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Carlcare service centres nationwide.',
    is_featured: false, released_year: 2025,
    tags: ['Massive Battery', '120Hz', 'Long Battery', 'Fast Charging', 'NFC', 'Water Resistant'],
    seed_prices: [
      { store: 'jumia', price_ngn: 195000 },
      { store: 'konga', price_ngn: 200000 },
    ],
  },
  
  {
    brand_slug: 'tecno', name: 'Tecno Pova 7 5G', slug: 'tecno-pova-7-5g',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.78, display_type: 'IPS LCD', display_resolution: '2460 x 1080', refresh_rate_hz: 144,
    chipset: 'Mediatek Dimensity 7300 Ultimate', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + Light Sensor', selfie_camera_mp: 13, has_4k_video: false,
    battery_mah: 6000, charging_speed_w: 45, has_wireless_charging: true,
    weight_grams: 200, has_ip_rating: true, ip_rating: 'IP64',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 10, score_camera: 6, score_performance: 8, score_build: 7, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Carlcare service centres nationwide.',
    is_featured: true, released_year: 2025,
    tags: ['Best Value', '5G', '144Hz', 'Long Battery', 'Wireless Charging', 'NFC', 'Water Resistant', 'Gaming'],
    seed_prices: [],
  },
  {
    brand_slug: 'tecno', name: 'Tecno Pova 7 Pro 5G', slug: 'tecno-pova-7-pro-5g',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.78, display_type: 'AMOLED', display_resolution: '2720 x 1224', refresh_rate_hz: 144,
    chipset: 'Mediatek Dimensity 7300 Ultimate', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 64, camera_setup: 'Dual 64MP + 8MP', selfie_camera_mp: 13, has_4k_video: false,
    battery_mah: 6000, charging_speed_w: 45, has_wireless_charging: true,
    weight_grams: 195, has_ip_rating: true, ip_rating: 'IP64',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 10, score_camera: 7, score_performance: 8, score_build: 8, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Carlcare service centres nationwide.',
    is_featured: true, released_year: 2025,
    tags: ['Best Value', 'AMOLED', '144Hz', '5G', 'Long Battery', 'Wireless Charging', 'NFC', 'Water Resistant', 'Gaming', 'Gorilla Glass 7i'],
    seed_prices: [],
  },

  {
    brand_slug: 'tecno', name: 'Tecno Pova 7 Ultra 5G', slug: 'tecno-pova-7-ultra-5g',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.67, display_type: 'AMOLED', display_resolution: '1260 x 2800', refresh_rate_hz: 144,
    chipset: 'Mediatek Dimensity 8350 Ultimate', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 108, camera_setup: 'Dual 108MP + 8MP ultrawide', selfie_camera_mp: 13, has_4k_video: false,
    battery_mah: 6000, charging_speed_w: 70, has_wireless_charging: true,
    weight_grams: null, has_ip_rating: true, ip_rating: 'IP64',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 10, score_camera: 8, score_performance: 9, score_build: 8, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Carlcare service centres nationwide.',
    is_featured: true, released_year: 2025,
    tags: ['Best Value', 'AMOLED', '144Hz', '5G', 'Long Battery', 'Fast Charging', 'Wireless Charging', 'NFC', 'Water Resistant', 'Gaming'],
    seed_prices: [],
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
    brand_slug: 'tecno', name: 'Tecno Camon 30 Premier 5G', slug: 'tecno-camon-30-premier',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.77, display_type: 'LTPO AMOLED', display_resolution: '1264 x 2780', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 8200 Ultimate', ram_gb: 12, storage_gb: 512, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 50MP + 50MP', selfie_camera_mp: 50, has_4k_video: true,
    battery_mah: 5000, charging_speed_w: 70, has_wireless_charging: false,
    weight_grams: 188, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 9, score_performance: 8, score_build: 8, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Tecno has wide service coverage across Nigeria including smaller cities',
    is_featured: false, released_year: 2024,
    tags: ['Camera', 'LTPO AMOLED', '120Hz', '5G', 'Fast Charging', 'Selfie', '4K Video'],
    seed_prices: [
      { store: 'jumia', price_ngn: 740000 },
      { store: 'konga', price_ngn: 748000 },
    ],
  },

  {
    // Camon 40 â€” base model, Helio G100 Ultimate, 5200mAh, 45W, 120Hz AMOLED. Solid everyday phone.
    brand_slug: 'tecno', name: 'Tecno Camon 40', slug: 'tecno-camon-40',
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
    // Camon 40 Pro 4G â€” Helio G100 Ultimate, IP68/IP69, 120Hz AMOLED, OIS. Note: 4G only but strong build.
    brand_slug: 'tecno', name: 'Tecno Camon 40 Pro', slug: 'tecno-camon-40-pro',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.78, display_type: 'AMOLED', display_resolution: '1080 x 2436', refresh_rate_hz: 120,
    chipset: 'Mediatek Helio G100 Ultimate', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Dual 50MP OIS + 8MP ultrawide', selfie_camera_mp: 50, has_4k_video: true,
    battery_mah: 5200, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 179, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: false, has_nfc: true, has_dual_sim: true,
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
    // Camon 40 Pro 5G â€” Dimensity 7300, 144Hz AMOLED, 5G, IP68/IP69. Major upgrade over 4G Pro.
    brand_slug: 'tecno', name: 'Tecno Camon 40 Pro 5G', slug: 'tecno-camon-40-pro-5g',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.78, display_type: 'AMOLED', display_resolution: '1080 x 2436', refresh_rate_hz: 144,
    chipset: 'Mediatek Dimensity 7300', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Dual 50MP OIS + 8MP ultrawide', selfie_camera_mp: 50, has_4k_video: true,
    battery_mah: 5200, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 179, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: true,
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
    // Camon 40 Premier â€” Dimensity 8350, LTPO 144Hz AMOLED, IP68/IP69, 108MP + 50MP + 50MP cameras.
    // Tecno's current flagship camera phone. Strong competition for Redmi Note 14 Pro at this price.
    brand_slug: 'tecno', name: 'Tecno Camon 40 Premier 5G', slug: 'tecno-camon-40-premier',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.67, display_type: 'AMOLED', display_resolution: '1260 x 2800', refresh_rate_hz: 144,
    chipset: 'Mediatek Dimensity 8350', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 50MP + 50MP', selfie_camera_mp: 50, has_4k_video: true,
    battery_mah: 5100, charging_speed_w: 70, has_wireless_charging: false,
    weight_grams: 193, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 3, security_updates_years: 5,
    score_battery: 9, score_camera: 9, score_performance: 9, score_build: 9, score_value: 9,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Carlcare service centres nationwide. Faster turnaround than most brands at this price point.',
    is_featured: true, released_year: 2025,
    tags: ['Best Value', 'Flagship Camera', 'AMOLED', '144Hz', '5G', 'Fast Charging', 'Water Resistant', 'IP68', 'NFC'],
    seed_prices: [
      { store: 'jumia', price_ngn: 570000 },
      { store: 'konga', price_ngn: 580000 },
    ],
  },

  // --- CAMON 50 SERIES ---

  {
    brand_slug: 'tecno', name: 'Tecno Camon 50', slug: 'tecno-camon-50',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.78, display_type: 'AMOLED', display_resolution: '1208 x 2644', refresh_rate_hz: 144,
    chipset: 'Mediatek Helio G200 Ultimate', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Dual 50MP OIS + 8MP ultrawide', selfie_camera_mp: 32, has_4k_video: false,
    battery_mah: 6500, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 188, has_ip_rating: true, ip_rating: 'IP69K/IP69/IP68',
    has_5g: false, has_nfc: true, has_dual_sim: true,
    android_updates_years: 3, security_updates_years: 5,
    score_battery: 9, score_camera: 8, score_performance: 7, score_build: 8, score_value: 8,
    gray_market_risk: 'low',
    gray_market_note: 'Current official CAMON 50 4G model. Buy from Tecno official channels or authorised dealers.',
    local_support_quality: 'good', local_support_note: 'Tecno has wide service coverage across Nigeria including smaller cities',
    is_featured: true, released_year: 2025,
    tags: ['Camera', 'AMOLED', '144Hz', '1.5K', 'Fast Charging', 'Long Battery', 'NFC', 'OIS', 'Water Resistant'],
    seed_prices: [
      { store: 'jumia', price_ngn: 341500 },
      { store: 'konga', price_ngn: 346000 },
    ],
  },

  {
    brand_slug: 'tecno', name: 'Tecno Camon 50 Pro', slug: 'tecno-camon-50-pro',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.78, display_type: 'Curved AMOLED', display_resolution: '1208 x 2644', refresh_rate_hz: 144,
    chipset: 'Mediatek Helio G200 Ultimate', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP OIS + 50MP 3x telephoto + 8MP ultrawide', selfie_camera_mp: 32, has_4k_video: false,
    battery_mah: 6150, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 190, has_ip_rating: true, ip_rating: 'IP69K/IP69/IP68',
    has_5g: false, has_nfc: true, has_dual_sim: true,
    android_updates_years: 3, security_updates_years: 5,
    score_battery: 9, score_camera: 9, score_performance: 7, score_build: 9, score_value: 8,
    gray_market_risk: 'low',
    gray_market_note: 'Current official CAMON 50 Pro 4G model. Buy from Tecno official channels or authorised dealers.',
    local_support_quality: 'good', local_support_note: 'Tecno has wide service coverage across Nigeria including smaller cities',
    is_featured: true, released_year: 2025,
    tags: ['Best Value', 'Camera', 'AMOLED', '144Hz', '1.5K', 'Fast Charging', 'Long Battery', 'NFC', 'Telephoto', 'OIS', 'Water Resistant'],
    seed_prices: [
      { store: 'jumia', price_ngn: 450000 },
      { store: 'konga', price_ngn: 458000 },
    ],
  },

  {
    brand_slug: 'tecno', name: 'Tecno Camon 50 Pro 5G', slug: 'tecno-camon-50-pro-5g',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.78, display_type: 'Curved AMOLED', display_resolution: '1208 x 2644', refresh_rate_hz: 144,
    chipset: 'Mediatek Dimensity 7400 Ultimate', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP OIS + 50MP 3x telephoto + 8MP ultrawide', selfie_camera_mp: 50, has_4k_video: false,
    battery_mah: 6500, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 190, has_ip_rating: true, ip_rating: 'IP69K/IP69/IP68/IP66',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 3, security_updates_years: 5,
    score_battery: 9, score_camera: 9, score_performance: 8, score_build: 9, score_value: 8,
    gray_market_risk: 'low',
    gray_market_note: 'Official CAMON 50 Pro 5G model. Buy from Tecno official channels or authorised dealers.',
    local_support_quality: 'good', local_support_note: 'Tecno has wide service coverage across Nigeria including smaller cities',
    is_featured: true, released_year: 2025,
    tags: ['Best Value', 'Camera', 'AMOLED', '144Hz', '1.5K', '5G', 'Fast Charging', 'Long Battery', 'NFC', 'Telephoto', 'OIS', 'Water Resistant'],
    seed_prices: [],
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

  {
    brand_slug: 'tecno', name: 'Tecno Phantom V Flip 5G', slug: 'tecno-phantom-v-flip',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.9, display_type: 'Foldable LTPO AMOLED', display_resolution: '2640 x 1080', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 8050', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 64, camera_setup: 'Dual 64MP + 13MP ultrawide', selfie_camera_mp: 32, has_4k_video: true,
    battery_mah: 4000, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 194, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: true, has_dual_sim: false,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 6, score_camera: 8, score_performance: 8, score_build: 8, score_value: 5,
    gray_market_risk: 'medium',
    gray_market_note: 'Flip-style foldable. Verify hinge condition, main display crease, and parts availability before paying.',
    local_support_quality: 'fair', local_support_note: 'Foldable repair options are limited in Nigeria â€” factor this into your purchase decision.',
    is_featured: false, released_year: 2023,
    tags: ['Foldable', 'Flip', 'AMOLED', '120Hz', '5G', 'NFC', 'Fast Charging', '4K Video'],
    seed_prices: [],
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
    local_support_quality: 'fair', local_support_note: 'Foldable repair options are limited in Nigeria â€” factor this into your purchase decision.',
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
    local_support_quality: 'fair', local_support_note: 'Foldable repair options are limited in Nigeria â€” factor this into your purchase decision.',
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
    local_support_quality: 'fair', local_support_note: 'Foldable repair options are limited in Nigeria â€” factor this into your purchase decision.',
    is_featured: false, released_year: 2024,
    tags: ['Foldable', 'Flip', 'AMOLED', '120Hz', '5G', 'NFC', 'Fast Charging', '4K Video'],
    seed_prices: [
      { store: 'jumia', price_ngn: 1043000 },
      { store: 'konga', price_ngn: 1060000 },
    ],
  },

  // ==========================================================================
  // INFINIX (41 models)
  // ==========================================================================

    // ==========================================================================
  // INFINIX â€” SMART & HOT SERIES (18 models) â€” batch 1 of 2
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

  {
    brand_slug: 'infinix', name: 'Infinix Smart 10 HD', slug: 'infinix-smart-10-hd',
    os_type: 'android', os_version: 'Android 14 Go',
    display_size_inches: 6.6, display_type: 'IPS LCD', display_resolution: '720 x 1612', refresh_rate_hz: 90,
    chipset: 'Unisoc T606', ram_gb: 2, storage_gb: 64, has_expandable_storage: true,
    main_camera_mp: 13, camera_setup: 'Single 13MP', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 10, has_wireless_charging: false,
    weight_grams: 184, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 8, score_camera: 3, score_performance: 2, score_build: 4, score_value: 9,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Carlcare service centres nationwide including Lagos, Abuja, Port Harcourt, Kano, and more.',
    is_featured: false, released_year: 2025,
    tags: ['Budget Pick', 'Cheapest', 'Long Battery'],
    seed_prices: [],
  },

  {
    brand_slug: 'infinix', name: 'Infinix Smart 10', slug: 'infinix-smart-10',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.67, display_type: 'IPS LCD', display_resolution: '720 x 1600', refresh_rate_hz: 120,
    chipset: 'Unisoc T7250', ram_gb: 3, storage_gb: 64, has_expandable_storage: true,
    main_camera_mp: 8, camera_setup: 'Dual 8MP + AI lens', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 15, has_wireless_charging: false,
    weight_grams: 187, has_ip_rating: true, ip_rating: 'IP64',
    has_5g: false, has_nfc: true, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 8, score_camera: 3, score_performance: 3, score_build: 5, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Carlcare service centres nationwide including Lagos, Abuja, Port Harcourt, Kano, and more.',
    is_featured: false, released_year: 2025,
    tags: ['Budget Pick', '120Hz', 'Long Battery', 'NFC'],
    seed_prices: [],
  },

  {
    brand_slug: 'infinix', name: 'Infinix Smart 10 Plus', slug: 'infinix-smart-10-plus',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.67, display_type: 'IPS LCD', display_resolution: '720 x 1600', refresh_rate_hz: 120,
    chipset: 'Unisoc T7250', ram_gb: 4, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 8, camera_setup: 'Dual 8MP + AI lens', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 6000, charging_speed_w: 18, has_wireless_charging: false,
    weight_grams: 198, has_ip_rating: true, ip_rating: 'IP64',
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 9, score_camera: 3, score_performance: 3, score_build: 5, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Carlcare service centres nationwide including Lagos, Abuja, Port Harcourt, Kano, and more.',
    is_featured: false, released_year: 2025,
    tags: ['Budget Pick', '120Hz', 'Long Battery'],
    seed_prices: [],
  },

  // --- HOT SERIES (Budgetâ€“Mid) ---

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
    chipset: 'Mediatek Helio G100', ram_gb: 8, storage_gb: 128, has_expandable_storage: true,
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
    brand_slug: 'infinix', name: 'Infinix Hot 50 5G', slug: 'infinix-hot-50-5g',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.7, display_type: 'IPS LCD', display_resolution: '720 x 1600', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 6300', ram_gb: 8, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 48, camera_setup: 'Dual 48MP + AI lens', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 18, has_wireless_charging: false,
    weight_grams: 188, has_ip_rating: true, ip_rating: 'IP54',
    has_5g: true, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 6, score_performance: 6, score_build: 6, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Infinix has wide service coverage across Nigeria including smaller cities',
    is_featured: false, released_year: 2024,
    tags: ['Budget 5G Pick', '5G', '120Hz', 'Long Battery', 'IP54'],
    seed_prices: [],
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

  {
    brand_slug: 'infinix', name: 'Infinix Hot 60i', slug: 'infinix-hot-60i',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.7, display_type: 'IPS LCD', display_resolution: '720 x 1600', refresh_rate_hz: 120,
    chipset: 'Mediatek Helio G81 Ultimate', ram_gb: 4, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + AI lens', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5160, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 188, has_ip_rating: true, ip_rating: 'IP64',
    has_5g: false, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 5, score_performance: 4, score_build: 5, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Carlcare service centres nationwide including Lagos, Abuja, Port Harcourt, Kano, and more.',
    is_featured: false, released_year: 2025,
    tags: ['Budget Pick', '120Hz', 'Long Battery', 'NFC'],
    seed_prices: [],
  },

  {
    // Officially marketed as `HOT 60i 5G NFC` on Infinix properties in some markets,
    // but the cleaner canonical label keeps retailer matching healthier.
    brand_slug: 'infinix', name: 'Infinix Hot 60i 5G', slug: 'infinix-hot-60i-5g',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.75, display_type: 'IPS LCD', display_resolution: '720 x 1600', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 6400', ram_gb: 4, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + AI lens', selfie_camera_mp: 5, has_4k_video: false,
    battery_mah: 6000, charging_speed_w: 18, has_wireless_charging: false,
    weight_grams: 199, has_ip_rating: true, ip_rating: 'IP64',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 9, score_camera: 5, score_performance: 5, score_build: 5, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Carlcare service centres nationwide including Lagos, Abuja, Port Harcourt, Kano, and more.',
    is_featured: false, released_year: 2025,
    tags: ['Budget 5G Pick', '5G', '120Hz', 'Long Battery', 'NFC'],
    seed_prices: [],
  },

  {
    brand_slug: 'infinix', name: 'Infinix Hot 60 5G', slug: 'infinix-hot-60-5g',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.7, display_type: 'IPS LCD', display_resolution: '1080 x 2400', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 7020', ram_gb: 6, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + AI lens', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5200, charging_speed_w: 18, has_wireless_charging: false,
    weight_grams: null, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 6, score_performance: 6, score_build: 6, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Carlcare service centres nationwide including Lagos, Abuja, Port Harcourt, Kano, and more.',
    is_featured: false, released_year: 2025,
    tags: ['Budget 5G Pick', '5G', '120Hz', 'Long Battery'],
    seed_prices: [],
  },

  {
    brand_slug: 'infinix', name: 'Infinix Hot 60 Pro', slug: 'infinix-hot-60-pro',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.78, display_type: 'AMOLED', display_resolution: '1224 x 2720', refresh_rate_hz: 144,
    chipset: 'Mediatek Helio G200', ram_gb: 8, storage_gb: 128, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + AI lens', selfie_camera_mp: 13, has_4k_video: false,
    battery_mah: 5160, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: null, has_ip_rating: true, ip_rating: 'IP64',
    has_5g: false, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 6, score_performance: 7, score_build: 7, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Carlcare service centres nationwide including Lagos, Abuja, Port Harcourt, Kano, and more.',
    is_featured: false, released_year: 2025,
    tags: ['Best Value', 'AMOLED', '144Hz', 'Fast Charging', 'Long Battery', 'NFC'],
    seed_prices: [],
  },

  {
    brand_slug: 'infinix', name: 'Infinix Hot 60 Pro+', slug: 'infinix-hot-60-pro-plus',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.78, display_type: 'AMOLED', display_resolution: '1224 x 2720', refresh_rate_hz: 144,
    chipset: 'Mediatek Helio G200', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + AI lenses', selfie_camera_mp: 13, has_4k_video: false,
    battery_mah: 5160, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: null, has_ip_rating: true, ip_rating: 'IP65',
    has_5g: false, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 7, score_performance: 7, score_build: 8, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Carlcare service centres nationwide including Lagos, Abuja, Port Harcourt, Kano, and more.',
    is_featured: true, released_year: 2025,
    tags: ['Best Value', 'AMOLED', '144Hz', 'Fast Charging', 'Long Battery', 'Water Resistant', 'NFC'],
    seed_prices: [],
  },

  // ==========================================================================
  // INFINIX â€” NOTE, GT & ZERO SERIES (23 models) â€” batch 2 of 2
  // ==========================================================================

  // --- NOTE SERIES (Midâ€“Premium) ---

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
    main_camera_mp: 108, camera_setup: 'Triple 108MP + 2MP + AI lens', selfie_camera_mp: 32, has_4k_video: true,
    battery_mah: 5000, charging_speed_w: 68, has_wireless_charging: true,
    weight_grams: 185, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 8, score_performance: 8, score_build: 8, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Infinix has wide service coverage across Nigeria including smaller cities',
    is_featured: false, released_year: 2023,
    tags: ['AMOLED', '120Hz', '5G', 'Fast Charging', 'Wireless Charging', 'NFC', '4K Video'],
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
    chipset: 'Mediatek Helio G99 Ultimate', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 108, camera_setup: 'Triple 108MP + 2MP + AI lens', selfie_camera_mp: 32, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 70, has_wireless_charging: true,
    weight_grams: 190, has_ip_rating: true, ip_rating: 'IP54',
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
    brand_slug: 'infinix', name: 'Infinix Note 40 Pro 5G', slug: 'infinix-note-40-pro-5g',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.8, display_type: 'AMOLED', display_resolution: '1080 x 2436', refresh_rate_hz: 144,
    chipset: 'Mediatek Dimensity 7020', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 108, camera_setup: 'Triple 108MP + 13MP + 2MP', selfie_camera_mp: 32, has_4k_video: false,
    battery_mah: 4600, charging_speed_w: 68, has_wireless_charging: true,
    weight_grams: 198, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 8, score_performance: 7, score_build: 8, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Infinix has official service centres across Nigeria',
    is_featured: false, released_year: 2024,
    tags: ['5G Ready', 'Fast Charging', 'Wireless Charging'],
    seed_prices: [],
  },

  {
    brand_slug: 'infinix', name: 'Infinix Note 40 Pro+ 5G', slug: 'infinix-note-40-pro-plus-5g',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.78, display_type: 'AMOLED', display_resolution: '1080 x 2436', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 7020', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 108, camera_setup: 'Triple 108MP + 2MP + AI lens', selfie_camera_mp: 32, has_4k_video: false,
    battery_mah: 4600, charging_speed_w: 100, has_wireless_charging: true,
    weight_grams: 190, has_ip_rating: true, ip_rating: 'IP53',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 8, score_performance: 8, score_build: 8, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Infinix has wide service coverage across Nigeria including smaller cities',
    is_featured: true, released_year: 2024,
    tags: ['Best Value', 'AMOLED', '120Hz', '5G', 'Fast Charging', 'Wireless Charging', 'NFC', 'Selfie', 'Water Resistant'],
    seed_prices: [],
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
    brand_slug: 'infinix', name: 'Infinix Note 50 Pro+ 5G', slug: 'infinix-note-50-pro-plus',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.78, display_type: 'AMOLED', display_resolution: '1080 x 2436', refresh_rate_hz: 144,
    chipset: 'Mediatek Dimensity 8350 Ultimate', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP OIS + 50MP OIS + 8MP', selfie_camera_mp: 32, has_4k_video: true,
    battery_mah: 5200, charging_speed_w: 100, has_wireless_charging: true,
    weight_grams: 209, has_ip_rating: true, ip_rating: 'IP64',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 9, score_performance: 9, score_build: 8, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Infinix has wide service coverage across Nigeria including smaller cities',
    is_featured: true, released_year: 2025,
    tags: ['Best Value', 'AMOLED', '144Hz', '5G', 'Long Battery', 'Fast Charging', 'Wireless Charging', 'NFC', 'Selfie', '4K Video', 'Telephoto', 'AI Halo Light', 'Water Resistant'],
    seed_prices: [
      { store: 'jumia', price_ngn: 654500 },
      { store: 'konga', price_ngn: 662000 },
    ],
  },
  // ==========================================================================
  // INFINIX â€” NOTE 50 EXTENSIONS / FOLLOW-THROUGH
  // Official spec payload verified for `Note 50S 5G+`; `Note 50X 5G` remains a
  // live lineup row while the equivalent public payload endpoint is still absent.
  // ==========================================================================

  {
    // Note 50X 5G â€” kept as a live lineup row while the public Infinix product-spec
    // endpoint for this exact model still remains harder to pin down than the rest.
    brand_slug: 'infinix', name: 'Infinix Note 50X 5G', slug: 'infinix-note-50x-5g',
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
    // Note 50S 5G+ â€” official AMOLED/5G step-up over Note 50X with Gorilla Glass 5,
    // NFC, 4K capture, and IP64 durability.
    brand_slug: 'infinix', name: 'Infinix Note 50S 5G+', slug: 'infinix-note-50s-5g',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.78, display_type: 'AMOLED', display_resolution: '1080 x 2436', refresh_rate_hz: 144,
    chipset: 'Mediatek Dimensity 7300 Ultimate', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 64, camera_setup: 'Dual 64MP + 2MP macro', selfie_camera_mp: 13, has_4k_video: true,
    battery_mah: 5200, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 180, has_ip_rating: true, ip_rating: 'IP64',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 9, score_camera: 7, score_performance: 8, score_build: 7, score_value: 9,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Carlcare service centres nationwide.',
    is_featured: true, released_year: 2025,
    tags: ['Best Value', 'AMOLED', '144Hz', '5G', 'Long Battery', 'Fast Charging', 'Water Resistant', 'NFC', '4K Video', 'Gorilla Glass 5'],
    seed_prices: [
      { store: 'jumia', price_ngn: 310000 },
      { store: 'konga', price_ngn: 316000 },
    ],
  },

  {
    brand_slug: 'infinix', name: 'Infinix Note 60', slug: 'infinix-note-60',
    os_type: 'android', os_version: 'Android 16',
    display_size_inches: 6.78, display_type: 'AMOLED', display_resolution: '1208 x 2644', refresh_rate_hz: 144,
    chipset: 'Mediatek Dimensity 7400', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Dual 50MP OIS + 8MP ultrawide', selfie_camera_mp: 13, has_4k_video: true,
    battery_mah: 6500, charging_speed_w: 45, has_wireless_charging: true,
    weight_grams: null, has_ip_rating: true, ip_rating: 'IP64',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 3, security_updates_years: 5,
    score_battery: 9, score_camera: 8, score_performance: 8, score_build: 8, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Carlcare service centres nationwide including Lagos, Abuja, Port Harcourt, Kano, and more.',
    is_featured: false, released_year: 2026,
    tags: ['AMOLED', '144Hz', '5G', 'Long Battery', 'Fast Charging', 'Wireless Charging', 'NFC', 'JBL', '4K Video', 'Water Resistant'],
    seed_prices: [],
  },

  {
    // Note 60 Edge â€” retailer-confirmed live lineup row; current public official page
    // is still harder to pin cleanly than the rest of the Note 60 family.
    brand_slug: 'infinix', name: 'Infinix Note 60 Edge', slug: 'infinix-note-60-edge',
    os_type: 'android', os_version: 'Android 16',
    display_size_inches: 6.78, display_type: 'AMOLED', display_resolution: '1224 x 2720', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 7100', ram_gb: 8, storage_gb: 128, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + AI lens', selfie_camera_mp: 13, has_4k_video: false,
    battery_mah: 6500, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: null, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: false, has_dual_sim: true,
    android_updates_years: 3, security_updates_years: 5,
    score_battery: 9, score_camera: 6, score_performance: 7, score_build: 7, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Carlcare service centres nationwide including Lagos, Abuja, Port Harcourt, Kano, and more.',
    is_featured: false, released_year: 2026,
    tags: ['AMOLED', '5G', 'Long Battery', 'Fast Charging'],
    seed_prices: [],
  },

  {
    brand_slug: 'infinix', name: 'Infinix Note 60 Pro', slug: 'infinix-note-60-pro',
    os_type: 'android', os_version: 'Android 16',
    display_size_inches: 6.78, display_type: 'AMOLED', display_resolution: '1208 x 2644', refresh_rate_hz: 144,
    chipset: 'Qualcomm Snapdragon 7s Gen 4', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Dual 50MP OIS + 8MP ultrawide', selfie_camera_mp: 13, has_4k_video: true,
    battery_mah: 6500, charging_speed_w: 90, has_wireless_charging: true,
    weight_grams: 202, has_ip_rating: true, ip_rating: 'IP64',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 3, security_updates_years: 5,
    score_battery: 9, score_camera: 8, score_performance: 8, score_build: 8, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Carlcare service centres nationwide including Lagos, Abuja, Port Harcourt, Kano, and more.',
    is_featured: true, released_year: 2026,
    tags: ['Best Value', 'AMOLED', '144Hz', '5G', 'Fast Charging', 'Wireless Charging', 'NFC', 'JBL', '4K Video', 'Water Resistant'],
    seed_prices: [],
  },

  {
    brand_slug: 'infinix', name: 'Infinix Note 60 Ultra', slug: 'infinix-note-60-ultra',
    os_type: 'android', os_version: 'Android 16',
    display_size_inches: 6.78, display_type: 'AMOLED', display_resolution: '1208 x 2644', refresh_rate_hz: 144,
    chipset: 'Mediatek Dimensity 8400 Ultimate', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 200, camera_setup: 'Triple 200MP + 50MP periscope + 8MP ultrawide', selfie_camera_mp: 32, has_4k_video: true,
    battery_mah: 7000, charging_speed_w: 100, has_wireless_charging: true,
    weight_grams: 220, has_ip_rating: true, ip_rating: 'IP64',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 3, security_updates_years: 5,
    score_battery: 10, score_camera: 10, score_performance: 9, score_build: 9, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Carlcare service centres nationwide including Lagos, Abuja, Port Harcourt, Kano, and more.',
    is_featured: true, released_year: 2026,
    tags: ['Flagship', 'AMOLED', '144Hz', '5G', 'Long Battery', 'Fast Charging', 'Wireless Charging', 'NFC', '4K Video', 'Telephoto', 'Water Resistant'],
    seed_prices: [],
  },

  // --- GT SERIES (Gaming) ---

  {
    brand_slug: 'infinix', name: 'Infinix GT 30 Pro', slug: 'infinix-gt-30-pro',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.78, display_type: 'AMOLED', display_resolution: '1224 x 2720', refresh_rate_hz: 144,
    chipset: 'Mediatek Dimensity 8350 Ultimate', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 108, camera_setup: 'Dual 108MP + 8MP ultrawide', selfie_camera_mp: 13, has_4k_video: true,
    battery_mah: 5500, charging_speed_w: 45, has_wireless_charging: true,
    weight_grams: null, has_ip_rating: true, ip_rating: 'IP64',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 9, score_camera: 8, score_performance: 9, score_build: 8, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Carlcare service centres nationwide including Lagos, Abuja, Port Harcourt, Kano, and more.',
    is_featured: true, released_year: 2025,
    tags: ['Gaming', 'AMOLED', '144Hz', '5G', 'Fast Charging', 'Wireless Charging', 'NFC', '4K Video', 'JBL', 'Water Resistant'],
    seed_prices: [],
  },

  {
    brand_slug: 'infinix', name: 'Infinix GT 20 Pro', slug: 'infinix-gt-20-pro',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.78, display_type: 'AMOLED', display_resolution: '1080 x 2436', refresh_rate_hz: 144,
    chipset: 'Mediatek Dimensity 8200 Ultimate', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 108, camera_setup: 'Triple 108MP OIS + 2MP + macro', selfie_camera_mp: 32, has_4k_video: true,
    battery_mah: 5000, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 194, has_ip_rating: true, ip_rating: 'IP54',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 8, score_performance: 9, score_build: 8, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Infinix has wide service coverage across Nigeria including smaller cities',
    is_featured: true, released_year: 2024,
    tags: ['Gaming', 'AMOLED', '144Hz', '5G', 'Fast Charging', 'NFC', 'Water Resistant', 'JBL', '4K Video'],
    seed_prices: [],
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
    brand_slug: 'infinix', name: 'Infinix Zero Ultra', slug: 'infinix-zero-ultra',
    os_type: 'android', os_version: 'Android 12',
    display_size_inches: 6.8, display_type: 'AMOLED', display_resolution: '1080 x 2400', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 920', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 200, camera_setup: 'Triple 200MP + 12MP + 10MP', selfie_camera_mp: 32, has_4k_video: true,
    battery_mah: 4500, charging_speed_w: 180, has_wireless_charging: false,
    weight_grams: 215, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 7, score_camera: 9, score_performance: 8, score_build: 8, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Infinix has official service centres across Nigeria',
    is_featured: false, released_year: 2022,
    tags: ['200MP Camera', 'Ultra Fast Charging'],
    seed_prices: [],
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
    local_support_quality: 'fair', local_support_note: 'Foldable repair options are limited in Nigeria â€” Carlcare centres handle basic repairs but screen replacements may need to be sent out.',
    is_featured: false, released_year: 2024,
    tags: ['Foldable', 'Flip', 'AMOLED', '120Hz', '5G', 'NFC', 'Fast Charging', '4K Video', 'Selfie'],
    seed_prices: [
      { store: 'jumia', price_ngn: 700000 },
      { store: 'konga', price_ngn: 710000 },
    ],
  },

  // ==========================================================================
  // XIAOMI / REDMI (53 models)
  // ==========================================================================

  // ==========================================================================
  // XIAOMI / REDMI â€” ENTRY, MID & NOTE 12/13 SERIES (16 models) â€” batch 1 of 2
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
    brand_slug: 'xiaomi', name: 'Redmi 13C 5G', slug: 'redmi-13c-5g',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.74, display_type: 'IPS LCD', display_resolution: '720 x 1600', refresh_rate_hz: 90,
    chipset: 'Mediatek Dimensity 6100+', ram_gb: 6, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + auxiliary lens', selfie_camera_mp: 5, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 18, has_wireless_charging: false,
    weight_grams: 192, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 8, score_camera: 5, score_performance: 5, score_build: 5, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair', local_support_note: 'Mi service centres in Lagos and Abuja. Other cities may require third-party repair.',
    is_featured: false, released_year: 2023,
    tags: ['Budget Pick', '5G', 'Long Battery', 'Expandable Storage'],
    seed_prices: [],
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

  {
    brand_slug: 'xiaomi', name: 'Redmi 15C 5G', slug: 'redmi-15c-5g',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.9, display_type: 'IPS LCD', display_resolution: '720 x 1640', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 6300', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + auxiliary lens', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 6000, charging_speed_w: 33, has_wireless_charging: false,
    weight_grams: 212, has_ip_rating: true, ip_rating: 'IP64',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 9, score_camera: 5, score_performance: 6, score_build: 6, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair', local_support_note: 'Mi service centres in Lagos and Abuja. Other cities may require third-party repair.',
    is_featured: false, released_year: 2025,
    tags: ['Budget Pick', '5G', 'Long Battery', '120Hz', 'NFC', 'Water Resistant', 'Expandable Storage'],
    seed_prices: [],
  },

  {
    brand_slug: 'xiaomi', name: 'Redmi 15', slug: 'redmi-15',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.9, display_type: 'IPS LCD', display_resolution: '1080 x 2400', refresh_rate_hz: 144,
    chipset: 'Qualcomm Snapdragon 685', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 108, camera_setup: 'Dual 108MP + auxiliary lens', selfie_camera_mp: 13, has_4k_video: false,
    battery_mah: 7000, charging_speed_w: 33, has_wireless_charging: false,
    weight_grams: 224, has_ip_rating: true, ip_rating: 'IP64',
    has_5g: false, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 10, score_camera: 6, score_performance: 5, score_build: 6, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair', local_support_note: 'Mi service centres in Lagos and Abuja. Other cities may require third-party repair.',
    is_featured: false, released_year: 2025,
    tags: ['Long Battery', '144Hz', 'NFC', 'Water Resistant', 'Expandable Storage'],
    seed_prices: [],
  },

  {
    brand_slug: 'xiaomi', name: 'Redmi 15 5G', slug: 'redmi-15-5g',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.9, display_type: 'IPS LCD', display_resolution: '1080 x 2400', refresh_rate_hz: 144,
    chipset: 'Qualcomm Snapdragon 6s Gen 3', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + auxiliary lens', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 7000, charging_speed_w: 33, has_wireless_charging: false,
    weight_grams: 224, has_ip_rating: true, ip_rating: 'IP64',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 10, score_camera: 5, score_performance: 6, score_build: 6, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair', local_support_note: 'Mi service centres in Lagos and Abuja. Other cities may require third-party repair.',
    is_featured: false, released_year: 2025,
    tags: ['5G', 'Long Battery', '144Hz', 'NFC', 'Water Resistant', 'Expandable Storage'],
    seed_prices: [],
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

  {
    brand_slug: 'xiaomi', name: 'Redmi 13x', slug: 'redmi-13x',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.79, display_type: 'IPS LCD', display_resolution: '1080 x 2460', refresh_rate_hz: 90,
    chipset: 'Mediatek Helio G91 Ultra', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 108, camera_setup: 'Dual 108MP + 2MP macro', selfie_camera_mp: 13, has_4k_video: false,
    battery_mah: 5030, charging_speed_w: 33, has_wireless_charging: false,
    weight_grams: 205, has_ip_rating: true, ip_rating: 'IP53',
    has_5g: false, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 7, score_performance: 6, score_build: 6, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair', local_support_note: 'Mi service centres in Lagos and Abuja. Other cities may require third-party repair.',
    is_featured: false, released_year: 2025,
    tags: ['Budget Pick', 'Long Battery', 'Fast Charging', 'NFC', 'Water Resistant', 'Expandable Storage'],
    seed_prices: [],
  },

  // --- REDMI NOTE 12 SERIES (Midâ€“Premium) ---

  {
    brand_slug: 'xiaomi', name: 'Redmi Note 12', slug: 'redmi-note-12',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.67, display_type: 'AMOLED', display_resolution: '1080 x 2400', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 685', ram_gb: 6, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 8MP + 2MP', selfie_camera_mp: 13, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 33, has_wireless_charging: false,
    weight_grams: 183, has_ip_rating: true, ip_rating: 'IP53',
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
    brand_slug: 'xiaomi', name: 'Redmi Note 12 5G', slug: 'redmi-note-12-5g',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.67, display_type: 'AMOLED', display_resolution: '1080 x 2400', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 4 Gen 1', ram_gb: 6, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 48, camera_setup: 'Triple 48MP + 8MP + 2MP', selfie_camera_mp: 13, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 33, has_wireless_charging: false,
    weight_grams: 188, has_ip_rating: true, ip_rating: 'IP53',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 7, score_performance: 6, score_build: 7, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair', local_support_note: 'Mi service centres in Lagos and Abuja. Other cities may require third-party repair.',
    is_featured: false, released_year: 2023,
    tags: ['AMOLED', '120Hz', '5G', 'Long Battery', 'Fast Charging', 'NFC', 'Water Resistant'],
    seed_prices: [],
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
    brand_slug: 'xiaomi', name: 'Redmi Note 12 Pro 5G', slug: 'redmi-note-12-pro',
    os_type: 'android', os_version: 'Android 12',
    display_size_inches: 6.67, display_type: 'AMOLED', display_resolution: '1080 x 2400', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 1080', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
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
    chipset: 'Qualcomm Snapdragon 685', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 108, camera_setup: 'Triple 108MP + 8MP + 2MP', selfie_camera_mp: 16, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 33, has_wireless_charging: false,
    weight_grams: 188, has_ip_rating: true, ip_rating: 'IP54',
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
    brand_slug: 'xiaomi', name: 'Redmi Note 13 5G', slug: 'redmi-note-13-5g',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.67, display_type: 'AMOLED', display_resolution: '1080 x 2400', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 6080', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 108, camera_setup: 'Triple 108MP + 8MP + 2MP', selfie_camera_mp: 16, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 33, has_wireless_charging: false,
    weight_grams: 174, has_ip_rating: true, ip_rating: 'IP54',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 8, score_performance: 7, score_build: 7, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair', local_support_note: 'Mi service centres in Lagos and Abuja. Other cities may require third-party repair.',
    is_featured: false, released_year: 2024,
    tags: ['AMOLED', '120Hz', '5G', 'Long Battery', 'Fast Charging', 'NFC', 'Water Resistant'],
    seed_prices: [],
  },

  {
    brand_slug: 'xiaomi', name: 'Redmi Note 13 Pro', slug: 'redmi-note-13-pro',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.67, display_type: 'AMOLED', display_resolution: '1080 x 2400', refresh_rate_hz: 120,
    chipset: 'Mediatek Helio G99 Ultra', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 200, camera_setup: 'Triple 200MP + 8MP + 2MP', selfie_camera_mp: 16, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 67, has_wireless_charging: false,
    weight_grams: 188, has_ip_rating: true, ip_rating: 'IP54',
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
    brand_slug: 'xiaomi', name: 'Redmi Note 13 Pro 5G', slug: 'redmi-note-13-pro-5g',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.67, display_type: 'AMOLED', display_resolution: '1220 x 2712', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 7s Gen 2', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 200, camera_setup: 'Triple 200MP + 8MP + 2MP', selfie_camera_mp: 16, has_4k_video: true,
    battery_mah: 5100, charging_speed_w: 67, has_wireless_charging: false,
    weight_grams: 187, has_ip_rating: true, ip_rating: 'IP54',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 3, security_updates_years: 4,
    score_battery: 8, score_camera: 9, score_performance: 8, score_build: 8, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair', local_support_note: 'Mi service centres in Lagos and Abuja. Other cities may require third-party repair.',
    is_featured: true, released_year: 2024,
    tags: ['Best Value', 'AMOLED', '120Hz', '5G', 'Fast Charging', 'NFC', 'Water Resistant', 'Gorilla Glass Victus'],
    seed_prices: [],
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
  // XIAOMI / REDMI â€” NOTE 14/15, POCO X6/X7, XIAOMI FLAGSHIP (10 models) â€” batch 2 of 2
  // Paste after xiaomi-batch1.ts block in seed.ts
  // ==========================================================================

  // --- REDMI NOTE 14 SERIES ---

  {
    brand_slug: 'xiaomi', name: 'Redmi Note 14', slug: 'redmi-note-14',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.67, display_type: 'AMOLED', display_resolution: '1080 x 2400', refresh_rate_hz: 120,
    chipset: 'Mediatek Helio G99 Ultra', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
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
    brand_slug: 'xiaomi', name: 'Redmi Note 14 5G', slug: 'redmi-note-14-5g',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.67, display_type: 'AMOLED', display_resolution: '1080 x 2400', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 7025 Ultra', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 108, camera_setup: 'Triple 108MP + 8MP + 2MP', selfie_camera_mp: 20, has_4k_video: false,
    battery_mah: 5110, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 190, has_ip_rating: true, ip_rating: 'IP64',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 8, score_performance: 7, score_build: 7, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair', local_support_note: 'Mi service centres in Lagos and Abuja. Other cities may require third-party repair.',
    is_featured: false, released_year: 2025,
    tags: ['AMOLED', '120Hz', '5G', 'Long Battery', 'Fast Charging', 'NFC', 'Water Resistant'],
    seed_prices: [],
  },

  {
    brand_slug: 'xiaomi', name: 'Redmi Note 14 Pro', slug: 'redmi-note-14-pro',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.67, display_type: 'AMOLED', display_resolution: '1080 x 2400', refresh_rate_hz: 120,
    chipset: 'Mediatek Helio G100 Ultra', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 200, camera_setup: 'Triple 200MP + 8MP + 2MP', selfie_camera_mp: 20, has_4k_video: false,
    battery_mah: 5500, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 180, has_ip_rating: true, ip_rating: 'IP64',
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
    brand_slug: 'xiaomi', name: 'Redmi Note 14 Pro 5G', slug: 'redmi-note-14-pro-5g',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.67, display_type: 'AMOLED', display_resolution: '1220 x 2712', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 7300 Ultra', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 200, camera_setup: 'Triple 200MP + 8MP + 2MP', selfie_camera_mp: 20, has_4k_video: true,
    battery_mah: 5110, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 190, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 3, security_updates_years: 4,
    score_battery: 8, score_camera: 9, score_performance: 8, score_build: 9, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair', local_support_note: 'Mi service centres in Lagos and Abuja. Other cities may require third-party repair.',
    is_featured: true, released_year: 2025,
    tags: ['Best Value', 'AMOLED', '120Hz', '5G', 'Fast Charging', 'NFC', 'IP68', 'Water Resistant', 'Gorilla Glass Victus 2'],
    seed_prices: [],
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
    brand_slug: 'xiaomi', name: 'Redmi Note 14S', slug: 'redmi-note-14s',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.67, display_type: 'AMOLED', display_resolution: '1080 x 2400', refresh_rate_hz: 120,
    chipset: 'Mediatek Helio G99 Ultra', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 200, camera_setup: 'Triple 200MP + 8MP + 2MP', selfie_camera_mp: 16, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 67, has_wireless_charging: false,
    weight_grams: 179, has_ip_rating: true, ip_rating: 'IP64',
    has_5g: false, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 9, score_performance: 7, score_build: 8, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair', local_support_note: 'Mi service centres in Lagos and Abuja. Other cities may require third-party repair.',
    is_featured: false, released_year: 2025,
    tags: ['AMOLED', '120Hz', 'Fast Charging', 'NFC', 'Water Resistant', 'Expandable Storage'],
    seed_prices: [],
  },

  {
    brand_slug: 'xiaomi', name: 'Redmi Note 15', slug: 'redmi-note-15',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.77, display_type: 'AMOLED', display_resolution: '2392 x 1080', refresh_rate_hz: 120,
    chipset: 'MediaTek Helio G100-Ultra', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 108, camera_setup: 'Dual 108MP + 2MP depth', selfie_camera_mp: 20, has_4k_video: false,
    battery_mah: 6000, charging_speed_w: 33, has_wireless_charging: false,
    weight_grams: 184, has_ip_rating: true, ip_rating: 'IP64',
    has_5g: false, has_nfc: true, has_dual_sim: true,
    android_updates_years: null, security_updates_years: 6,
    score_battery: 10, score_camera: 7, score_performance: 6, score_build: 7, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair', local_support_note: 'Mi service centres in Lagos and Abuja. Other cities may require third-party repair.',
    is_featured: false, released_year: 2026,
    tags: ['Brand New 2026', 'AMOLED', '120Hz', 'Long Battery', 'NFC', 'Water Resistant', 'Expandable Storage'],
    seed_prices: [],
  },
  // ==========================================================================
  // XIAOMI - NOTE 15 FAMILY ADDENDUM
  // Batch 2 already contains Redmi Note 15 (4G). The rows below add the remaining
  // 2026 Note 15 variants still needed in the catalog authority sweep.
  // ==========================================================================

  // --- REDMI NOTE 15 SERIES (new 2026 additions) ---

  {
    // Redmi Note 15 5G - released Jan 6 2026 alongside the 4G Redmi Note 15 above.
    brand_slug: 'xiaomi', name: 'Redmi Note 15 5G', slug: 'redmi-note-15-5g',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.77, display_type: 'AMOLED', display_resolution: '2392 x 1080', refresh_rate_hz: 120,
    chipset: 'Snapdragon 6 Gen 3', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 108, camera_setup: 'Dual 108MP OIS + 8MP ultrawide', selfie_camera_mp: 20, has_4k_video: true,
    battery_mah: 5520, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 178, has_ip_rating: true, ip_rating: 'IP66',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: null, security_updates_years: 6,
    score_battery: 9, score_camera: 8, score_performance: 8, score_build: 8, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair', local_support_note: 'Mi service centres in Lagos and Abuja. Other cities may require third-party repair.',
    is_featured: false, released_year: 2026,
    tags: ['Brand New 2026', 'AMOLED', '120Hz', '5G', 'Fast Charging', 'NFC', 'Water Resistant', 'Expandable Storage'],
    seed_prices: [],
  },

  {
    // Redmi Note 15 Pro 5G â€” released Jan 6, 2026. Dimensity 7400 Ultra, 6580mAh (huge!),
    // Gorilla Glass Victus 2. The 6580mAh battery is exceptional â€” score_battery: 10.
    brand_slug: 'xiaomi', name: 'Redmi Note 15 Pro 5G', slug: 'redmi-note-15-pro-5g',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.83, display_type: 'AMOLED', display_resolution: '2772 x 1280', refresh_rate_hz: 120,
    chipset: 'MediaTek Dimensity 7400-Ultra', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 200, camera_setup: 'Dual 200MP OIS + 8MP ultrawide', selfie_camera_mp: 20, has_4k_video: true,
    battery_mah: 6580, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 210, has_ip_rating: true, ip_rating: 'IP66/IP68/IP69/IP69K',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: null, security_updates_years: 6,
    score_battery: 10, score_camera: 9, score_performance: 9, score_build: 9, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair', local_support_note: 'Mi service centres in Lagos and Abuja. Other cities may require third-party repair.',
    is_featured: false, released_year: 2026,
    tags: ['Brand New 2026', 'AMOLED', '120Hz', '5G', 'Massive Battery', 'Fast Charging', 'NFC', 'Water Resistant', 'Gorilla Glass Victus 2'],
    seed_prices: [],
  },

  {
    brand_slug: 'xiaomi', name: 'Redmi Note 15 Pro', slug: 'redmi-note-15-pro',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.77, display_type: 'AMOLED', display_resolution: '2392 x 1080', refresh_rate_hz: 120,
    chipset: 'MediaTek Helio G200-Ultra', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 200, camera_setup: 'Dual 200MP OIS + 8MP ultrawide', selfie_camera_mp: 32, has_4k_video: false,
    battery_mah: 6500, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 195, has_ip_rating: true, ip_rating: 'IP65',
    has_5g: false, has_nfc: true, has_dual_sim: true,
    android_updates_years: null, security_updates_years: 6,
    score_battery: 10, score_camera: 9, score_performance: 7, score_build: 8, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair', local_support_note: 'Mi service centres in Lagos and Abuja. Other cities may require third-party repair.',
    is_featured: false, released_year: 2026,
    tags: ['Brand New 2026', 'AMOLED', '120Hz', 'Long Battery', 'Fast Charging', 'NFC', 'Water Resistant', 'Expandable Storage'],
    seed_prices: [],
  },
  
  {
    brand_slug: 'xiaomi', name: 'Redmi Note 15 Pro+ 5G', slug: 'redmi-note-15-pro-plus-5g',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.83, display_type: 'AMOLED', display_resolution: '2772 x 1280', refresh_rate_hz: 120,
    chipset: 'Snapdragon 7s Gen 4', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 200, camera_setup: 'Dual 200MP OIS + 8MP ultrawide', selfie_camera_mp: 32, has_4k_video: true,
    battery_mah: 6500, charging_speed_w: 100, has_wireless_charging: false,
    weight_grams: 207, has_ip_rating: true, ip_rating: 'IP66/IP68/IP69/IP69K',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: null, security_updates_years: 6,
    score_battery: 10, score_camera: 9, score_performance: 9, score_build: 9, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair', local_support_note: 'Mi service centres in Lagos and Abuja. Other cities may require third-party repair.',
    is_featured: false, released_year: 2026,
    tags: ['Brand New 2026', 'AMOLED', '120Hz', '5G', 'Massive Battery', 'HyperCharge', 'NFC', 'Water Resistant', 'Gorilla Glass Victus 2'],
    seed_prices: [],
  },
  // --- POCO F SERIES ---

  {
    brand_slug: 'xiaomi', name: 'POCO F6', slug: 'poco-f6',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.67, display_type: 'AMOLED', display_resolution: '1220 x 2712', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 8s Gen 3', ram_gb: 12, storage_gb: 512, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + 8MP ultrawide', selfie_camera_mp: 20, has_4k_video: true,
    battery_mah: 5000, charging_speed_w: 90, has_wireless_charging: false,
    weight_grams: 179, has_ip_rating: true, ip_rating: 'IP64',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 3, security_updates_years: 4,
    score_battery: 8, score_camera: 8, score_performance: 9, score_build: 8, score_value: 9,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair', local_support_note: 'Mi service centres in Lagos and Abuja. Other cities may require third-party repair.',
    is_featured: true, released_year: 2024,
    tags: ['Gaming Pick', 'Best Value', 'AMOLED', '120Hz', '5G', 'Fast Charging', 'NFC', 'Water Resistant'],
    seed_prices: [],
  },

  {
    brand_slug: 'xiaomi', name: 'POCO F6 Pro', slug: 'poco-f6-pro',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.67, display_type: 'AMOLED', display_resolution: '1440 x 3200', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 8 Gen 2', ram_gb: 12, storage_gb: 512, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 8MP ultrawide + 2MP macro', selfie_camera_mp: 16, has_4k_video: true,
    battery_mah: 5000, charging_speed_w: 120, has_wireless_charging: false,
    weight_grams: 209, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 3, security_updates_years: 4,
    score_battery: 8, score_camera: 8, score_performance: 9, score_build: 8, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair', local_support_note: 'Mi service centres in Lagos and Abuja. Other cities may require third-party repair.',
    is_featured: true, released_year: 2024,
    tags: ['Gaming Pick', 'AMOLED', '120Hz', '5G', 'HyperCharge', 'NFC'],
    seed_prices: [],
  },

  {
    brand_slug: 'xiaomi', name: 'POCO F7 Pro', slug: 'poco-f7-pro',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.67, display_type: 'AMOLED', display_resolution: '1440 x 3200', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 8 Gen 3', ram_gb: 12, storage_gb: 512, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + 8MP ultrawide', selfie_camera_mp: 20, has_4k_video: true,
    battery_mah: 6000, charging_speed_w: 90, has_wireless_charging: true,
    weight_grams: 206, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 4, security_updates_years: 5,
    score_battery: 10, score_camera: 8, score_performance: 10, score_build: 9, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair', local_support_note: 'Mi service centres in Lagos and Abuja. Other cities may require third-party repair.',
    is_featured: true, released_year: 2025,
    tags: ['Gaming Pick', 'AMOLED', '120Hz', '5G', 'Massive Battery', 'Fast Charging', 'Wireless Charging', 'NFC', 'IP68'],
    seed_prices: [],
  },

  {
    brand_slug: 'xiaomi', name: 'POCO F7 Ultra', slug: 'poco-f7-ultra',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.67, display_type: 'AMOLED', display_resolution: '1440 x 3200', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 8 Elite', ram_gb: 16, storage_gb: 512, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 50MP telephoto + 32MP ultrawide', selfie_camera_mp: 32, has_4k_video: true,
    battery_mah: 5300, charging_speed_w: 120, has_wireless_charging: true,
    weight_grams: 212, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 4, security_updates_years: 5,
    score_battery: 9, score_camera: 9, score_performance: 10, score_build: 9, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair', local_support_note: 'Mi service centres in Lagos and Abuja. Other cities may require third-party repair.',
    is_featured: true, released_year: 2025,
    tags: ['Gaming Pick', 'Flagship', 'AMOLED', '120Hz', '5G', 'Wireless Charging', 'HyperCharge', 'NFC', 'IP68'],
    seed_prices: [],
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
    brand_slug: 'xiaomi', name: 'Xiaomi 12T', slug: 'xiaomi-12t',
    os_type: 'android', os_version: 'Android 12',
    display_size_inches: 6.67, display_type: 'AMOLED', display_resolution: '1220 x 2712', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 8100 Ultra', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 108, camera_setup: 'Triple 108MP + 8MP ultrawide + 2MP macro', selfie_camera_mp: 20, has_4k_video: true,
    battery_mah: 5000, charging_speed_w: 120, has_wireless_charging: false,
    weight_grams: 202, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 3, security_updates_years: 4,
    score_battery: 8, score_camera: 8, score_performance: 8, score_build: 8, score_value: 7,
    gray_market_risk: 'medium', gray_market_note: 'Not officially sold in Nigeria — most units are grey imports. Buy only from reputable sellers with return policy.',
    local_support_quality: 'fair', local_support_note: 'Mi service centres in Lagos and Abuja handle some repairs, but parts for older flagships may take time.',
    is_featured: false, released_year: 2022,
    tags: ['Flagship', 'AMOLED', '120Hz', '5G', 'Fast Charging', 'NFC'],
    seed_prices: [],
  },

  {
    brand_slug: 'xiaomi', name: 'Xiaomi 12T Pro', slug: 'xiaomi-12t-pro',
    os_type: 'android', os_version: 'Android 12',
    display_size_inches: 6.67, display_type: 'AMOLED', display_resolution: '1220 x 2712', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 8+ Gen 1', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 200, camera_setup: 'Triple 200MP + 8MP ultrawide + 2MP macro', selfie_camera_mp: 20, has_4k_video: true,
    battery_mah: 5000, charging_speed_w: 120, has_wireless_charging: false,
    weight_grams: 205, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 3, security_updates_years: 4,
    score_battery: 8, score_camera: 9, score_performance: 9, score_build: 8, score_value: 7,
    gray_market_risk: 'medium', gray_market_note: 'Not officially sold in Nigeria — most units are grey imports. Buy only from reputable sellers with return policy.',
    local_support_quality: 'fair', local_support_note: 'Mi service centres in Lagos and Abuja handle some repairs, but older flagship parts may take time.',
    is_featured: false, released_year: 2022,
    tags: ['Flagship', '200MP Camera', 'AMOLED', '120Hz', '5G', 'HyperCharge', 'NFC'],
    seed_prices: [],
  },

  {
    brand_slug: 'xiaomi', name: 'Xiaomi 13 Lite', slug: 'xiaomi-13-lite',
    os_type: 'android', os_version: 'Android 12',
    display_size_inches: 6.55, display_type: 'AMOLED', display_resolution: '1080 x 2400', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 7 Gen 1', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 8MP ultrawide + 2MP macro', selfie_camera_mp: 32, has_4k_video: true,
    battery_mah: 4500, charging_speed_w: 67, has_wireless_charging: false,
    weight_grams: 171, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 3, security_updates_years: 4,
    score_battery: 7, score_camera: 8, score_performance: 7, score_build: 8, score_value: 7,
    gray_market_risk: 'medium', gray_market_note: 'Not officially sold in Nigeria — most units are grey imports. Buy only from reputable sellers with return policy.',
    local_support_quality: 'fair', local_support_note: 'Mi service centres in Lagos and Abuja handle some repairs, but thin dual-selfie parts may not be easy to source locally.',
    is_featured: false, released_year: 2023,
    tags: ['Slim Design', 'AMOLED', '120Hz', '5G', 'Fast Charging', 'NFC', 'Selfie Focus'],
    seed_prices: [],
  },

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
    gray_market_risk: 'medium', gray_market_note: 'Not widely stocked locally â€” buy from reputable online retailer. Verify IMEI on imei.info before purchase.',
    local_support_quality: 'fair', local_support_note: 'Mi service centres in Lagos and Abuja handle flagship repairs. Leica camera modules may need to be sent abroad.',
    is_featured: true, released_year: 2024,
    tags: ['Flagship', 'Leica Camera', 'AMOLED', '144Hz', '5G', 'Long Battery', 'NFC', 'IP68', 'Gorilla Glass 5'],
    seed_prices: [
      { store: 'jumia', price_ngn: 720000 },
      { store: 'konga', price_ngn: 731000 },
    ],
  },

  {
    brand_slug: 'xiaomi', name: 'Xiaomi 14T Pro', slug: 'xiaomi-14t-pro',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.67, display_type: 'AMOLED', display_resolution: '1220 x 2712', refresh_rate_hz: 144,
    chipset: 'Mediatek Dimensity 9300+', ram_gb: 12, storage_gb: 512, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 50MP telephoto + 12MP ultrawide (Leica)', selfie_camera_mp: 32, has_4k_video: true,
    battery_mah: 5000, charging_speed_w: 120, has_wireless_charging: true,
    weight_grams: 209, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 4, security_updates_years: 5,
    score_battery: 8, score_camera: 10, score_performance: 10, score_build: 9, score_value: 8,
    gray_market_risk: 'medium', gray_market_note: 'Not widely stocked locally — buy from reputable online retailer and verify IMEI before purchase.',
    local_support_quality: 'fair', local_support_note: 'Mi service centres in Lagos and Abuja handle flagship repairs. Leica camera modules and premium board issues may still need parts ordered in.',
    is_featured: true, released_year: 2024,
    tags: ['Flagship', 'Leica Camera', 'AMOLED', '144Hz', '5G', 'Wireless Charging', 'HyperCharge', 'NFC', 'IP68'],
    seed_prices: [],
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
    gray_market_risk: 'medium', gray_market_note: 'Not officially sold in Nigeria â€” most units are grey imports. Buy only from reputable sellers with a return policy. Check IMEI on imei.info and verify the box is unsealed.',
    local_support_quality: 'fair', local_support_note: 'Mi service centres in Lagos and Abuja handle some repairs. Complex issues (e.g. Leica camera, Snapdragon board) may require sending abroad. Factor this in before buying.',
    is_featured: true, released_year: 2024,
    tags: ['Flagship', 'Leica Camera', 'Compact Flagship', 'AMOLED', '120Hz', '5G', 'Fast Charging', 'Wireless Charging', 'NFC', 'IP68', 'Gorilla Glass Victus'],
    seed_prices: [
      { store: 'jumia', price_ngn: 850000 },
      { store: 'konga', price_ngn: 862000 },
    ],
  },

  {
    brand_slug: 'xiaomi', name: 'Xiaomi 14 Ultra', slug: 'xiaomi-14-ultra',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.73, display_type: 'LTPO AMOLED', display_resolution: '1440 x 3200', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 8 Gen 3', ram_gb: 16, storage_gb: 512, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Quad 50MP main + 50MP ultrawide + 50MP 3.2x telephoto + 50MP 5x telephoto (Leica)', selfie_camera_mp: 32, has_4k_video: true,
    battery_mah: 5000, charging_speed_w: 90, has_wireless_charging: true,
    weight_grams: 220, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 4, security_updates_years: 5,
    score_battery: 8, score_camera: 10, score_performance: 10, score_build: 10, score_value: 7,
    gray_market_risk: 'medium', gray_market_note: 'Not officially sold in Nigeria — most units are grey imports. Buy only from reputable sellers with return policy and verify IMEI before payment.',
    local_support_quality: 'fair', local_support_note: 'Mi service centres in Lagos and Abuja handle some repairs. Leica camera and premium board repairs may still need parts imported or sent abroad.',
    is_featured: true, released_year: 2024,
    tags: ['Flagship', 'Leica Camera', 'LTPO AMOLED', '120Hz', '5G', 'Wireless Charging', 'Fast Charging', 'NFC', 'IP68'],
    seed_prices: [],
  },

  // --- XIAOMI 15 SERIES ---

  {
    // Xiaomi 15 â€” compact 6.36" flagship, Snapdragon 8 Elite, Leica triple camera, 5240mAh, 90W.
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
    gray_market_note: 'Not officially sold in Nigeria â€” grey import only. Check IMEI on imei.info. Confirm box is sealed. Buy from reputable seller with return policy.',
    local_support_quality: 'fair', local_support_note: 'Mi centres in Lagos and Abuja handle some repairs. Leica camera modules and Snapdragon board repairs may need to go abroad. Factor this in before buying.',
    is_featured: true, released_year: 2025,
    tags: ['Flagship', 'Leica Camera', 'Compact Flagship', 'AMOLED', '120Hz', '5G', 'Fast Charging', 'Wireless Charging', 'NFC', 'IP68'],
    seed_prices: [
      { store: 'jumia', price_ngn: 950000 },
      { store: 'konga', price_ngn: 965000 },
    ],
  },

  {
    brand_slug: 'xiaomi', name: 'Xiaomi 15 Ultra', slug: 'xiaomi-15-ultra',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.73, display_type: 'LTPO AMOLED', display_resolution: '1440 x 3200', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 8 Elite', ram_gb: 16, storage_gb: 512, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Quad 50MP main + 50MP ultrawide + 50MP telephoto + 200MP periscope telephoto (Leica)', selfie_camera_mp: 32, has_4k_video: true,
    battery_mah: 5410, charging_speed_w: 90, has_wireless_charging: true,
    weight_grams: 226, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 4, security_updates_years: 5,
    score_battery: 9, score_camera: 10, score_performance: 10, score_build: 10, score_value: 7,
    gray_market_risk: 'medium',
    gray_market_note: 'Not officially sold in Nigeria — grey import only. Check IMEI before paying, confirm sealed box, and buy only where returns are possible.',
    local_support_quality: 'fair', local_support_note: 'Mi centres in Lagos and Abuja can help with some repairs, but Leica camera modules and premium flagship parts may still require overseas sourcing.',
    is_featured: true, released_year: 2025,
    tags: ['Flagship', 'Leica Camera', 'LTPO AMOLED', '120Hz', '5G', 'Wireless Charging', 'Fast Charging', 'NFC', 'IP68'],
    seed_prices: [],
  },

  {
    // Xiaomi 15T â€” Dimensity 8400 Ultra, Leica triple camera, 5500mAh, 67W. Sep 2025.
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
    gray_market_note: 'Not officially sold in Nigeria â€” grey import. Check IMEI on imei.info before buying. Confirm sealed box from reputable retailer.',
    local_support_quality: 'fair', local_support_note: 'Mi centres in Lagos and Abuja. Dimensity 8400 repairs more manageable locally than Snapdragon flagships.',
    is_featured: true, released_year: 2025,
    tags: ['Flagship', 'Leica Camera', 'AMOLED', '144Hz', '5G', 'Long Battery', 'Fast Charging', 'NFC', 'IP68', 'Gorilla Glass 5'],
    seed_prices: [
      { store: 'jumia', price_ngn: 750000 },
      { store: 'konga', price_ngn: 762000 },
    ],
  },

  {
    // Xiaomi 15T Pro â€” Snapdragon 8 Elite, 6000mAh, 120W HyperCharge, Leica triple camera. Sep 2025.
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
    gray_market_note: 'Not officially sold in Nigeria â€” grey import only. Check IMEI on imei.info. Confirm sealed box. Snapdragon 8 Elite board repairs may need to go abroad if something goes wrong.',
    local_support_quality: 'fair', local_support_note: 'Mi centres in Lagos and Abuja. Leica and Snapdragon complex repairs may require sending abroad. Weigh this against the purchase price.',
    is_featured: true, released_year: 2025,
    tags: ['Flagship', 'Leica Camera', 'AMOLED', '144Hz', '5G', 'Massive Battery', 'Fast Charging', 'NFC', 'IP68', 'Gorilla Glass Victus 2'],
    seed_prices: [
      { store: 'jumia', price_ngn: 1000000 },
      { store: 'konga', price_ngn: 1015000 },
    ],
  },

  // ==========================================================================
  // ONEPLUS â€” 2023 TO 2025 (15 models)
  // No official OnePlus store or service centre in Nigeria.
  // All units are grey imports. gray_market_risk = 'medium' across the board.
  // Widely available on Jumia, Konga, Slot. Repairs via third-party technicians.
  // OxygenOS is clean Android â€” strong selling point vs heavily skinned alternatives.
  // ==========================================================================

  // --- 2021 LINEUP ---

  {
    // Pixel 6 - first Tensor Pixel. Still useful for browsing/comparison because it anchors
    // the beginning of the modern Google hardware era now represented in the catalog.
    brand_slug: 'google', name: 'Pixel 6', slug: 'pixel-6',
    os_type: 'android', os_version: 'Android 12',
    display_size_inches: 6.4, display_type: 'OLED', display_resolution: '1080 x 2400', refresh_rate_hz: 90,
    chipset: 'Google Tensor', ram_gb: 8, storage_gb: 128, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + 12MP ultrawide', selfie_camera_mp: 8, has_4k_video: true,
    battery_mah: 4614, charging_speed_w: 21, has_wireless_charging: true,
    weight_grams: 207, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: false,
    android_updates_years: 5, security_updates_years: 5,
    score_battery: 7, score_camera: 8, score_performance: 7, score_build: 8, score_value: 7,
    gray_market_risk: 'medium',
    gray_market_note: 'No official Google retail in Nigeria - grey import. Check IMEI on imei.info before buying and avoid units with unknown repair history.',
    local_support_quality: 'poor',
    local_support_note: 'No authorised Google service centres in Nigeria. Tensor board and display repairs are limited to specialist third-party shops.',
    is_featured: false, released_year: 2021,
    tags: ['Pure Android', 'OLED', '90Hz', '5G', 'Wireless Charging', 'NFC', 'IP68', 'Night Sight'],
    seed_prices: [],
  },

  {
    // Pixel 6 Pro - first Google Tensor Pro flagship with LTPO panel and 4x telephoto.
    brand_slug: 'google', name: 'Pixel 6 Pro', slug: 'pixel-6-pro',
    os_type: 'android', os_version: 'Android 12',
    display_size_inches: 6.7, display_type: 'LTPO OLED', display_resolution: '1440 x 3120', refresh_rate_hz: 120,
    chipset: 'Google Tensor', ram_gb: 12, storage_gb: 128, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 12MP ultrawide + 48MP 4x telephoto', selfie_camera_mp: 11, has_4k_video: true,
    battery_mah: 5003, charging_speed_w: 23, has_wireless_charging: true,
    weight_grams: 210, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: false,
    android_updates_years: 5, security_updates_years: 5,
    score_battery: 8, score_camera: 9, score_performance: 8, score_build: 9, score_value: 7,
    gray_market_risk: 'medium',
    gray_market_note: 'No official Google retail in Nigeria - grey import. Check IMEI on imei.info before buying and only buy from sellers with a clear return path.',
    local_support_quality: 'poor',
    local_support_note: 'No authorised Google service centres in Nigeria. Periscope and Tensor board repairs are specialist third-party work only.',
    is_featured: false, released_year: 2021,
    tags: ['Pure Android', 'LTPO OLED', '120Hz', '5G', 'Wireless Charging', 'NFC', 'IP68', '4x Telephoto', 'Night Sight'],
    seed_prices: [],
  },

  // --- 2022 LINEUP ---

  {
    // Pixel 6a â€” Tensor, compact OLED, official 2022 A-series launch.
    // Kept in DB for browsing/comparison even though newer Pixels outrank it on recency.
    brand_slug: 'google', name: 'Pixel 6a', slug: 'pixel-6a',
    os_type: 'android', os_version: 'Android 12',
    display_size_inches: 6.1, display_type: 'OLED', display_resolution: '1080 x 2400', refresh_rate_hz: 60,
    chipset: 'Google Tensor', ram_gb: 6, storage_gb: 128, has_expandable_storage: false,
    main_camera_mp: 12, camera_setup: 'Dual 12.2MP + 12MP ultrawide', selfie_camera_mp: 8, has_4k_video: true,
    battery_mah: 4410, charging_speed_w: 18, has_wireless_charging: false,
    weight_grams: 178, has_ip_rating: true, ip_rating: 'IP67',
    has_5g: true, has_nfc: true, has_dual_sim: false,
    android_updates_years: 5, security_updates_years: 5,
    score_battery: 7, score_camera: 8, score_performance: 7, score_build: 7, score_value: 7,
    gray_market_risk: 'medium',
    gray_market_note: 'No official Google retail in Nigeria â€” grey import. Check IMEI on imei.info before buying.',
    local_support_quality: 'poor',
    local_support_note: 'No authorised Google service centres in Nigeria. Tensor repairs are limited to specialist third-party shops.',
    is_featured: false, released_year: 2022,
    tags: ['Pure Android', 'OLED', '5G', 'IP67', 'Night Sight'],
    seed_prices: [],
  },
  
  {
    // Pixel 7 â€” Tensor G2, 90Hz compact flagship, official 2022 lineup.
    brand_slug: 'google', name: 'Pixel 7', slug: 'pixel-7',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.3, display_type: 'OLED', display_resolution: '1080 x 2400', refresh_rate_hz: 90,
    chipset: 'Google Tensor G2', ram_gb: 8, storage_gb: 128, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + 12MP ultrawide', selfie_camera_mp: 10, has_4k_video: true,
    battery_mah: 4355, charging_speed_w: 20, has_wireless_charging: true,
    weight_grams: 197, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: false,
    android_updates_years: 5, security_updates_years: 5,
    score_battery: 7, score_camera: 8, score_performance: 8, score_build: 8, score_value: 7,
    gray_market_risk: 'medium',
    gray_market_note: 'No official Google retail in Nigeria â€” grey import. Check IMEI on imei.info before buying.',
    local_support_quality: 'poor',
    local_support_note: 'No authorised Google service centres in Nigeria. Tensor repairs are limited to specialist third-party shops.',
    is_featured: false, released_year: 2022,
    tags: ['Pure Android', 'OLED', '90Hz', '5G', 'Wireless Charging', 'NFC', 'IP68', 'Night Sight'],
    seed_prices: [],
  },
  {
    // Pixel 7 Pro â€” official 2022 Google flagship with 5x telephoto and LTPO display.
    brand_slug: 'google', name: 'Pixel 7 Pro', slug: 'pixel-7-pro',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.7, display_type: 'LTPO OLED', display_resolution: '1440 x 3120', refresh_rate_hz: 120,
    chipset: 'Google Tensor G2', ram_gb: 12, storage_gb: 128, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 12MP ultrawide + 48MP 5x telephoto', selfie_camera_mp: 10, has_4k_video: true,
    battery_mah: 5000, charging_speed_w: 23, has_wireless_charging: true,
    weight_grams: 212, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: false,
    android_updates_years: 5, security_updates_years: 5,
    score_battery: 8, score_camera: 9, score_performance: 8, score_build: 9, score_value: 7,
    gray_market_risk: 'medium',
    gray_market_note: 'No official Google retail in Nigeria â€” grey import. Check IMEI on imei.info before buying.',
    local_support_quality: 'poor',
    local_support_note: 'No authorised Google service centres in Nigeria. Periscope and Tensor repairs are specialist third-party work only.',
    is_featured: false, released_year: 2022,
    tags: ['Pure Android', 'LTPO OLED', '120Hz', '5G', 'Wireless Charging', 'NFC', 'IP68', '5x Telephoto', 'Night Sight'],
    seed_prices: [],
  },

  // --- 2022 LINEUP ---

  {
    // OnePlus 10 Pro — 2022 flagship with Hasselblad cameras, LTPO display, and fast wired + wireless charging.
    brand_slug: 'oneplus', name: 'OnePlus 10 Pro', slug: 'oneplus-10-pro',
    os_type: 'android', os_version: 'Android 12',
    display_size_inches: 6.7, display_type: 'LTPO AMOLED', display_resolution: '1440 x 3216', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 8 Gen 1', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 48, camera_setup: 'Triple 48MP + 50MP ultrawide + 8MP 3.3x telephoto (Hasselblad)', selfie_camera_mp: 32, has_4k_video: true,
    battery_mah: 5000, charging_speed_w: 80, has_wireless_charging: true,
    weight_grams: 201, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 3, security_updates_years: 4,
    score_battery: 8, score_camera: 9, score_performance: 8, score_build: 9, score_value: 7,
    gray_market_risk: 'medium',
    gray_market_note: 'No official OnePlus retail in Nigeria — grey import. Check IMEI on imei.info and buy only from reputable sellers with return policy.',
    local_support_quality: 'poor',
    local_support_note: 'No authorised OnePlus service centres in Nigeria. Hasselblad camera and wireless-charging repairs are specialist third-party work only.',
    is_featured: false, released_year: 2022,
    tags: ['Flagship', 'Hasselblad Camera', 'LTPO AMOLED', '120Hz', '5G', 'Fast Charging', 'Wireless Charging', 'NFC'],
    seed_prices: [],
  },

  {
    // OnePlus 10T — performance-focused 2022 flagship with Snapdragon 8+ Gen 1 and ultra-fast charging.
    brand_slug: 'oneplus', name: 'OnePlus 10T', slug: 'oneplus-10t',
    os_type: 'android', os_version: 'Android 12',
    display_size_inches: 6.7, display_type: 'AMOLED', display_resolution: '1080 x 2412', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 8+ Gen 1', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 8MP ultrawide + 2MP macro', selfie_camera_mp: 16, has_4k_video: true,
    battery_mah: 4800, charging_speed_w: 150, has_wireless_charging: false,
    weight_grams: 204, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 3, security_updates_years: 4,
    score_battery: 8, score_camera: 7, score_performance: 9, score_build: 8, score_value: 7,
    gray_market_risk: 'medium',
    gray_market_note: 'No official OnePlus retail in Nigeria — grey import. Check IMEI on imei.info and buy only from reputable sellers with return policy.',
    local_support_quality: 'poor',
    local_support_note: 'No authorised OnePlus service centres in Nigeria. Third-party repairs available in Lagos and Abuja.',
    is_featured: false, released_year: 2022,
    tags: ['Flagship Performance', 'AMOLED', '120Hz', '5G', 'Fast Charging', 'NFC'],
    seed_prices: [],
  },

  {
    // Nord 2T 5G — 2022 upper-midrange Nord with Dimensity 1300 and 80W charging.
    brand_slug: 'oneplus', name: 'OnePlus Nord 2T 5G', slug: 'oneplus-nord-2t-5g',
    os_type: 'android', os_version: 'Android 12',
    display_size_inches: 6.43, display_type: 'AMOLED', display_resolution: '1080 x 2400', refresh_rate_hz: 90,
    chipset: 'Mediatek Dimensity 1300', ram_gb: 8, storage_gb: 128, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP OIS + 8MP ultrawide + 2MP mono', selfie_camera_mp: 32, has_4k_video: true,
    battery_mah: 4500, charging_speed_w: 80, has_wireless_charging: false,
    weight_grams: 190, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 7, score_camera: 7, score_performance: 7, score_build: 7, score_value: 7,
    gray_market_risk: 'medium',
    gray_market_note: 'No official OnePlus retail in Nigeria — grey import. Check IMEI on imei.info before buying.',
    local_support_quality: 'poor',
    local_support_note: 'No authorised OnePlus service centres in Nigeria. Third-party repairs available in Lagos and Abuja.',
    is_featured: false, released_year: 2022,
    tags: ['AMOLED', '90Hz', '5G', 'Fast Charging', 'NFC', 'OIS'],
    seed_prices: [],
  },

  {
    // Nord CE 2 Lite 5G — mainstream 2022 Nord with 120Hz LCD, expandable storage, and long battery life.
    brand_slug: 'oneplus', name: 'OnePlus Nord CE 2 Lite 5G', slug: 'oneplus-nord-ce-2-lite-5g',
    os_type: 'android', os_version: 'Android 12',
    display_size_inches: 6.59, display_type: 'IPS LCD', display_resolution: '1080 x 2412', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 695 5G', ram_gb: 6, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 64, camera_setup: 'Triple 64MP + 2MP macro + 2MP depth', selfie_camera_mp: 16, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 33, has_wireless_charging: false,
    weight_grams: 195, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 6, score_performance: 6, score_build: 6, score_value: 7,
    gray_market_risk: 'medium',
    gray_market_note: 'No official OnePlus retail in Nigeria — grey import. Check IMEI on imei.info before buying.',
    local_support_quality: 'poor',
    local_support_note: 'No authorised OnePlus service centres in Nigeria. Third-party repairs available in Lagos and Abuja.',
    is_featured: false, released_year: 2022,
    tags: ['Budget Pick', '120Hz', '5G', 'Long Battery', 'Fast Charging', 'Expandable Storage'],
    seed_prices: [],
  },

  // --- 2023 LINEUP ---

  {
    // OnePlus 11 â€” 2023 flagship, Snapdragon 8 Gen 2, Hasselblad triple camera, 100W charging.
    // Still a phenomenal phone 2 years later. No wireless charging â€” notable omission.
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
    gray_market_note: 'No official OnePlus retail in Nigeria â€” grey import. Check IMEI on imei.info. Buy from reputable seller with return policy. No Nigerian warranty.',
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
    // OnePlus 11R â€” Snapdragon 8+ Gen 1, 5000mAh, 100W. India-first mid-flagship.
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
    gray_market_note: 'No official OnePlus retail in Nigeria â€” grey import. Check IMEI on imei.info. Buy from reputable seller.',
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
    // OnePlus Open â€” first OnePlus foldable. Hasselblad triple cameras, 7.82" inner screen.
    // No Open 2 coming â€” the Open remains the only OnePlus foldable. Niche but excellent.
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
    gray_market_note: 'No official OnePlus retail in Nigeria â€” grey import only. Foldable hinge repairs are extremely difficult and expensive locally. Inspect hinge carefully before buying. Check IMEI on imei.info.',
    local_support_quality: 'poor',
    local_support_note: 'No authorised OnePlus service centres in Nigeria. Foldable hinge and inner display repairs are not feasible locally â€” factor this heavily into buying decision.',
    is_featured: false, released_year: 2023,
    tags: ['Foldable', 'Hasselblad Camera', 'LTPO AMOLED', '120Hz', '5G', 'Fast Charging', 'NFC', 'Large Inner Screen'],
    seed_prices: [
      { store: 'jumia', price_ngn: 1300000 },
      { store: 'slot', price_ngn: 1340000 },
    ],
  },

  {
    // Nord CE3 â€” Snapdragon 695, 5000mAh, 67W, 120Hz AMOLED. Budget Nord, good daily driver.
    // Alert Slider removed. Expandable storage present â€” rare for OnePlus.
    brand_slug: 'oneplus', name: 'OnePlus Nord CE3', slug: 'oneplus-nord-ce3',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.7, display_type: 'AMOLED', display_resolution: '1080 x 2412', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 782G', ram_gb: 12, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 8MP ultrawide + 2MP macro', selfie_camera_mp: 16, has_4k_video: true,
    battery_mah: 5000, charging_speed_w: 80, has_wireless_charging: false,
    weight_grams: 184, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 7, score_performance: 7, score_build: 7, score_value: 7,
    gray_market_risk: 'medium',
    gray_market_note: 'No official OnePlus retail in Nigeria â€” grey import. Check IMEI on imei.info.',
    local_support_quality: 'poor',
    local_support_note: 'No authorised OnePlus service centres in Nigeria. Third-party repairs in Lagos and Abuja.',
    is_featured: false, released_year: 2023,
    tags: ['AMOLED', '120Hz', '5G', 'Long Battery', 'Fast Charging', 'NFC', 'Expandable Storage'],
    seed_prices: [
      { store: 'jumia', price_ngn: 330000 },
      { store: 'slot', price_ngn: 340000 },
    ],
  },

  {
    // Nord 3 5G — 2023 Nord flagship-tier midrange with Dimensity 9000 and 80W charging.
    brand_slug: 'oneplus', name: 'OnePlus Nord 3 5G', slug: 'oneplus-nord-3-5g',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.74, display_type: 'AMOLED', display_resolution: '1240 x 2772', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 9000', ram_gb: 16, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP OIS + 8MP ultrawide + 2MP macro', selfie_camera_mp: 16, has_4k_video: true,
    battery_mah: 5000, charging_speed_w: 80, has_wireless_charging: false,
    weight_grams: 194, has_ip_rating: true, ip_rating: 'IP54',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 3, security_updates_years: 4,
    score_battery: 8, score_camera: 7, score_performance: 9, score_build: 8, score_value: 8,
    gray_market_risk: 'medium',
    gray_market_note: 'No official OnePlus retail in Nigeria — grey import. Check IMEI on imei.info before buying.',
    local_support_quality: 'poor',
    local_support_note: 'No authorised OnePlus service centres in Nigeria. Third-party repairs available in Lagos and Abuja.',
    is_featured: false, released_year: 2023,
    tags: ['Best Value', 'AMOLED', '120Hz', '5G', 'Fast Charging', 'NFC', 'OIS', 'IP54'],
    seed_prices: [],
  },

  // --- 2024 LINEUP ---

  {
    // OnePlus 12 â€” Snapdragon 8 Gen 3, Hasselblad triple camera, 5400mAh SiC battery,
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
    gray_market_note: 'No official OnePlus retail in Nigeria â€” grey import. Check IMEI on imei.info. Buy from reputable seller with return policy.',
    local_support_quality: 'poor',
    local_support_note: 'No authorised OnePlus service centres in Nigeria. Hasselblad camera module and periscope telephoto repairs require specialist tools â€” not feasible locally.',
    is_featured: true, released_year: 2024,
    tags: ['Flagship', 'Hasselblad Camera', 'LTPO AMOLED', '120Hz', '5G', 'Long Battery', 'Fast Charging', 'Wireless Charging', 'NFC', 'IP65', 'Gorilla Glass Victus 2'],
    seed_prices: [
      { store: 'jumia', price_ngn: 900000 },
      { store: 'slot', price_ngn: 925000 },
    ],
  },

  {
    // OnePlus 12R â€” Snapdragon 8 Gen 2, 5500mAh, 80W, 6000mAh battery in Nigeria pricing.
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
    gray_market_note: 'No official OnePlus retail in Nigeria â€” grey import. Check IMEI on imei.info.',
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
    // Nord CE4 â€” Snapdragon 7 Gen 3, 5500mAh, 100W, IP54, AMOLED. Excellent mid-ranger.
    // Best charging speed in the Nord CE line. Good value at â‚¦400k.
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
    gray_market_note: 'No official OnePlus retail in Nigeria â€” grey import. Check IMEI on imei.info.',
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
    // Nord 4 â€” Snapdragon 7+ Gen 3, metal unibody (premium feel), 5500mAh, 100W. No expandable storage.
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
    gray_market_note: 'No official OnePlus retail in Nigeria â€” grey import. Check IMEI on imei.info.',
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
    // OnePlus 13 â€” Snapdragon 8 Elite, Hasselblad triple camera, 6000mAh SiC battery,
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
    gray_market_note: 'No official OnePlus retail in Nigeria â€” grey import. Widely available on Jumia and Slot. Check IMEI on imei.info. Buy from reputable seller with return policy.',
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
    // OnePlus 13R â€” Snapdragon 8 Gen 3, 6000mAh, 80W. Launched Jan 2025 alongside OnePlus 13.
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
    gray_market_note: 'No official OnePlus retail in Nigeria â€” grey import. Widely available. Check IMEI on imei.info.',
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
    // OnePlus 13s â€” compact 6.32" flagship, Snapdragon 8 Elite, 5850mAh, 80W. June 2025.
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
    gray_market_note: 'India-market phone â€” grey import to Nigeria. Limited stock. Check IMEI on imei.info. Buy only from reputable seller.',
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
    // OnePlus 15 â€” Snapdragon 8 Elite Gen 5, 7300mAh, 100W wired + 50W wireless. Oct 2025.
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
    gray_market_note: 'No official OnePlus retail in Nigeria â€” grey import. Widely available on Jumia and Slot. Check IMEI on imei.info. Buy from reputable seller with return policy.',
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
    // OnePlus 15R â€” official 2025 performance flagship with Snapdragon 8 Gen 5,
    // 165Hz display, 7400mAh battery, and a simplified dual-camera system.
    brand_slug: 'oneplus', name: 'OnePlus 15R', slug: 'oneplus-15r',
    os_type: 'android', os_version: 'Android 16',
    display_size_inches: 6.83, display_type: 'AMOLED', display_resolution: '1080 x 2400', refresh_rate_hz: 165,
    chipset: 'Qualcomm Snapdragon 8 Gen 5', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Dual 50MP Sony IMX906 OIS + 8MP ultrawide', selfie_camera_mp: 32, has_4k_video: true,
    battery_mah: 7400, charging_speed_w: 80, has_wireless_charging: false,
    weight_grams: 213, has_ip_rating: true, ip_rating: 'IP65',
    has_5g: true, has_nfc: false, has_dual_sim: true,
    android_updates_years: 4, security_updates_years: 5,
    score_battery: 10, score_camera: 8, score_performance: 10, score_build: 8, score_value: 9,
    gray_market_risk: 'medium',
    gray_market_note: 'No official OnePlus retail in Nigeria â€” grey import. Verify IMEI on imei.info and buy only from reputable sellers with return windows, especially because local service support remains weak.',
    local_support_quality: 'poor',
    local_support_note: 'No authorised OnePlus service centres in Nigeria. Third-party repairs available in Lagos and Abuja.',
    is_featured: true, released_year: 2025,
    tags: ['Best Value', 'Flagship Performance', 'AMOLED', '165Hz', '5G', 'Massive Battery', 'Fast Charging', 'Ultrasonic Fingerprint', 'IP65', 'Gorilla Glass 7i'],
    seed_prices: [
      { store: 'jumia', price_ngn: 950000 },
      { store: 'slot', price_ngn: 975000 },
    ],
  },

  {
    // Nord 5 â€” Snapdragon 8s Gen 3, 6800mAh, 80W, 144Hz AMOLED. July 2025.
    // 6800mAh battery is extraordinary for a Nord. Best Nord battery ever.
    // Bypass charging for gaming. No NFC. 4 years of Android updates â€” excellent for Nord.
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
    gray_market_note: 'No official OnePlus retail in Nigeria â€” grey import. Check IMEI on imei.info. Buy from reputable seller.',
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
    // Nord CE5 â€” Dimensity 8350 Apex, 5200mAh, 80W, 120Hz AMOLED. July 2025.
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
    gray_market_note: 'No official OnePlus retail in Nigeria â€” grey import. Check IMEI on imei.info.',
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
  // GOOGLE PIXEL â€” 2023 TO 2026 (15 models)
  // No official Google Store or authorised service centre in Nigeria.
  // All units are grey imports. gray_market_risk = 'medium' across the board.
  // Key Pixel selling points for Nigerian buyers:
  //   - 7 years of updates (Pixel 8 onwards) â€” longest Android update guarantee
  //   - Pure Android / cleanest software experience
  //   - Best-in-class computational photography (Night Sight, Magic Eraser, etc.)
  //   - Gemini AI deeply integrated on-device
  //   - Pixel 10 series: Tensor G5 on TSMC (better thermals than G4 on Samsung)
  // ==========================================================================

  // --- 2023 LINEUP ---

  {
    // Pixel 7a â€” Tensor G2, first 'a' series with wireless charging + 90Hz. Strong camera for price.
    // 2023 model â€” in DB for browsing/comparison, recency tiebreaker will deprioritise in recommendations.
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
    gray_market_note: 'No official Google retail in Nigeria â€” grey import. Check IMEI on imei.info. No physical dual SIM â€” eSIM + physical nano SIM on most variants.',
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
    // Pixel 8 â€” Tensor G3, first Pixel with 7-year update guarantee. Compact 6.2" with 120Hz.
    // Excellent camera, strong AI features. 2023 model â€” in DB, deprioritised vs newer Pixels.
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
    gray_market_note: 'No official Google retail in Nigeria â€” grey import. No physical dual SIM. Check IMEI on imei.info. Buy from reputable seller.',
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
    // Pixel 8 Pro â€” Tensor G3, 6.7" LTPO 1-120Hz, 50MP periscope 5x telephoto, 5050mAh, IP68.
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
    gray_market_note: 'No official Google retail in Nigeria â€” grey import. No physical dual SIM. Check IMEI on imei.info. Buy from reputable seller with return policy.',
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
    // Pixel Fold â€” Google's first foldable. Tensor G2, 7.6" inner screen. Now superseded by 9 Pro Fold.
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
    gray_market_note: 'No official Google retail in Nigeria â€” grey import. Inspect hinge carefully before buying â€” any stiffness or creak is a red flag. Foldable hinge repairs are not feasible locally.',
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
    // Pixel 8a â€” Tensor G3, 120Hz OLED (upgrade over 7a's 90Hz), 4492mAh, IP67.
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
    gray_market_note: 'No official Google retail in Nigeria â€” grey import. No physical dual SIM. Check IMEI on imei.info. Widely available on Jumia and Slot.',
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
    // Pixel 9 â€” Tensor G4, 6.3" OLED, 4700mAh, 27W, IP68. Flat design (no curved edges).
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
    gray_market_note: 'No official Google retail in Nigeria â€” grey import. No physical dual SIM â€” eSIM + physical nano SIM. Check IMEI on imei.info.',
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
    // Pixel 9 Pro â€” Tensor G4, compact 6.3" LTPO, 4870mAh, 5x periscope, IP68.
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
    gray_market_note: 'No official Google retail in Nigeria â€” grey import. No physical dual SIM. Check IMEI on imei.info. Buy from reputable seller with return policy.',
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
    // Pixel 9 Pro XL â€” Same as 9 Pro but 6.8", 5100mAh battery. The big-screen Pro option.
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
    gray_market_note: 'No official Google retail in Nigeria â€” grey import. No physical dual SIM. Check IMEI on imei.info.',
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
    // Pixel 9 Pro Fold â€” Tensor G4, 8" inner LTPO OLED, 5x periscope, IPX8, 4650mAh.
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
    gray_market_note: 'No official Google retail in Nigeria â€” grey import. Inspect hinge carefully before buying â€” any stiffness or creak is a red flag. Only buy from seller who can demonstrate the fold/unfold cycle multiple times.',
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
    // Pixel 9a â€” Tensor G4, 6.3" OLED, 5100mAh (bigger than Pixel 9!), 23W, IP68.
    // Best value Pixel ever â€” flagship AI features at mid-range price.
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
    gray_market_note: 'No official Google retail in Nigeria â€” grey import. No physical dual SIM. Check IMEI on imei.info. Widely available on Jumia and Slot.',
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
    // Pixel 10 â€” official base Pixel 10 with 5x telephoto, Tensor G5, and 12GB RAM.
    brand_slug: 'google', name: 'Pixel 10', slug: 'pixel-10',
    os_type: 'android', os_version: 'Android 16',
    display_size_inches: 6.3, display_type: 'OLED', display_resolution: '1080 x 2424', refresh_rate_hz: 120,
    chipset: 'Google Tensor G5', ram_gb: 12, storage_gb: 128, has_expandable_storage: false,
    main_camera_mp: 48, camera_setup: 'Triple 48MP wide + 13MP ultrawide + 10.8MP 5x telephoto', selfie_camera_mp: 11, has_4k_video: true,
    battery_mah: 4970, charging_speed_w: 30, has_wireless_charging: true,
    weight_grams: 204, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: false,
    android_updates_years: 7, security_updates_years: 7,
    score_battery: 7, score_camera: 9, score_performance: 9, score_build: 9, score_value: 7,
    gray_market_risk: 'medium',
    gray_market_note: 'No official Google retail in Nigeria â€” grey import. No physical dual SIM. Check IMEI on imei.info. Buy from reputable seller.',
    local_support_quality: 'poor',
    local_support_note: 'No authorised Google service centres in Nigeria. Tensor G5 (TSMC) runs cooler than G4 â€” fewer thermal throttling issues in the Nigerian heat.',
    is_featured: true, released_year: 2025,
    tags: ['Pure Android', 'Gemini AI', 'OLED', '120Hz', '5G', 'Wireless Charging', 'NFC', 'IP68', '7 Years Updates', 'Night Sight', 'Gorilla Glass Victus 2', 'PixelSnap', 'Qi2'],
    seed_prices: [
      { store: 'jumia', price_ngn: 980000 },
      { store: 'slot', price_ngn: 1005000 },
    ],
  },

  {
    // Pixel 10 Pro â€” Tensor G5, compact 6.3" LTPO, 4870mAh, 5x periscope, 16GB, Qi2/PixelSnap.
    // 30W wired. 60% faster TPU than G4 â€” best on-device Gemini Nano performance in any Android.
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
    gray_market_note: 'No official Google retail in Nigeria â€” grey import. No physical dual SIM. Check IMEI on imei.info. Buy from reputable seller with return policy.',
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
    // Pixel 10 Pro XL â€” Same as 10 Pro but 6.8", 5200mAh, 45W wired + 25W Qi2 wireless.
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
    gray_market_note: 'No official Google retail in Nigeria â€” grey import. No physical dual SIM. Check IMEI on imei.info. Buy from reputable seller.',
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
    // Pixel 10 Pro Fold â€” Tensor G5, 8" inner LTPO OLED, 5015mAh, IPX8, released Oct 2025.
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
    gray_market_note: 'No official Google retail in Nigeria â€” grey import. Inspect hinge carefully before buying â€” fold and unfold multiple times. Any creak or resistance is a red flag. Foldable repairs are not feasible locally.',
    local_support_quality: 'poor',
    local_support_note: 'No authorised Google service centres in Nigeria. Foldable hinge and inner display repairs cannot be done locally â€” this is a serious risk to factor in before buying.',
    is_featured: false, released_year: 2025,
    tags: ['Foldable', 'Pure Android', 'Gemini AI', 'LTPO OLED', '120Hz', '5G', 'Long Battery', 'Wireless Charging', 'NFC', 'IPX8', '7 Years Updates', '5x Periscope', 'Qi2', 'PixelSnap'],
    seed_prices: [
      { store: 'jumia', price_ngn: 1900000 },
      { store: 'slot', price_ngn: 1950000 },
    ],
  },

  // --- 2026 LINEUP ---

  {
    // Pixel 10a â€” official 2026 A-series model with Tensor G4 and the familiar dual-camera setup.
    brand_slug: 'google', name: 'Pixel 10a', slug: 'pixel-10a',
    os_type: 'android', os_version: 'Android 16',
    display_size_inches: 6.3, display_type: 'OLED', display_resolution: '1080 x 2424', refresh_rate_hz: 120,
    chipset: 'Google Tensor G4', ram_gb: 8, storage_gb: 128, has_expandable_storage: false,
    main_camera_mp: 48, camera_setup: 'Dual 48MP wide + 13MP ultrawide', selfie_camera_mp: 13, has_4k_video: true,
    battery_mah: 5100, charging_speed_w: 23, has_wireless_charging: false,
    weight_grams: 183, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: false,
    android_updates_years: 7, security_updates_years: 7,
    score_battery: 8, score_camera: 8, score_performance: 9, score_build: 8, score_value: 9,
    gray_market_risk: 'medium',
    gray_market_note: 'Released March 5, 2026 â€” just launched. Very limited Nigeria stock and prices still settling. No physical dual SIM. Check IMEI on imei.info. Wait a few weeks before buying for stock to normalise.',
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
  // REALME â€” 2023 TO 2025 (12 models)
  // Realme HAS an official Nigeria website (realme.com/ng) and a support line
  // (08001235234). C Series and Note 50 are officially sold in Nigeria.
  // GT Series phones are grey imports â€” widely available on Jumia and Slot.
  // local_support_quality: 'fair' for C/Note series (official channels exist)
  // local_support_quality: 'poor' for GT series (grey import, no official care)
  // ==========================================================================

  // --- C SERIES (officially sold in Nigeria) ---

  {
    // C53 â€” Unisoc Tiger T612, 5000mAh, 33W, 90Hz. Budget daily driver. Widely available.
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
    // C55 â€” Helio G88, 5000mAh, 33W, 90Hz, Dynamic RAM Expansion.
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
    // C61 â€” Unisoc Tiger T612, 5000mAh, 45W, 90Hz. Note: user reports of overheating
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
    // C75 â€” Helio G92 Max, 6000mAh (!!), 45W, MIL-STD-810H, IP69, ArmorShell glass.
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
    // C71 â€” Unisoc T7250, 6300mAh (largest battery in C series), MIL-STD-810H. Jun 2025.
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
    // Note 50 â€” Unisoc Tiger T612, 5000mAh, IP54, MIL-STD-810H. Budget with water resistance.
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

  // --- GT SERIES (grey imports â€” widely available on Jumia and Slot) ---

  {
    // GT 6 (Global) â€” Snapdragon 8s Gen 3, 5500mAh, 120W, world's brightest display (4500 nits).
    // IP65. Very popular on Jumia Nigeria. Strong gaming + photography phone under â‚¦600k.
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
    gray_market_note: 'Grey import â€” no official Realme GT retail in Nigeria. Check IMEI on imei.info. Widely available on Jumia and Slot. Buy from reputable seller.',
    local_support_quality: 'poor',
    local_support_note: 'Realme C/Note series have official Nigerian support. GT series grey imports do not â€” use third-party repair shops in Lagos and Abuja.',
    is_featured: true, released_year: 2024,
    tags: ['Best Value', 'Gaming Pick', 'AMOLED', '120Hz', '5G', 'Long Battery', 'Fast Charging', 'NFC', 'IP65', 'Brightest Display', 'Gorilla Glass Victus 2'],
    seed_prices: [
      { store: 'jumia', price_ngn: 580000 },
      { store: 'slot', price_ngn: 595000 },
    ],
  },

  {
    // GT Neo 6 (Global) â€” Snapdragon 8s Gen 3, 5500mAh, 100W, 6000 nits display. Jun 2024.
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
    gray_market_note: 'Grey import â€” no official Realme GT retail in Nigeria. Check IMEI on imei.info. Very popular on Jumia â€” buy from top-rated seller with good reviews.',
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
    // GT 7 Pro (Global) â€” Snapdragon 8 Elite, 6500mAh, 120W, 6000 nits AMOLED, IP69. Nov 2024.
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
    gray_market_note: 'Grey import â€” no official Realme GT retail in Nigeria. Check IMEI on imei.info. Buy from reputable seller with return policy. Avoid unusually cheap listings.',
    local_support_quality: 'poor',
    local_support_note: 'GT series grey imports do not have official Nigerian support. Snapdragon 8 Elite board repairs not feasible locally â€” third-party shops handle basic issues only.',
    is_featured: true, released_year: 2024,
    tags: ['Flagship', 'Best Value', 'Gaming Pick', 'AMOLED', '120Hz', '5G', 'Massive Battery', 'Fast Charging', 'NFC', 'IP69', 'Gorilla Glass 7i'],
    seed_prices: [
      { store: 'jumia', price_ngn: 900000 },
      { store: 'slot', price_ngn: 920000 },
    ],
  },

  {
    // GT 7 (Global) â€” Dimensity 9400+, 7200mAh (!), 80W, bypass charging, May 2025.
    // 7200mAh is extraordinary â€” best battery life of any phone at this price bracket.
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
    gray_market_note: 'Grey import â€” no official Realme GT retail in Nigeria. Check IMEI on imei.info. Buy from reputable seller.',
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
    // GT 8 Pro (Global) â€” Snapdragon 8 Elite Gen 5, 7000mAh, 120W, 6000 nits AMOLED. Oct 2025.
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
    gray_market_note: 'Grey import â€” no official Realme GT retail in Nigeria. Check IMEI on imei.info. Limited stock as of March 2026 â€” buy from reputable seller with return policy.',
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
  // OPPO â€” 2022 TO 2025 (33 models)
  // Oppo HAS an official Nigeria website (oppo.com/ng) with support portal.
  // A Series and Reno Series officially sold and supported in Nigeria.
  // Find X series is grey import â€” no official local support.
  // local_support_quality: 'fair' for officially sold models
  // local_support_quality: 'poor' for Find X grey imports
  // Notable Oppo strengths for Nigeria: fast charging (SUPERVOOC), bold selfie cameras,
  // slim designs, ColorOS (polished but heavier than stock Android)
  // ==========================================================================

  // --- A SERIES (officially sold in Nigeria) ---

  {
    // A3x â€” Dimensity 6300, 5100mAh, 45W, MIL-STD-810H, Panda glass. Budget rugged pick.
    // IP54 water resistance. Strong build for the price. Recommended over similarly priced rivals
    // without IP ratings.
    brand_slug: 'oppo', name: 'Oppo A3x', slug: 'oppo-a3x',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.67, display_type: 'IPS LCD', display_resolution: '720 x 1604', refresh_rate_hz: 90,
    chipset: 'Qualcomm Snapdragon 6s 4G Gen1', ram_gb: 4, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 8, camera_setup: 'Single 8MP', selfie_camera_mp: 5, has_4k_video: false,
    battery_mah: 5100, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 186, has_ip_rating: false, ip_rating: null,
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
    // A3 â€” Dimensity 6300, 5100mAh, 45W, MIL-STD-810H, 8GB RAM. Upgrade over A3x.
    // Better RAM and storage, same rugged build. Good everyday phone for students.
    brand_slug: 'oppo', name: 'Oppo A3', slug: 'oppo-a3',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.67, display_type: 'IPS LCD', display_resolution: '720 x 1604', refresh_rate_hz: 90,
    chipset: 'Qualcomm Snapdragon 6s 4G Gen1', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + flicker sensor', selfie_camera_mp: 5, has_4k_video: false,
    battery_mah: 5100, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 186, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: true, has_dual_sim: true,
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
    // A96 - older Nigeria-market mid-range model still listed on OPPO Nigeria support pages.
    brand_slug: 'oppo', name: 'Oppo A96', slug: 'oppo-a96',
    os_type: 'android', os_version: 'Android 11',
    display_size_inches: 6.59, display_type: 'IPS LCD', display_resolution: '2412 x 1080', refresh_rate_hz: 90,
    chipset: 'Qualcomm Snapdragon 680', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + 2MP depth', selfie_camera_mp: 16, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 33, has_wireless_charging: false,
    weight_grams: 191, has_ip_rating: true, ip_rating: 'IPX4',
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 8, score_camera: 5, score_performance: 5, score_build: 6, score_value: 6,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Oppo has official Nigeria presence (oppo.com/ng). Service centres available in Lagos and Abuja.',
    is_featured: false, released_year: 2022,
    tags: ['Budget Pick', '90Hz', 'Long Battery', 'Fast Charging', 'Expandable Storage'],
    seed_prices: [],
  },

  {
    // A78 - AMOLED Oppo budget favorite with 67W charging and NFC.
    brand_slug: 'oppo', name: 'Oppo A78', slug: 'oppo-a78',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.43, display_type: 'AMOLED', display_resolution: '2400 x 1080', refresh_rate_hz: 90,
    chipset: 'Qualcomm Snapdragon 680', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + 2MP depth', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 67, has_wireless_charging: false,
    weight_grams: 180, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 5, score_performance: 5, score_build: 7, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Oppo has official Nigeria presence (oppo.com/ng). Service centres available in Lagos and Abuja.',
    is_featured: false, released_year: 2023,
    tags: ['AMOLED', '90Hz', 'Long Battery', 'Fast Charging', 'NFC', 'Expandable Storage', 'Gorilla Glass 5'],
    seed_prices: [],
  },

  {
    // A77s - Snapdragon 680 refresh of the A77 with more RAM and 90Hz display.
    brand_slug: 'oppo', name: 'Oppo A77s', slug: 'oppo-a77s',
    os_type: 'android', os_version: 'Android 12',
    display_size_inches: 6.56, display_type: 'IPS LCD', display_resolution: '1612 x 720', refresh_rate_hz: 90,
    chipset: 'Qualcomm Snapdragon 680', ram_gb: 8, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + 2MP depth', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 33, has_wireless_charging: false,
    weight_grams: 187, has_ip_rating: true, ip_rating: 'IPX4/IP5X',
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 8, score_camera: 5, score_performance: 5, score_build: 7, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Oppo has official Nigeria presence (oppo.com/ng). Service centres available in Lagos and Abuja.',
    is_featured: false, released_year: 2022,
    tags: ['Budget Pick', '90Hz', 'Long Battery', 'Fast Charging', 'Expandable Storage'],
    seed_prices: [],
  },

  {
    // A77 - entry Oppo daily driver with stereo speakers and 50MP camera.
    brand_slug: 'oppo', name: 'Oppo A77', slug: 'oppo-a77',
    os_type: 'android', os_version: 'Android 12',
    display_size_inches: 6.56, display_type: 'IPS LCD', display_resolution: '1612 x 720', refresh_rate_hz: 60,
    chipset: 'MediaTek Helio G35', ram_gb: 4, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + 2MP depth', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 33, has_wireless_charging: false,
    weight_grams: 187, has_ip_rating: true, ip_rating: 'IPX4/IP5X',
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 8, score_camera: 5, score_performance: 4, score_build: 7, score_value: 6,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Oppo has official Nigeria presence (oppo.com/ng). Service centres available in Lagos and Abuja.',
    is_featured: false, released_year: 2022,
    tags: ['Budget Pick', 'Long Battery', 'Fast Charging', 'Expandable Storage', 'Stereo Speakers'],
    seed_prices: [],
  },

  {
    // A58 - popular 2023 Nigeria-market LCD Oppo with stereo speakers and 33W charging.
    brand_slug: 'oppo', name: 'Oppo A58', slug: 'oppo-a58',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.72, display_type: 'IPS LCD', display_resolution: '2400 x 1080', refresh_rate_hz: 60,
    chipset: 'MediaTek Helio G85', ram_gb: 6, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + 2MP depth', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 33, has_wireless_charging: false,
    weight_grams: 192, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 5, score_performance: 5, score_build: 6, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Oppo has official Nigeria presence (oppo.com/ng). Service centres available in Lagos and Abuja.',
    is_featured: false, released_year: 2023,
    tags: ['Budget Pick', 'Long Battery', 'Fast Charging', 'Expandable Storage', 'Stereo Speakers', 'FHD+'],
    seed_prices: [],
  },

  {
    // A57 - older entry Oppo still officially documented for Nigeria support.
    brand_slug: 'oppo', name: 'Oppo A57', slug: 'oppo-a57',
    os_type: 'android', os_version: 'Android 12',
    display_size_inches: 6.56, display_type: 'IPS LCD', display_resolution: '1612 x 720', refresh_rate_hz: 60,
    chipset: 'MediaTek Helio G35', ram_gb: 4, storage_gb: 64, has_expandable_storage: true,
    main_camera_mp: 13, camera_setup: 'Dual 13MP + 2MP depth', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 33, has_wireless_charging: false,
    weight_grams: 187, has_ip_rating: true, ip_rating: 'IPX4/IP5X',
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 8, score_camera: 4, score_performance: 4, score_build: 6, score_value: 6,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Oppo has official Nigeria presence (oppo.com/ng). Service centres available in Lagos and Abuja.',
    is_featured: false, released_year: 2022,
    tags: ['Budget Pick', 'Long Battery', 'Fast Charging', 'Expandable Storage', 'Stereo Speakers'],
    seed_prices: [],
  },

  {
    // A38 - practical 2023 budget model with Helio G85 and 33W charging.
    brand_slug: 'oppo', name: 'Oppo A38', slug: 'oppo-a38',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.56, display_type: 'IPS LCD', display_resolution: '1612 x 720', refresh_rate_hz: 90,
    chipset: 'MediaTek Helio G85', ram_gb: 4, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + 2MP depth', selfie_camera_mp: 5, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 33, has_wireless_charging: false,
    weight_grams: 190, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 5, score_performance: 5, score_build: 6, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Oppo has official Nigeria presence (oppo.com/ng). Service centres available in Lagos and Abuja.',
    is_featured: false, released_year: 2023,
    tags: ['Budget Pick', '90Hz', 'Long Battery', 'Fast Charging', 'Expandable Storage'],
    seed_prices: [],
  },

  {
    // A18 - low-cost official Oppo with 90Hz display and Helio G85.
    brand_slug: 'oppo', name: 'Oppo A18', slug: 'oppo-a18',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.56, display_type: 'IPS LCD', display_resolution: '1612 x 720', refresh_rate_hz: 90,
    chipset: 'MediaTek Helio G85', ram_gb: 4, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 8, camera_setup: 'Dual 8MP + 2MP depth', selfie_camera_mp: 5, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 10, has_wireless_charging: false,
    weight_grams: 188, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 3, score_performance: 5, score_build: 6, score_value: 6,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Oppo has official Nigeria presence (oppo.com/ng). Service centres available in Lagos and Abuja.',
    is_featured: false, released_year: 2023,
    tags: ['Budget Pick', '90Hz', 'Long Battery', 'Expandable Storage'],
    seed_prices: [],
  },

  {
    // A17 - widely sold older entry Oppo with leather-look back and 50MP main camera.
    brand_slug: 'oppo', name: 'Oppo A17', slug: 'oppo-a17',
    os_type: 'android', os_version: 'Android 12',
    display_size_inches: 6.56, display_type: 'IPS LCD', display_resolution: '1612 x 720', refresh_rate_hz: 60,
    chipset: 'MediaTek Helio G35', ram_gb: 4, storage_gb: 64, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + depth', selfie_camera_mp: 5, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 10, has_wireless_charging: false,
    weight_grams: 189, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 8, score_camera: 4, score_performance: 4, score_build: 6, score_value: 6,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Oppo has official Nigeria presence (oppo.com/ng). Service centres available in Lagos and Abuja.',
    is_featured: false, released_year: 2022,
    tags: ['Budget Pick', 'Long Battery', 'Expandable Storage'],
    seed_prices: [],
  },

  {
    // A17k - stripped-down A17 family variant still on OPPO Nigeria support pages.
    brand_slug: 'oppo', name: 'Oppo A17k', slug: 'oppo-a17k',
    os_type: 'android', os_version: 'Android 12',
    display_size_inches: 6.56, display_type: 'IPS LCD', display_resolution: '1612 x 720', refresh_rate_hz: 60,
    chipset: 'MediaTek Helio G35', ram_gb: 3, storage_gb: 64, has_expandable_storage: true,
    main_camera_mp: 8, camera_setup: 'Single 8MP', selfie_camera_mp: 5, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 10, has_wireless_charging: false,
    weight_grams: 189, has_ip_rating: true, ip_rating: 'IPX4',
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 8, score_camera: 2, score_performance: 4, score_build: 6, score_value: 5,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Oppo has official Nigeria presence (oppo.com/ng). Service centres available in Lagos and Abuja.',
    is_featured: false, released_year: 2022,
    tags: ['Budget Pick', 'Long Battery', 'Expandable Storage', 'Water Resistant'],
    seed_prices: [],
  },

  {
    // A5 - newer big-battery 4G Oppo now listed on OPPO Nigeria alongside A5 Pro.
    brand_slug: 'oppo', name: 'Oppo A5', slug: 'oppo-a5',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.67, display_type: 'IPS LCD', display_resolution: '720 x 1604', refresh_rate_hz: 90,
    chipset: 'Qualcomm Snapdragon 6s 4G Gen1', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + 2MP monochrome', selfie_camera_mp: 5, has_4k_video: false,
    battery_mah: 6000, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 193, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 9, score_camera: 5, score_performance: 5, score_build: 7, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Oppo has official Nigeria presence (oppo.com/ng). Service centres available in Lagos and Abuja.',
    is_featured: false, released_year: 2025,
    tags: ['Budget Pick', '90Hz', 'Massive Battery', 'Fast Charging', 'Expandable Storage'],
    seed_prices: [],
  },

  {
    brand_slug: 'oppo', name: 'Oppo A60', slug: 'oppo-a60',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.67, display_type: 'IPS LCD', display_resolution: '720 x 1604', refresh_rate_hz: 90,
    chipset: 'Qualcomm Snapdragon 680', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + 2MP depth', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 186, has_ip_rating: true, ip_rating: 'IP54',
    has_5g: false, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 5, score_performance: 5, score_build: 7, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Oppo has official Nigeria presence (oppo.com/ng). Service centres available in Lagos and Abuja.',
    is_featured: false, released_year: 2024,
    tags: ['Budget Pick', 'Water Resistant', 'Long Battery', 'Fast Charging', 'Expandable Storage'],
    seed_prices: [],
  },

  {
    // A5 Pro â€” Dimensity 6300, 5800mAh, 45W, IP69, MIL-STD-810H, Gorilla Glass 7i. Feb 2025.
    // IP69 (highest waterproof rating) at this price is exceptional. Best budget rugged Oppo.
    brand_slug: 'oppo', name: 'Oppo A5 Pro', slug: 'oppo-a5-pro',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.67, display_type: 'IPS LCD', display_resolution: '720 x 1604', refresh_rate_hz: 90,
    chipset: 'Qualcomm Snapdragon 6s 4G Gen1', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + 2MP monochrome', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5800, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 194, has_ip_rating: true, ip_rating: 'IP66/IP68/IP69',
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
    // A6 Pro â€” Dimensity 7300 Ultra, 5800mAh, 45W, IP69, MIL-STD-810H, 120Hz AMOLED. Mid 2025.
    // Big jump from A5 Pro â€” AMOLED display and Dimensity 7300 Ultra. IP69 still present.
    // Official Nigeria listing: oppo.com/ng/smartphones/series-a/a6-pro/
    brand_slug: 'oppo', name: 'Oppo A6 Pro', slug: 'oppo-a6-pro',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.57, display_type: 'AMOLED', display_resolution: '1080 x 2372', refresh_rate_hz: 120,
    chipset: 'Mediatek Helio G100', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + 2MP monochrome', selfie_camera_mp: 16, has_4k_video: false,
    battery_mah: 7000, charging_speed_w: 80, has_wireless_charging: false,
    weight_grams: 188, has_ip_rating: true, ip_rating: 'IP66/IP68/IP69',
    has_5g: false, has_nfc: true, has_dual_sim: true,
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
    // A6 Pro 5G â€” Dimensity 7300 Ultra, same as 4G version but adds 5G. Late 2025.
    // Official Nigeria listing: oppo.com/ng/smartphones/series-a/a6-pro-5g/
    brand_slug: 'oppo', name: 'Oppo A6 Pro 5G', slug: 'oppo-a6-pro-5g',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.57, display_type: 'AMOLED', display_resolution: '1080 x 2372', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 6300', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + 2MP monochrome', selfie_camera_mp: 16, has_4k_video: false,
    battery_mah: 6500, charging_speed_w: 80, has_wireless_charging: false,
    weight_grams: 185, has_ip_rating: true, ip_rating: 'IP66/IP68/IP69',
    has_5g: true, has_nfc: true, has_dual_sim: true,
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
    // Reno8 T 5G - official Nigeria Reno model with curved 120Hz OLED and Snapdragon 695.
    brand_slug: 'oppo', name: 'Oppo Reno8 T 5G', slug: 'oppo-reno-8-t-5g',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.7, display_type: 'AMOLED', display_resolution: '2412 x 1080', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 695', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 108, camera_setup: 'Triple 108MP + 2MP depth + 2MP microlens', selfie_camera_mp: 32, has_4k_video: false,
    battery_mah: 4800, charging_speed_w: 67, has_wireless_charging: false,
    weight_grams: 171, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 7, score_camera: 7, score_performance: 6, score_build: 7, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Oppo has official Nigeria presence (oppo.com/ng). Service centres in Lagos and Abuja.',
    is_featured: false, released_year: 2023,
    tags: ['AMOLED', '120Hz', '5G', 'Fast Charging', 'NFC', 'Selfie-Focused', 'Expandable Storage'],
    seed_prices: [],
  },

  {
    // Reno8 T - 4G sibling with Helio G99 and 100MP main camera.
    brand_slug: 'oppo', name: 'Oppo Reno8 T', slug: 'oppo-reno-8-t',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.43, display_type: 'AMOLED', display_resolution: '2400 x 1080', refresh_rate_hz: 90,
    chipset: 'MediaTek Helio G99', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 100, camera_setup: 'Triple 100MP + 2MP microlens + 2MP depth', selfie_camera_mp: 32, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 33, has_wireless_charging: false,
    weight_grams: 180, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 7, score_performance: 6, score_build: 7, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Oppo has official Nigeria presence (oppo.com/ng). Service centres in Lagos and Abuja.',
    is_featured: false, released_year: 2023,
    tags: ['AMOLED', '90Hz', 'Fast Charging', 'NFC', 'Selfie-Focused', 'Expandable Storage'],
    seed_prices: [],
  },

  {
    brand_slug: 'oppo', name: 'Oppo Reno11 5G', slug: 'oppo-reno-11',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.7, display_type: 'AMOLED', display_resolution: '1080 x 2412', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 7050', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP OIS + 8MP ultrawide + 32MP 2x telephoto', selfie_camera_mp: 32, has_4k_video: true,
    battery_mah: 5000, charging_speed_w: 67, has_wireless_charging: false,
    weight_grams: 182, has_ip_rating: true, ip_rating: 'IP65',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 3, security_updates_years: 4,
    score_battery: 8, score_camera: 8, score_performance: 7, score_build: 8, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Oppo has official Nigeria presence (oppo.com/ng). Service centres in Lagos and Abuja.',
    is_featured: false, released_year: 2024,
    tags: ['Camera Phone', 'AMOLED', '120Hz', '5G', 'Fast Charging', 'Telephoto', 'OIS', 'Water Resistant'],
    seed_prices: [],
  },

  {
    brand_slug: 'oppo', name: 'Oppo Reno11 F 5G', slug: 'oppo-reno-11-f-5g',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.7, display_type: 'AMOLED', display_resolution: '1080 x 2412', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 7050', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 64, camera_setup: 'Triple 64MP + 8MP ultrawide + 2MP macro', selfie_camera_mp: 32, has_4k_video: true,
    battery_mah: 5000, charging_speed_w: 67, has_wireless_charging: false,
    weight_grams: 177, has_ip_rating: true, ip_rating: 'IP65',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 3, security_updates_years: 4,
    score_battery: 8, score_camera: 7, score_performance: 7, score_build: 8, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Oppo has official Nigeria presence (oppo.com/ng). Service centres in Lagos and Abuja.',
    is_featured: false, released_year: 2024,
    tags: ['AMOLED', '120Hz', '5G', 'Fast Charging', 'Water Resistant'],
    seed_prices: [],
  },

  {
    // Reno 12 â€” Dimensity 7300 Energy, 5000mAh, 45W, 120Hz AMOLED, IP65. Jun 2024.
    // Slim design (7.6mm), great portrait mode. Popular with social media users.
    brand_slug: 'oppo', name: 'Oppo Reno12 5G', slug: 'oppo-reno-12',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.7, display_type: 'AMOLED', display_resolution: '1080 x 2412', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 7300 Energy', ram_gb: 12, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Triple 50MP OIS + 8MP ultrawide + 2MP macro', selfie_camera_mp: 50, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 177, has_ip_rating: true, ip_rating: 'IP65',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 3, security_updates_years: 4,
    score_battery: 8, score_camera: 7, score_performance: 7, score_build: 8, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Oppo has official Nigeria presence (oppo.com/ng). Service centres in Lagos and Abuja.',
    is_featured: false, released_year: 2024,
    tags: ['AMOLED', '120Hz', '5G', 'Slim Design', 'Long Battery', 'Fast Charging', 'Water Resistant', 'OIS', 'Expandable Storage', 'Gorilla Glass 7i'],
    seed_prices: [
      { store: 'jumia', price_ngn: 370000 },
      { store: 'konga', price_ngn: 377000 },
    ],
  },

  {
    // Reno 12 Pro â€” Dimensity 7300 Energy, 5000mAh, 80W, 120Hz AMOLED, IP65, triple camera.
    // 80W SUPERVOOC is the real differentiator here over base Reno 12. Charges in ~40 mins.
    brand_slug: 'oppo', name: 'Oppo Reno12 Pro 5G', slug: 'oppo-reno-12-pro',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.7, display_type: 'AMOLED', display_resolution: '1080 x 2412', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 7300 Energy', ram_gb: 12, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Triple 50MP OIS + 8MP ultrawide + 50MP 2x telephoto', selfie_camera_mp: 50, has_4k_video: true,
    battery_mah: 5000, charging_speed_w: 80, has_wireless_charging: false,
    weight_grams: 180, has_ip_rating: true, ip_rating: 'IP65',
    has_5g: true, has_nfc: true, has_dual_sim: true,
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
    // Reno12 F 4G - official Nigeria 4G variant that sits below the 5G Reno12 F.
    brand_slug: 'oppo', name: 'Oppo Reno12 F 4G', slug: 'oppo-reno-12f-4g',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.67, display_type: 'AMOLED', display_resolution: '2400 x 1080', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 685', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 8MP ultrawide + 2MP macro', selfie_camera_mp: 32, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 187, has_ip_rating: true, ip_rating: 'IP64',
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 7, score_performance: 6, score_build: 7, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Oppo has official Nigeria presence (oppo.com/ng). Service centres in Lagos and Abuja.',
    is_featured: false, released_year: 2024,
    tags: ['AMOLED', '120Hz', 'Long Battery', 'Fast Charging', 'Water Resistant', 'Expandable Storage'],
    seed_prices: [],
  },

  {
    // Reno 12F â€” Helio G99 Ultra, 5000mAh, 45W, 90Hz AMOLED. Budget Reno entry point.
    // AI retouching selfie features. Good for social media users on a budget.
    brand_slug: 'oppo', name: 'Oppo Reno12 F 5G', slug: 'oppo-reno-12f',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.67, display_type: 'AMOLED', display_resolution: '1080 x 2400', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 6300', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 8MP ultrawide + 2MP macro', selfie_camera_mp: 32, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 187, has_ip_rating: true, ip_rating: 'IP64',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 6, score_performance: 6, score_build: 7, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Oppo has official Nigeria presence (oppo.com/ng). Service centres in Lagos and Abuja.',
    is_featured: false, released_year: 2024,
    tags: ['AMOLED', '120Hz', '5G', 'Long Battery', 'Fast Charging', 'Selfie-Focused', 'Expandable Storage'],
    seed_prices: [
      { store: 'jumia', price_ngn: 260000 },
      { store: 'konga', price_ngn: 265000 },
    ],
  },

  {
    // Reno 13F â€” Snapdragon 6 Gen 1, 5800mAh, 45W, 120Hz AMOLED, IP65. Jan 2025.
    // Step up from 12F â€” better chip, bigger battery, water resistance added.
    brand_slug: 'oppo', name: 'Oppo Reno13 F 5G', slug: 'oppo-reno-13f',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.67, display_type: 'AMOLED', display_resolution: '1080 x 2400', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 6 Gen 1', ram_gb: 12, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Triple 50MP OIS + 8MP ultrawide + 2MP macro', selfie_camera_mp: 32, has_4k_video: false,
    battery_mah: 5800, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 192, has_ip_rating: true, ip_rating: 'IP66/IP68/IP69',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 9, score_camera: 7, score_performance: 7, score_build: 8, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Oppo has official Nigeria presence (oppo.com/ng). Service centres in Lagos and Abuja.',
    is_featured: false, released_year: 2025,
    tags: ['AMOLED', '120Hz', '5G', 'Long Battery', 'Fast Charging', 'Water Resistant', 'OIS', 'Expandable Storage', 'Gorilla Glass 7i'],
    seed_prices: [
      { store: 'jumia', price_ngn: 330000 },
      { store: 'konga', price_ngn: 337000 },
    ],
  },

  {
    // Reno 13 â€” Dimensity 8350, 5600mAh, 80W, 120Hz AMOLED, 7.2mm slim. Nov 2024.
    // Same Dimensity 8350 as Tecno Camon 40 Premier. Flagship-tier chip at mid-range price.
    // Notably slim (7.2mm) for a phone with this battery size.
    brand_slug: 'oppo', name: 'Oppo Reno13 5G', slug: 'oppo-reno-13',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.59, display_type: 'AMOLED', display_resolution: '1080 x 2412', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 8350', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP OIS + 8MP ultrawide + 2MP macro', selfie_camera_mp: 50, has_4k_video: true,
    battery_mah: 5600, charging_speed_w: 80, has_wireless_charging: false,
    weight_grams: 181, has_ip_rating: true, ip_rating: 'IP65',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 3, security_updates_years: 4,
    score_battery: 9, score_camera: 8, score_performance: 9, score_build: 9, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Oppo has official Nigeria presence (oppo.com/ng). Service centres in Lagos and Abuja.',
    is_featured: true, released_year: 2024,
    tags: ['Best Value', 'AMOLED', '120Hz', '5G', 'Slim Design', 'Long Battery', 'Fast Charging', 'Water Resistant', 'OIS', 'Gorilla Glass 7i'],
    seed_prices: [
      { store: 'jumia', price_ngn: 540000 },
      { store: 'konga', price_ngn: 550000 },
    ],
  },

  {
    // Reno 13 Pro â€” Dimensity 8350, 5800mAh, 80W, 6.83" AMOLED, 50W wireless, IP68. Nov 2024.
    // Wireless charging added vs Reno 13. Bigger screen, bigger battery. IP68 upgrade.
    brand_slug: 'oppo', name: 'Oppo Reno13 Pro 5G', slug: 'oppo-reno-13-pro',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.83, display_type: 'AMOLED', display_resolution: '1272 x 2800', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 8350', ram_gb: 16, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP OIS + 8MP ultrawide + 50MP 2x telephoto', selfie_camera_mp: 50, has_4k_video: true,
    battery_mah: 5800, charging_speed_w: 80, has_wireless_charging: true,
    weight_grams: 195, has_ip_rating: true, ip_rating: 'IP66/IP68/IP69',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 3, security_updates_years: 4,
    score_battery: 9, score_camera: 9, score_performance: 9, score_build: 9, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Oppo has official Nigeria presence (oppo.com/ng). Service centres in Lagos and Abuja.',
    is_featured: true, released_year: 2024,
    tags: ['Best Value', 'AMOLED', '120Hz', '5G', 'Long Battery', 'Fast Charging', 'Wireless Charging', 'Water Resistant', 'OIS', 'Telephoto', 'Gorilla Glass 7i'],
    seed_prices: [
      { store: 'jumia', price_ngn: 690000 },
      { store: 'konga', price_ngn: 702000 },
    ],
  },

  {
    // Reno 14 â€” Dimensity 8350, 5800mAh, 80W, 6.59" AMOLED, IP68/IP69. May 2025.
    // Crystal Shield Glass front. IP69 (highest rating) at this price is standout.
    // Official Nigeria listing: oppo.com/ng/smartphones/series-reno/reno14/
    brand_slug: 'oppo', name: 'Oppo Reno14 5G', slug: 'oppo-reno-14',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.59, display_type: 'AMOLED', display_resolution: '1256 x 2760', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 8350', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP OIS + 50MP telephoto + 8MP ultrawide', selfie_camera_mp: 50, has_4k_video: true,
    battery_mah: 6000, charging_speed_w: 80, has_wireless_charging: false,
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
    // Reno 14 Pro â€” Dimensity 8450, 6200mAh, 80W + 50W wireless, IP68/IP69, triple 50MP. May 2025.
    // Crystal Shield Glass + Gorilla Glass 7i. 16GB RAM. 50W wireless charging is rare at this price.
    // Official Nigeria listing: oppo.com/ng/smartphones/series-reno/reno14-pro/ (coming soon)
    brand_slug: 'oppo', name: 'Oppo Reno14 Pro 5G', slug: 'oppo-reno-14-pro',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.83, display_type: 'AMOLED', display_resolution: '1272 x 2800', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 8450', ram_gb: 16, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP OIS + 50MP ultrawide + 50MP 3x telephoto', selfie_camera_mp: 50, has_4k_video: true,
    battery_mah: 6200, charging_speed_w: 80, has_wireless_charging: true,
    weight_grams: 201, has_ip_rating: true, ip_rating: 'IP66/IP68/IP69',
    has_5g: true, has_nfc: true, has_dual_sim: true,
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
    // Reno 14 F 5G â€” Dimensity 7300 Ultra, 5800mAh, 45W, 6.67" AMOLED, 5G, IP65. 2025.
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
    // Find X8 - official 2024 flagship alongside X8 Pro. Smaller body but still an elite Hasselblad camera phone.
    brand_slug: 'oppo', name: 'Oppo Find X8', slug: 'oppo-find-x8',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.59, display_type: 'LTPO AMOLED', display_resolution: '1256 x 2760', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 9400', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP OIS + 50MP ultrawide + 50MP 3x telephoto (Hasselblad)', selfie_camera_mp: 32, has_4k_video: true,
    battery_mah: 5630, charging_speed_w: 80, has_wireless_charging: true,
    weight_grams: 193, has_ip_rating: true, ip_rating: 'IP68/IP69',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 4, security_updates_years: 5,
    score_battery: 9, score_camera: 9, score_performance: 10, score_build: 9, score_value: 8,
    gray_market_risk: 'medium',
    gray_market_note: 'Grey import - Oppo Find X is not officially sold in Nigeria. Check IMEI on imei.info. Buy from reputable seller with return policy.',
    local_support_quality: 'poor',
    local_support_note: 'Find X series grey imports do not have official Nigerian support. Premium camera and board repairs are specialist third-party work only.',
    is_featured: false, released_year: 2024,
    tags: ['Flagship', 'Hasselblad Camera', 'LTPO AMOLED', '120Hz', '5G', 'Fast Charging', 'Wireless Charging', 'NFC', 'IP69', 'Telephoto'],
    seed_prices: [],
  },

  {
    // Find X8 Pro â€” Dimensity 9400, 5910mAh, 80W + 50W wireless, Hasselblad triple 50MP, IP69.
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
    gray_market_note: 'Grey import â€” Oppo Find X is not officially sold in Nigeria. Check IMEI on imei.info. Buy from reputable seller with return policy. Avoid unusually cheap listings.',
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
  // NOKIA â€” 2023 TO 2024 (8 models)
  // ==========================================================================
  // VIVO - 2023 TO 2026 (22 models)
  // vivo was missing entirely from the original Decide seed despite being a
  // major Nigerian-market brand. These authority-audited rows focus on the
  // core Y, V, and X lines carried globally and in vivo Nigeria marketing.
  // Seed prices are intentionally empty until live local availability is
  // confirmed by Jumia/Slot rather than assumed from global launch status.
  // ==========================================================================

  {
    brand_slug: 'vivo', name: 'vivo Y17s', slug: 'vivo-y17s',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.56, display_type: 'LCD', display_resolution: '1612 x 720', refresh_rate_hz: 60,
    chipset: 'MediaTek Helio G85', ram_gb: 6, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + 2MP', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 15, has_wireless_charging: false,
    weight_grams: 186, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: true, has_dual_sim: true,
    android_updates_years: null, security_updates_years: null,
    score_battery: 8, score_camera: 5, score_performance: 4, score_build: 6, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'vivo has official Nigeria presence, but after-sales depth varies by city.',
    is_featured: false, released_year: 2023,
    tags: ['Budget Pick', 'Long Battery', 'Expandable Storage', 'vivo Nigeria'],
    seed_prices: [],
  },

  {
    brand_slug: 'vivo', name: 'vivo Y27', slug: 'vivo-y27',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.64, display_type: 'LCD', display_resolution: '2388 x 1080', refresh_rate_hz: 60,
    chipset: 'MediaTek Helio G85', ram_gb: 6, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + 2MP', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 44, has_wireless_charging: false,
    weight_grams: 190, has_ip_rating: true, ip_rating: 'IP54',
    has_5g: false, has_nfc: true, has_dual_sim: true,
    android_updates_years: null, security_updates_years: null,
    score_battery: 8, score_camera: 5, score_performance: 4, score_build: 6, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'vivo has official Nigeria presence, with better support on mainstream Y-series devices.',
    is_featured: false, released_year: 2023,
    tags: ['Budget Pick', 'Fast Charging', 'Expandable Storage', 'vivo Nigeria'],
    seed_prices: [],
  },

  {
    brand_slug: 'vivo', name: 'vivo V29', slug: 'vivo-v29',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.78, display_type: 'AMOLED', display_resolution: '2800 x 1260', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 778G 5G', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Dual 50MP OIS + 8MP ultrawide', selfie_camera_mp: 50, has_4k_video: true,
    battery_mah: 4600, charging_speed_w: 80, has_wireless_charging: false,
    weight_grams: 186, has_ip_rating: true, ip_rating: 'IP54',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: null, security_updates_years: null,
    score_battery: 7, score_camera: 8, score_performance: 7, score_build: 8, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'V-series is closer to vivo Nigeria mainstream than X-series and is a better local-support bet.',
    is_featured: false, released_year: 2023,
    tags: ['Camera Phone', 'AMOLED', '120Hz', '5G', 'Fast Charging', 'NFC', 'Selfie Focus'],
    seed_prices: [],
  },

  {
    brand_slug: 'vivo', name: 'vivo X90', slug: 'vivo-x90',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.78, display_type: 'AMOLED', display_resolution: '2800 x 1260', refresh_rate_hz: 120,
    chipset: 'MediaTek Dimensity 9200', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 12MP ultrawide + 12MP telephoto', selfie_camera_mp: 32, has_4k_video: true,
    battery_mah: 4810, charging_speed_w: 120, has_wireless_charging: false,
    weight_grams: 200, has_ip_rating: true, ip_rating: 'IP64',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: null, security_updates_years: null,
    score_battery: 8, score_camera: 9, score_performance: 10, score_build: 8, score_value: 7,
    gray_market_risk: 'medium', gray_market_note: 'Official vivo brand presence exists, but X-series flagship availability can still be patchy in Nigeria.',
    local_support_quality: 'fair', local_support_note: 'vivo Nigeria presence helps, but flagship camera-part support is thinner than Y/V-series support.',
    is_featured: false, released_year: 2023,
    tags: ['Flagship', 'ZEISS Camera', 'AMOLED', '120Hz', '5G', 'Fast Charging', 'NFC'],
    seed_prices: [],
  },

  {
    brand_slug: 'vivo', name: 'vivo V30', slug: 'vivo-v30',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.78, display_type: 'AMOLED', display_resolution: '2800 x 1260', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 7 Gen 3', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Dual 50MP OIS + 50MP ultrawide', selfie_camera_mp: 50, has_4k_video: true,
    battery_mah: 5000, charging_speed_w: 80, has_wireless_charging: false,
    weight_grams: 186, has_ip_rating: true, ip_rating: 'IP54',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: null, security_updates_years: null,
    score_battery: 8, score_camera: 8, score_performance: 8, score_build: 8, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'V-series is closer to vivo Nigeria mainstream than X-series and is a better local-support bet.',
    is_featured: false, released_year: 2024,
    tags: ['Camera Phone', 'AMOLED', '120Hz', '5G', 'Fast Charging', 'NFC', 'Selfie Focus'],
    seed_prices: [],
  },

  {
    brand_slug: 'vivo', name: 'vivo Y28', slug: 'vivo-y28',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.68, display_type: 'LCD', display_resolution: '1608 x 720', refresh_rate_hz: 90,
    chipset: 'MediaTek Helio G85', ram_gb: 8, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + 2MP', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 6000, charging_speed_w: 44, has_wireless_charging: false,
    weight_grams: 199, has_ip_rating: true, ip_rating: 'IP64',
    has_5g: false, has_nfc: true, has_dual_sim: true,
    android_updates_years: null, security_updates_years: null,
    score_battery: 9, score_camera: 5, score_performance: 4, score_build: 6, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'vivo Nigeria mainstream budget model with better local fit than grey-import flagships.',
    is_featured: false, released_year: 2024,
    tags: ['Budget Pick', 'Long Battery', 'Fast Charging', 'Expandable Storage', 'vivo Nigeria'],
    seed_prices: [],
  },

  {
    brand_slug: 'vivo', name: 'vivo Y03', slug: 'vivo-y03',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.56, display_type: 'LCD', display_resolution: '1612 x 720', refresh_rate_hz: 90,
    chipset: 'MediaTek Helio G85', ram_gb: 4, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 13, camera_setup: 'Dual 13MP + VGA', selfie_camera_mp: 5, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 15, has_wireless_charging: false,
    weight_grams: 185, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: null, security_updates_years: null,
    score_battery: 8, score_camera: 4, score_performance: 4, score_build: 5, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'vivo Nigeria mainstream budget model with better local fit than grey-import flagships.',
    is_featured: false, released_year: 2024,
    tags: ['Budget Pick', 'Long Battery', 'Expandable Storage', 'vivo Nigeria'],
    seed_prices: [],
  },

  {
    brand_slug: 'vivo', name: 'vivo Y04', slug: 'vivo-y04',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.74, display_type: 'LCD', display_resolution: '1600 x 720', refresh_rate_hz: 90,
    chipset: 'Unisoc T7225', ram_gb: 4, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 13, camera_setup: 'Dual 13MP + 0.08MP', selfie_camera_mp: 5, has_4k_video: false,
    battery_mah: 5500, charging_speed_w: 15, has_wireless_charging: false,
    weight_grams: 199, has_ip_rating: true, ip_rating: 'IP64',
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: null, security_updates_years: null,
    score_battery: 9, score_camera: 3, score_performance: 3, score_build: 5, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Mainstream vivo Y-series stock is a cleaner Nigerian fit than imported flagship-only rows.',
    is_featured: false, released_year: 2025,
    tags: ['Budget Pick', 'Long Battery', 'Expandable Storage', 'Water Resistant', 'vivo Nigeria'],
    seed_prices: [],
  },

  {
    brand_slug: 'vivo', name: 'vivo V40', slug: 'vivo-v40',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.78, display_type: 'AMOLED', display_resolution: '2800 x 1260', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 7 Gen 3', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Dual 50MP OIS + 50MP ultrawide', selfie_camera_mp: 50, has_4k_video: true,
    battery_mah: 5500, charging_speed_w: 80, has_wireless_charging: false,
    weight_grams: 190, has_ip_rating: true, ip_rating: 'IP68/IP69',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: null, security_updates_years: null,
    score_battery: 9, score_camera: 8, score_performance: 8, score_build: 8, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'vivo V-series has stronger local relevance than imported flagship-only lines.',
    is_featured: false, released_year: 2024,
    tags: ['Camera Phone', 'AMOLED', '120Hz', '5G', 'Long Battery', 'Fast Charging', 'IP68'],
    seed_prices: [],
  },

  {
    brand_slug: 'vivo', name: 'vivo V40e', slug: 'vivo-v40e',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.77, display_type: 'AMOLED', display_resolution: '2392 x 1080', refresh_rate_hz: 120,
    chipset: 'MediaTek Dimensity 7300', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Dual 50MP OIS + 8MP ultrawide', selfie_camera_mp: 50, has_4k_video: true,
    battery_mah: 5500, charging_speed_w: 80, has_wireless_charging: false,
    weight_grams: 183, has_ip_rating: true, ip_rating: 'IP64',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: null, security_updates_years: null,
    score_battery: 9, score_camera: 8, score_performance: 7, score_build: 8, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'vivo V-series has stronger local relevance than imported flagship-only lines.',
    is_featured: false, released_year: 2024,
    tags: ['Camera Phone', 'AMOLED', '120Hz', '5G', 'Long Battery', 'Fast Charging', 'OIS'],
    seed_prices: [],
  },

  {
    brand_slug: 'vivo', name: 'vivo Y19s', slug: 'vivo-y19s',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.68, display_type: 'LCD', display_resolution: '1608 x 720', refresh_rate_hz: 90,
    chipset: 'Unisoc T612', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + auxiliary lens', selfie_camera_mp: 5, has_4k_video: false,
    battery_mah: 5500, charging_speed_w: 15, has_wireless_charging: false,
    weight_grams: 198, has_ip_rating: true, ip_rating: 'IP64',
    has_5g: false, has_nfc: true, has_dual_sim: true,
    android_updates_years: null, security_updates_years: null,
    score_battery: 9, score_camera: 4, score_performance: 4, score_build: 6, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Budget vivo models map more naturally to the Nigerian catalogue than the imported flagship lane.',
    is_featured: false, released_year: 2024,
    tags: ['Budget Pick', 'Long Battery', 'Expandable Storage', 'vivo Nigeria'],
    seed_prices: [],
  },

  {
    brand_slug: 'vivo', name: 'vivo Y21d', slug: 'vivo-y21d',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.68, display_type: 'LCD', display_resolution: '1608 x 720', refresh_rate_hz: 90,
    chipset: 'Unisoc T7225', ram_gb: 4, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + 0.08MP', selfie_camera_mp: 5, has_4k_video: false,
    battery_mah: 6500, charging_speed_w: 44, has_wireless_charging: false,
    weight_grams: 209, has_ip_rating: true, ip_rating: 'IP68/IP69/IP69+',
    has_5g: false, has_nfc: true, has_dual_sim: true,
    android_updates_years: null, security_updates_years: null,
    score_battery: 10, score_camera: 4, score_performance: 3, score_build: 7, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'A newer vivo Y-series lane that still fits Decide better than import-only flagship inventory.',
    is_featured: false, released_year: 2025,
    tags: ['Budget Pick', 'Long Battery', 'Fast Charging', 'Water Resistant', 'NFC'],
    seed_prices: [],
  },

  {
    brand_slug: 'vivo', name: 'vivo Y31d', slug: 'vivo-y31d',
    os_type: 'android', os_version: 'Android 16',
    display_size_inches: 6.75, display_type: 'LCD', display_resolution: '1570 x 720', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 6s Gen 2 4G', ram_gb: 6, storage_gb: 128, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + 2MP', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 7200, charging_speed_w: 44, has_wireless_charging: false,
    weight_grams: 219, has_ip_rating: true, ip_rating: 'IP68/IP69/IP69+',
    has_5g: false, has_nfc: true, has_dual_sim: true,
    android_updates_years: null, security_updates_years: null,
    score_battery: 10, score_camera: 5, score_performance: 6, score_build: 8, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'A tougher modern vivo Y-series row with more realistic local relevance than import-only flagship lanes.',
    is_featured: false, released_year: 2026,
    tags: ['Long Battery', '120Hz', 'Fast Charging', 'Water Resistant', 'NFC'],
    seed_prices: [],
  },

  {
    brand_slug: 'vivo', name: 'vivo Y31 5G', slug: 'vivo-y31-5g',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.72, display_type: 'LCD', display_resolution: '2408 x 1080', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 4 Gen 2', ram_gb: 6, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + 0.08MP', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 6500, charging_speed_w: 44, has_wireless_charging: false,
    weight_grams: 209, has_ip_rating: true, ip_rating: 'IP68/IP69/IP69+',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: null, security_updates_years: null,
    score_battery: 10, score_camera: 5, score_performance: 6, score_build: 7, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'This newer 5G vivo Y-series lane is a better Nigerian-market fit than thin import-only flagship rows.',
    is_featured: false, released_year: 2025,
    tags: ['5G', 'Long Battery', 'Fast Charging', '120Hz', 'Water Resistant', 'NFC'],
    seed_prices: [],
  },

  {
    brand_slug: 'vivo', name: 'vivo X100', slug: 'vivo-x100',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.78, display_type: 'AMOLED', display_resolution: '2800 x 1260', refresh_rate_hz: 120,
    chipset: 'MediaTek Dimensity 9300', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 50MP ultrawide + 64MP telephoto', selfie_camera_mp: 32, has_4k_video: true,
    battery_mah: 5000, charging_speed_w: 120, has_wireless_charging: false,
    weight_grams: 206, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: null, security_updates_years: null,
    score_battery: 8, score_camera: 9, score_performance: 10, score_build: 9, score_value: 7,
    gray_market_risk: 'medium', gray_market_note: 'Flagship availability is more import-driven than vivo Y/V series in Nigeria.',
    local_support_quality: 'fair', local_support_note: 'vivo Nigeria brand presence helps, but X-series servicing is still not as dependable as mainstream midrange support.',
    is_featured: false, released_year: 2023,
    tags: ['Flagship', 'ZEISS Camera', 'AMOLED', '120Hz', '5G', 'Fast Charging', 'NFC', 'IP68'],
    seed_prices: [],
  },

  {
    brand_slug: 'vivo', name: 'vivo X100 Pro', slug: 'vivo-x100-pro',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.78, display_type: 'AMOLED', display_resolution: '2800 x 1260', refresh_rate_hz: 120,
    chipset: 'MediaTek Dimensity 9300', ram_gb: 16, storage_gb: 512, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 50MP ultrawide + 50MP 4.3x telephoto', selfie_camera_mp: 32, has_4k_video: true,
    battery_mah: 5400, charging_speed_w: 100, has_wireless_charging: true,
    weight_grams: 225, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: null, security_updates_years: null,
    score_battery: 9, score_camera: 10, score_performance: 10, score_build: 9, score_value: 7,
    gray_market_risk: 'medium', gray_market_note: 'Official vivo brand presence exists, but top-end X-series supply and repair confidence are still thinner than mass-market models.',
    local_support_quality: 'fair', local_support_note: 'vivo Nigeria presence helps, but flagship ZEISS-camera support remains more fragile than mainstream vivo coverage.',
    is_featured: false, released_year: 2023,
    tags: ['Flagship', 'ZEISS Camera', 'AMOLED', '120Hz', '5G', 'Wireless Charging', 'NFC', 'IP68', 'Telephoto'],
    seed_prices: [],
  },

  {
    brand_slug: 'vivo', name: 'vivo X200', slug: 'vivo-x200',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.67, display_type: 'AMOLED', display_resolution: '2800 x 1260', refresh_rate_hz: 120,
    chipset: 'MediaTek Dimensity 9400', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 50MP ultrawide + 50MP telephoto', selfie_camera_mp: 32, has_4k_video: true,
    battery_mah: 5800, charging_speed_w: 90, has_wireless_charging: false,
    weight_grams: 197, has_ip_rating: true, ip_rating: 'IP68/IP69',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: null, security_updates_years: null,
    score_battery: 9, score_camera: 9, score_performance: 10, score_build: 9, score_value: 7,
    gray_market_risk: 'medium', gray_market_note: 'Flagship availability is more import-driven than vivo Y/V series in Nigeria.',
    local_support_quality: 'fair', local_support_note: 'vivo Nigeria brand presence helps, but X-series servicing is still not as dependable as mainstream midrange support.',
    is_featured: false, released_year: 2024,
    tags: ['Flagship', 'ZEISS Camera', 'AMOLED', '120Hz', '5G', 'Fast Charging', 'NFC', 'IP68'],
    seed_prices: [],
  },

  {
    brand_slug: 'vivo', name: 'vivo X200 Pro', slug: 'vivo-x200-pro',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.78, display_type: 'AMOLED', display_resolution: '2800 x 1260', refresh_rate_hz: 120,
    chipset: 'MediaTek Dimensity 9400', ram_gb: 16, storage_gb: 512, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 50MP ultrawide + 200MP telephoto', selfie_camera_mp: 32, has_4k_video: true,
    battery_mah: 6000, charging_speed_w: 90, has_wireless_charging: true,
    weight_grams: 223, has_ip_rating: true, ip_rating: 'IP68/IP69',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: null, security_updates_years: null,
    score_battery: 10, score_camera: 10, score_performance: 10, score_build: 9, score_value: 7,
    gray_market_risk: 'medium', gray_market_note: 'Official vivo brand presence exists, but top-end X-series supply and repair confidence are still thinner than mass-market models.',
    local_support_quality: 'fair', local_support_note: 'vivo Nigeria presence helps, but flagship ZEISS-camera support remains more fragile than mainstream vivo coverage.',
    is_featured: false, released_year: 2024,
    tags: ['Flagship', 'ZEISS Camera', 'AMOLED', '120Hz', '5G', 'Best Battery', 'NFC', 'IP68', '200MP Telephoto'],
    seed_prices: [],
  },

  {
    brand_slug: 'vivo', name: 'vivo V50 Lite', slug: 'vivo-v50-lite',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.77, display_type: 'AMOLED', display_resolution: '2392 x 1080', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 685', ram_gb: 8, storage_gb: 128, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + 2MP', selfie_camera_mp: 32, has_4k_video: false,
    battery_mah: 6500, charging_speed_w: 90, has_wireless_charging: false,
    weight_grams: 196, has_ip_rating: true, ip_rating: 'IP65',
    has_5g: false, has_nfc: true, has_dual_sim: true,
    android_updates_years: null, security_updates_years: null,
    score_battery: 10, score_camera: 6, score_performance: 5, score_build: 7, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'A mainstream vivo lane with stronger Nigerian fit than imported flagships.',
    is_featured: false, released_year: 2025,
    tags: ['Long Battery', 'Fast Charging', 'AMOLED', '120Hz', 'vivo Nigeria'],
    seed_prices: [],
  },

  {
    brand_slug: 'vivo', name: 'vivo V50', slug: 'vivo-v50',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.77, display_type: 'AMOLED', display_resolution: '2392 x 1080', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 7 Gen 3', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Dual 50MP OIS + 50MP ultrawide', selfie_camera_mp: 50, has_4k_video: true,
    battery_mah: 6000, charging_speed_w: 90, has_wireless_charging: false,
    weight_grams: 194, has_ip_rating: true, ip_rating: 'IP68/IP69',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: null, security_updates_years: null,
    score_battery: 10, score_camera: 8, score_performance: 8, score_build: 8, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Current V-series is one of the clearest long-term fits for Decide among vivo phones in Nigeria.',
    is_featured: false, released_year: 2025,
    tags: ['Camera Phone', 'AMOLED', '120Hz', '5G', 'Best Battery', 'Fast Charging', 'NFC', 'IP68'],
    seed_prices: [],
  },

  {
    brand_slug: 'vivo', name: 'vivo V60 Lite', slug: 'vivo-v60-lite',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.77, display_type: 'AMOLED', display_resolution: '2392 x 1080', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 685', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + 8MP ultrawide', selfie_camera_mp: 32, has_4k_video: false,
    battery_mah: 6500, charging_speed_w: 90, has_wireless_charging: false,
    weight_grams: 194, has_ip_rating: true, ip_rating: 'IP65',
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: null, security_updates_years: null,
    score_battery: 10, score_camera: 6, score_performance: 5, score_build: 7, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Current V-series remains one of the clearest long-term vivo fits for Decide in Nigeria.',
    is_featured: false, released_year: 2025,
    tags: ['AMOLED', '120Hz', 'Long Battery', 'Fast Charging', 'Camera Phone'],
    seed_prices: [],
  },

  {
    brand_slug: 'vivo', name: 'vivo V70', slug: 'vivo-v70',
    os_type: 'android', os_version: 'Android 16',
    display_size_inches: 6.59, display_type: 'AMOLED', display_resolution: '2750 x 1260', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 7 Gen 4', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP OIS + 50MP telephoto + 8MP ultrawide', selfie_camera_mp: 50, has_4k_video: true,
    battery_mah: 6500, charging_speed_w: 90, has_wireless_charging: false,
    weight_grams: 194, has_ip_rating: true, ip_rating: 'IP68/IP69',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 4, security_updates_years: 6,
    score_battery: 10, score_camera: 9, score_performance: 8, score_build: 9, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Current V-series is one of the strongest mainstream vivo lanes for Decide to carry forward in Nigeria.',
    is_featured: false, released_year: 2026,
    tags: ['Camera Phone', 'AMOLED', '120Hz', '5G', 'Best Battery', 'Fast Charging', 'NFC', 'IP68', 'Telephoto'],
    seed_prices: [],
  },
  // ==========================================================================
  // Nokia phones in Nigeria are sold under the Nokia brand (HMD Global/HMD).
  // Available on Jumia, Slot, Konga, and JustFones Nigeria.
  // Key Nokia differentiators: pure Android (zero bloatware), monthly security
  // updates for up to 4 years, QuickFix repairability (iFixit partnership on
  // G22/G42 â€” user-replaceable screen, battery, charging port at home).
  // No flagship play â€” Nokia is strictly budget to rugged mid-range.
  // local_support_quality: 'fair' â€” widely sold via Slot branches nationwide.
  // ==========================================================================

  {
    // C22 â€” Unisoc SC9863A, 5000mAh, 10W, 90Hz, 2 years security updates.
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
    // C32 â€” Unisoc SC9863A1, 5000mAh, 10W, 90Hz, premium glass back despite budget price.
    // Upgrade over C22 â€” glass back, slightly better chip. Still very entry level.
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
    // G22 â€” Unisoc T606, 5050mAh, 20W, 90Hz, QuickFix repairability.
    // User-replaceable screen, battery, and charging port â€” buy iFixit parts online.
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
    // G42 5G â€” Snapdragon 480+ 5G, 5000mAh, 20W, 90Hz, QuickFix repairability.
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
    // G21 â€” 2022 battery-first Nokia budget phone with 90Hz LCD and long support for its class.
    brand_slug: 'nokia', name: 'Nokia G21', slug: 'nokia-g21',
    os_type: 'android', os_version: 'Android 11',
    display_size_inches: 6.5, display_type: 'IPS LCD', display_resolution: '720 x 1600', refresh_rate_hz: 90,
    chipset: 'Unisoc T606', ram_gb: 4, storage_gb: 64, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 2MP macro + 2MP depth', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5050, charging_speed_w: 18, has_wireless_charging: false,
    weight_grams: 190, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 9, score_camera: 5, score_performance: 4, score_build: 6, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Official HMD lineup model. Live local availability should be validated by current Jumia/Slot scraping rather than assumed.',
    is_featured: false, released_year: 2022,
    tags: ['Budget Pick', 'Pure Android', 'Long Battery', 'Expandable Storage', '3 Years Security Updates'],
    seed_prices: [],
  },

  {
    // XR21 â€” rugged 2023 Nokia flagship with Snapdragon 695 5G,
    // 120Hz display, and official IP68/IP69K durability.
    brand_slug: 'nokia', name: 'Nokia XR21', slug: 'nokia-xr21',
    os_type: 'android', os_version: 'Android 12',
    display_size_inches: 6.49, display_type: 'IPS LCD', display_resolution: '1080 x 2400', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 695 5G', ram_gb: 6, storage_gb: 128, has_expandable_storage: false,
    main_camera_mp: 64, camera_setup: 'Dual 64MP + 8MP ultrawide', selfie_camera_mp: 16, has_4k_video: false,
    battery_mah: 4800, charging_speed_w: 33, has_wireless_charging: false,
    weight_grams: 231, has_ip_rating: true, ip_rating: 'IP68/IP69K',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 3, security_updates_years: 5,
    score_battery: 7, score_camera: 6, score_performance: 6, score_build: 10, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Nokia phones sold via Slot nationwide. XR21 designed for harsh conditions â€” rugged enough that repair rarely needed.',
    is_featured: true, released_year: 2023,
    tags: ['Rugged', 'IP69K', 'MIL-STD-810H', 'Pure Android', '5G', 'NFC', 'Long Battery', 'Fast Charging', 'Gorilla Glass Victus', '5 Years Security Updates', 'Monthly Security Updates'],
    seed_prices: [
      { store: 'jumia', price_ngn: 430000 },
      { store: 'slot', price_ngn: 440000 },
    ],
  },

  {
    // G11 Plus â€” 2022/2023 practical Nokia budget model with 90Hz LCD and clean Android.
    brand_slug: 'nokia', name: 'Nokia G11 Plus', slug: 'nokia-g11-plus',
    os_type: 'android', os_version: 'Android 12',
    display_size_inches: 6.52, display_type: 'IPS LCD', display_resolution: '720 x 1600', refresh_rate_hz: 90,
    chipset: 'Unisoc T606', ram_gb: 4, storage_gb: 64, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + 2MP depth', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 10, has_wireless_charging: false,
    weight_grams: 192, has_ip_rating: true, ip_rating: 'IP52',
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 9, score_camera: 5, score_performance: 4, score_build: 6, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Nokia phones sold via Slot nationwide. Clean Android and a support window that still compares well at this budget tier.',
    is_featured: false, released_year: 2022,
    tags: ['Budget Pick', 'Pure Android', 'Long Battery', 'Expandable Storage', '3 Years Security Updates'],
    seed_prices: [],
  },

  {
    // G60 5G â€” 2022 Nokia upper-budget 5G model with 120Hz LCD, NFC, and clean Android.
    brand_slug: 'nokia', name: 'Nokia G60 5G', slug: 'nokia-g60-5g',
    os_type: 'android', os_version: 'Android 12',
    display_size_inches: 6.58, display_type: 'IPS LCD', display_resolution: '1080 x 2400', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 695 5G', ram_gb: 4, storage_gb: 128, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP + 5MP ultrawide + 2MP depth', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 4500, charging_speed_w: 20, has_wireless_charging: false,
    weight_grams: 190, has_ip_rating: true, ip_rating: 'IP52',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 3, security_updates_years: 3,
    score_battery: 7, score_camera: 6, score_performance: 6, score_build: 7, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Nokia phones sold via Slot nationwide. Pure Android with no bloatware and a longer support window than most budget rivals.',
    is_featured: false, released_year: 2022,
    tags: ['Pure Android', '5G', '120Hz', 'NFC', 'Gorilla Glass 5', '3 Years Security Updates'],
    seed_prices: [],
  },

  {
    // C31 â€” official 2022 large-screen Nokia entry phone with 3-day battery positioning.
    brand_slug: 'nokia', name: 'Nokia C31', slug: 'nokia-c31',
    os_type: 'android', os_version: 'Android 12',
    display_size_inches: 6.75, display_type: 'IPS LCD', display_resolution: '720 x 1600', refresh_rate_hz: 60,
    chipset: 'Octa Core (4x Cortex-A55 1.6GHz + 4x Cortex-A53 1.2GHz)', ram_gb: 3, storage_gb: 32, has_expandable_storage: true,
    main_camera_mp: 13, camera_setup: 'Triple 13MP + 2MP depth + 2MP macro', selfie_camera_mp: 5, has_4k_video: false,
    battery_mah: 5050, charging_speed_w: 10, has_wireless_charging: false,
    weight_grams: 200, has_ip_rating: true, ip_rating: 'IP52',
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 8, score_camera: 4, score_performance: 3, score_build: 5, score_value: 6,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Official HMD lineup model. Live Nigerian availability should be decided by Jumia and Slot scraping rather than assumed manually.',
    is_featured: false, released_year: 2022,
    tags: ['Budget Pick', 'Pure Android', 'Large Screen', 'Long Battery', 'Expandable Storage'],
    seed_prices: [],
  },

  {
    // G11 â€” official 2022 Nokia budget model with 90Hz LCD and long security support for its tier.
    brand_slug: 'nokia', name: 'Nokia G11', slug: 'nokia-g11',
    os_type: 'android', os_version: 'Android 11',
    display_size_inches: 6.5, display_type: 'IPS LCD', display_resolution: '720 x 1600', refresh_rate_hz: 90,
    chipset: 'Unisoc T606', ram_gb: 4, storage_gb: 64, has_expandable_storage: true,
    main_camera_mp: 13, camera_setup: 'Triple 13MP + 2MP macro + 2MP depth', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5050, charging_speed_w: 18, has_wireless_charging: false,
    weight_grams: 189, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 9, score_camera: 4, score_performance: 4, score_build: 6, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Official HMD lineup model. Live Nigerian availability should be decided by Jumia and Slot scraping rather than assumed manually.',
    is_featured: false, released_year: 2022,
    tags: ['Budget Pick', 'Pure Android', '90Hz', 'Long Battery', 'Expandable Storage', '3 Years Security Updates'],
    seed_prices: [],
  },

  {
    // X30 5G â€” official 2022 Nokia premium mid-range model with AMOLED, OIS, NFC, and eSIM.
    brand_slug: 'nokia', name: 'Nokia X30 5G', slug: 'nokia-x30-5g',
    os_type: 'android', os_version: 'Android 12',
    display_size_inches: 6.43, display_type: 'AMOLED', display_resolution: '1080 x 2400', refresh_rate_hz: 90,
    chipset: 'Qualcomm Snapdragon 695 5G', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Dual 50MP OIS + 13MP ultrawide', selfie_camera_mp: 16, has_4k_video: false,
    battery_mah: 4200, charging_speed_w: 33, has_wireless_charging: false,
    weight_grams: 185, has_ip_rating: true, ip_rating: 'IP67',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 3, security_updates_years: 3,
    score_battery: 7, score_camera: 7, score_performance: 6, score_build: 8, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Official HMD lineup model. Live Nigerian availability should be decided by Jumia and Slot scraping rather than assumed manually.',
    is_featured: false, released_year: 2022,
    tags: ['AMOLED', '5G', 'OIS', 'NFC', 'eSIM', 'IP67', 'Gorilla Glass Victus', '3 Years Security Updates'],
    seed_prices: [],
  },

  // ==========================================================================
  // ITEL â€” 2023 TO 2025 (11 models)
  // Itel is a Transsion brand (same parent as Tecno and Infinix).
  // Carlcare service centres nationwide â€” same as Tecno and Infinix.
  // Itel's position: most affordable smartphones in Nigeria. Their USP is:
  //   - Cheapest entry price in the market
  //   - Large batteries even at entry level
  //   - IP ratings (IP54/IP64) on budget phones â€” differentiator vs price
  //   - Carlcare warranty and service nationwide
  // local_support_quality: 'good' â€” Carlcare nationwide (same as Tecno/Infinix)
  // ==========================================================================

  {
    // A70 â€” Unisoc T603, 5000mAh, 10W, 90Hz. Entry level 2023. Widely available.
    // At â‚¦70k it's one of the cheapest working smartphones in Nigeria.
    brand_slug: 'itel', name: 'Itel A70', slug: 'itel-a70',
    os_type: 'android', os_version: 'Android 13 Go',
    display_size_inches: 6.6, display_type: 'IPS LCD', display_resolution: '720 x 1612', refresh_rate_hz: 60,
    chipset: 'Unisoc T603', ram_gb: 3, storage_gb: 64, has_expandable_storage: true,
    main_camera_mp: 13, camera_setup: 'Dual 13MP AI', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 10, has_wireless_charging: false,
    weight_grams: 183, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 8, score_camera: 3, score_performance: 2, score_build: 4, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good',
    local_support_note: 'Carlcare service centres nationwide including Lagos, Abuja, Port Harcourt, Kano, and more. Same support network as Tecno and Infinix.',
    is_featured: false, released_year: 2023,
    tags: ['Budget Pick', 'Long Battery', 'Cheapest', 'Android Go', 'Expandable Storage'],
    seed_prices: [
      { store: 'jumia', price_ngn: 70000 },
      { store: 'konga', price_ngn: 72000 },
    ],
  },

  {
    // S24 â€” Unisoc T616, 5000mAh, 33W, 108MP camera (!), 6.78" FHD+ AMOLED. Mar 2024.
    // 108MP at â‚¦150k is remarkable. First AMOLED + 108MP combo in Itel's history.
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
    // A80 â€” Unisoc T603, 5000mAh, 10W, 120Hz IPS LCD, IP54, 50MP. Sep 2024.
    // IP54 water resistance at â‚¦90k. Strong daily driver for first-time smartphone buyers.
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
    // A90 â€” Unisoc T7100, 5000mAh, 18W, 90Hz, IP54, Aivana 2.0 AI assistant. Apr 2025.
    // Designed for durability â€” used by Peller (social media star) as brand ambassador.
    // Aivana 2.0 reads documents aloud, translates text, helps with WhatsApp calls.
    brand_slug: 'itel', name: 'Itel A90', slug: 'itel-a90',
    os_type: 'android', os_version: 'Android 14 Go',
    display_size_inches: 6.6, display_type: 'IPS LCD', display_resolution: '720 x 1612', refresh_rate_hz: 90,
    chipset: 'Unisoc T7100', ram_gb: 4, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 13, camera_setup: 'Single 13MP', selfie_camera_mp: 5, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 15, has_wireless_charging: false,
    weight_grams: 185, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 8, score_camera: 3, score_performance: 4, score_build: 5, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good',
    local_support_note: 'Carlcare service centres nationwide.',
    is_featured: false, released_year: 2025,
    tags: ['Budget Pick', 'Long Battery', 'AI Features', 'Android Go', 'Expandable Storage'],
    seed_prices: [
      { store: 'jumia', price_ngn: 99900 },
      { store: 'konga', price_ngn: 102000 },
    ],
  },

  {
    // P55 â€” Unisoc T616, 5000mAh, 33W, 90Hz, 6.6". Budget workhorse.
    // No 5G but has 12GB Dynamic RAM expansion. Solid value for basic use + social media.
    brand_slug: 'itel', name: 'Itel P55', slug: 'itel-p55',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.6, display_type: 'IPS LCD', display_resolution: '720 x 1612', refresh_rate_hz: 90,
    chipset: 'Octa-core processor', ram_gb: 6, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + depth', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 18, has_wireless_charging: false,
    weight_grams: 185, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: true, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 8, score_camera: 4, score_performance: 4, score_build: 5, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good',
    local_support_note: 'Carlcare service centres nationwide.',
    is_featured: false, released_year: 2024,
    tags: ['Budget Pick', 'Long Battery', 'NFC', 'Expandable Storage'],
    seed_prices: [
      { store: 'jumia', price_ngn: 120000 },
      { store: 'konga', price_ngn: 123000 },
    ],
  },

  {
    // P55 5G â€” Unisoc T7300, 5000mAh, 33W, 5G, 90Hz. Cheapest 5G phone in the entire catalogue.
    // At â‚¦150k with 5G this is a remarkable value play for buyers who want future-proofing.
    brand_slug: 'itel', name: 'Itel P55 5G', slug: 'itel-p55-5g',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.6, display_type: 'IPS LCD', display_resolution: '720 x 1612', refresh_rate_hz: 90,
    chipset: 'MediaTek Dimensity 6080', ram_gb: 6, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + depth', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 18, has_wireless_charging: false,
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
    // P65 â€” Unisoc T615, 5000mAh + 2400mAh charging case (total 7400mAh!), 120Hz, 45W. Aug 2024.
    // The charging case is a genuine innovation â€” it doubles as a power bank permanently attached.
    // MUSE Design Award winner. Unique pick for users obsessed with battery life.
    brand_slug: 'itel', name: 'Itel P65', slug: 'itel-p65',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.67, display_type: 'IPS LCD', display_resolution: '1080 x 2400', refresh_rate_hz: 120,
    chipset: 'Unisoc T615', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + depth', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 18, has_wireless_charging: false,
    weight_grams: 192, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 5, score_performance: 5, score_build: 7, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good',
    local_support_note: 'Carlcare service centres nationwide.',
    is_featured: true, released_year: 2024,
    tags: ['Long Battery', 'Charging Case Bundle', '120Hz', 'MUSE Design Award', 'Expandable Storage'],
    seed_prices: [
      { store: 'jumia', price_ngn: 165000 },
      { store: 'konga', price_ngn: 169000 },
    ],
  },

  {
    // S25 Ultra â€” Unisoc T620, 5000mAh, 18W, 120Hz AMOLED, IP64, in-display fingerprint. Nov 2024.
    // First Itel phone with in-display fingerprint scanner. 6.78" AMOLED at â‚¦230k.
    // Bypass charging â€” battery doesn't heat during gaming sessions.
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
    // P70 â€” Unisoc T616, 6000mAh + charging case (total 8400mAh!!), 45W, 120Hz. Jan 2025.
    // 8400mAh total capacity is the highest in the entire Decide catalogue.
    // A phone for someone who absolutely cannot be caught with a dead battery. Ever.
    brand_slug: 'itel', name: 'Itel Power 70', slug: 'itel-p70',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.67, display_type: 'IPS LCD', display_resolution: 'HD+', refresh_rate_hz: 60,
    chipset: 'MediaTek Helio G50 Ultimate', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 13, camera_setup: 'Single 13MP', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 6000, charging_speed_w: 18, has_wireless_charging: false,
    weight_grams: 200, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 9, score_camera: 3, score_performance: 4, score_build: 6, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good',
    local_support_note: 'Carlcare service centres nationwide.',
    is_featured: true, released_year: 2025,
    tags: ['Battery Champion', 'Massive Battery', 'Long Battery', 'Expandable Storage'],
    seed_prices: [
      { store: 'jumia', price_ngn: 195000 },
      { store: 'konga', price_ngn: 199000 },
    ],
  },

  {
    // S26 Ultra â€” Unisoc T7250, 5000mAh, 45W, 144Hz AMOLED, IP64, 100-day screen breakage warranty.
    // 144Hz AMOLED at â‚¦270k is excellent. 100-day free screen replacement warranty is unique.
    brand_slug: 'itel', name: 'Itel S26 Ultra', slug: 'itel-s26-ultra',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.78, display_type: 'AMOLED', display_resolution: '1.5K', refresh_rate_hz: 144,
    chipset: 'T7300 6nm Processor', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + QVGA', selfie_camera_mp: 32, has_4k_video: false,
    battery_mah: 6000, charging_speed_w: 18, has_wireless_charging: false,
    weight_grams: 168, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 9, score_camera: 6, score_performance: 6, score_build: 8, score_value: 9,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good',
    local_support_note: 'Carlcare service centres nationwide. S26 Ultra comes with 100-day free screen breakage warranty â€” unique to this model.',
    is_featured: true, released_year: 2025,
    tags: ['Budget Pick', 'AMOLED', '144Hz', '1.5K Display', 'Long Battery', 'Curved Display', 'Expandable Storage'],
    seed_prices: [
      { store: 'jumia', price_ngn: 270000 },
      { store: 'konga', price_ngn: 275000 },
    ],
  },

  {
    // City 100 â€” Unisoc T7250, 5000mAh, 45W, 120Hz AMOLED, IP64, 7.3mm ultra-slim. 2025.
    // "Gen Z phone" per Itel's marketing â€” DeepSeek AI, ultra-slim design, budget-friendly.
    // Targets young Nigerians who want style without spending much.
    brand_slug: 'itel', name: 'Itel City 100', slug: 'itel-city-100',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.75, display_type: 'IPS LCD', display_resolution: '720 x 1600', refresh_rate_hz: 90,
    chipset: 'Unisoc T7250', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 13, camera_setup: 'Single 13MP', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5200, charging_speed_w: 18, has_wireless_charging: false,
    weight_grams: 175, has_ip_rating: true, ip_rating: 'IP64',
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 3, score_performance: 5, score_build: 7, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good',
    local_support_note: 'Carlcare service centres nationwide.',
    is_featured: false, released_year: 2025,
    tags: ['Budget Pick', '90Hz', 'Ultra-Slim', 'Water Resistant', 'Long Battery', 'AI Features', 'Expandable Storage'],
    seed_prices: [
      { store: 'jumia', price_ngn: 245000 },
      { store: 'konga', price_ngn: 250000 },
    ],
  },

  // ==========================================================================
  // APPLE â€” iPHONE
  // Strategy: Only 2023+ models actively recommended. Older models in DB for
  // browsing/comparison. All iPhones = gray_market_risk 'high' by default â€”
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
    gray_market_note: 'Apple has no official stores in Nigeria. Every iPhone is a grey import. Verify on checkcoverage.apple.com before buying. No eSIM on most Nigeria units â€” confirm physical SIM slot exists.',
    local_support_quality: 'poor',
    local_support_note: 'No Apple authorised service centres in Nigeria. Repairs go through third-party technicians only. Apple warranty is void outside the country of purchase.',
    is_featured: false, released_year: 2022,
    tags: ['Compact', 'iOS Entry', 'NFC', 'Wireless Charging', 'Water Resistant'],
    seed_prices: [
      { store: 'jumia', price_ngn: 235000 },
      { store: 'slot', price_ngn: 245000 },
    ],
  },

  {
    brand_slug: 'apple', name: 'iPhone SE (2020)', slug: 'iphone-se-2020',
    os_type: 'ios', os_version: 'iOS 17',
    display_size_inches: 4.7, display_type: 'Retina IPS LCD', display_resolution: '750 x 1334', refresh_rate_hz: 60,
    chipset: 'Apple A13 Bionic', ram_gb: 3, storage_gb: 64, has_expandable_storage: false,
    main_camera_mp: 12, camera_setup: 'Single 12MP', selfie_camera_mp: 7, has_4k_video: true,
    battery_mah: 1821, charging_speed_w: 20, has_wireless_charging: true,
    weight_grams: 148, has_ip_rating: true, ip_rating: 'IP67',
    has_5g: false, has_nfc: true, has_dual_sim: true,
    android_updates_years: null, security_updates_years: null,
    score_battery: 4, score_camera: 7, score_performance: 8, score_build: 7, score_value: 6,
    gray_market_risk: 'high',
    gray_market_note: 'All iPhones in Nigeria are grey imports. Verify IMEI and iCloud activation status before buying',
    local_support_quality: 'poor',
    local_support_note: 'No Apple Store or authorised service in Nigeria — independent shops only',
    is_featured: false, released_year: 2020,
    tags: ['Affordable iOS', 'Compact iPhone', 'iOS on a Budget'],
    seed_prices: [],
  },

  {
    brand_slug: 'apple', name: 'iPhone 11', slug: 'iphone-11',
    os_type: 'ios', os_version: 'iOS 18',
    display_size_inches: 6.1, display_type: 'Liquid Retina IPS LCD', display_resolution: '828 x 1792', refresh_rate_hz: 60,
    chipset: 'Apple A13 Bionic', ram_gb: 4, storage_gb: 64, has_expandable_storage: false,
    main_camera_mp: 12, camera_setup: 'Dual 12MP + 12MP (ultra-wide)', selfie_camera_mp: 12, has_4k_video: true,
    battery_mah: 3110, charging_speed_w: 18, has_wireless_charging: true,
    weight_grams: 194, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: false, has_nfc: true, has_dual_sim: true,
    android_updates_years: null, security_updates_years: null,
    score_battery: 6, score_camera: 8, score_performance: 8, score_build: 8, score_value: 6,
    gray_market_risk: 'high',
    gray_market_note: 'Extremely common in Nigerian market — verify IMEI and check for iCloud lock before buying',
    local_support_quality: 'poor',
    local_support_note: 'No Apple Store or authorised service in Nigeria. Battery degradation common on 4-year-old units',
    is_featured: false, released_year: 2019,
    tags: ['Affordable iOS Entry', 'Popular iPhone'],
    seed_prices: [],
  },

  {
    brand_slug: 'apple', name: 'iPhone 12', slug: 'iphone-12',
    os_type: 'ios', os_version: 'iOS 18',
    display_size_inches: 6.1, display_type: 'Super Retina XDR OLED', display_resolution: '1170 x 2532', refresh_rate_hz: 60,
    chipset: 'Apple A14 Bionic', ram_gb: 4, storage_gb: 64, has_expandable_storage: false,
    main_camera_mp: 12, camera_setup: 'Dual 12MP + 12MP (ultra-wide)', selfie_camera_mp: 12, has_4k_video: true,
    battery_mah: 2815, charging_speed_w: 20, has_wireless_charging: true,
    weight_grams: 164, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: null, security_updates_years: null,
    score_battery: 5, score_camera: 8, score_performance: 9, score_build: 9, score_value: 6,
    gray_market_risk: 'high',
    gray_market_note: 'One of the most counterfeited iPhones in Nigeria — always verify IMEI and check iCloud status',
    local_support_quality: 'poor',
    local_support_note: 'No Apple Store or authorised service in Nigeria. Check battery health — many units have degraded batteries',
    is_featured: true, released_year: 2020,
    tags: ['5G iPhone', 'Most Popular iPhone', 'OLED Display'],
    seed_prices: [],
  },

  {
    brand_slug: 'apple', name: 'iPhone 11 Pro', slug: 'iphone-11-pro',
    os_type: 'ios', os_version: 'iOS 18',
    display_size_inches: 5.8, display_type: 'Super Retina XDR OLED', display_resolution: '1125 x 2436', refresh_rate_hz: 60,
    chipset: 'Apple A13 Bionic', ram_gb: 4, storage_gb: 64, has_expandable_storage: false,
    main_camera_mp: 12, camera_setup: 'Triple 12MP + 12MP + 12MP (telephoto)', selfie_camera_mp: 12, has_4k_video: true,
    battery_mah: 3046, charging_speed_w: 18, has_wireless_charging: true,
    weight_grams: 188, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: false, has_nfc: true, has_dual_sim: true,
    android_updates_years: null, security_updates_years: null,
    score_battery: 6, score_camera: 9, score_performance: 8, score_build: 9, score_value: 6,
    gray_market_risk: 'high',
    gray_market_note: 'Verify IMEI and check for iCloud lock before buying. Battery health check recommended',
    local_support_quality: 'poor',
    local_support_note: 'No Apple Store or authorised service in Nigeria',
    is_featured: false, released_year: 2019,
    tags: ['OLED iPhone', 'Pro Camera'],
    seed_prices: [],
  },

  {
    brand_slug: 'apple', name: 'iPhone 11 Pro Max', slug: 'iphone-11-pro-max',
    os_type: 'ios', os_version: 'iOS 18',
    display_size_inches: 6.5, display_type: 'Super Retina XDR OLED', display_resolution: '1242 x 2688', refresh_rate_hz: 60,
    chipset: 'Apple A13 Bionic', ram_gb: 4, storage_gb: 64, has_expandable_storage: false,
    main_camera_mp: 12, camera_setup: 'Triple 12MP + 12MP + 12MP (telephoto)', selfie_camera_mp: 12, has_4k_video: true,
    battery_mah: 3969, charging_speed_w: 18, has_wireless_charging: true,
    weight_grams: 226, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: false, has_nfc: true, has_dual_sim: true,
    android_updates_years: null, security_updates_years: null,
    score_battery: 7, score_camera: 9, score_performance: 8, score_build: 9, score_value: 6,
    gray_market_risk: 'high',
    gray_market_note: 'Verify IMEI and check for iCloud lock before buying. Battery health check recommended',
    local_support_quality: 'poor',
    local_support_note: 'No Apple Store or authorised service in Nigeria',
    is_featured: false, released_year: 2019,
    tags: ['Large Screen iPhone', 'Pro Camera'],
    seed_prices: [],
  },

  {
    brand_slug: 'apple', name: 'iPhone 12 Mini', slug: 'iphone-12-mini',
    os_type: 'ios', os_version: 'iOS 18',
    display_size_inches: 5.4, display_type: 'Super Retina XDR OLED', display_resolution: '1080 x 2340', refresh_rate_hz: 60,
    chipset: 'Apple A14 Bionic', ram_gb: 4, storage_gb: 64, has_expandable_storage: false,
    main_camera_mp: 12, camera_setup: 'Dual 12MP + 12MP (ultra-wide)', selfie_camera_mp: 12, has_4k_video: true,
    battery_mah: 2227, charging_speed_w: 20, has_wireless_charging: true,
    weight_grams: 133, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: null, security_updates_years: null,
    score_battery: 4, score_camera: 8, score_performance: 9, score_build: 9, score_value: 6,
    gray_market_risk: 'high',
    gray_market_note: 'All iPhones in Nigeria are grey imports — verify IMEI before buying',
    local_support_quality: 'poor',
    local_support_note: 'No Apple Store or authorised service in Nigeria',
    is_featured: false, released_year: 2020,
    tags: ['5G Ready', 'Compact iPhone', 'OLED Display'],
    seed_prices: [],
  },

  {
    brand_slug: 'apple', name: 'iPhone 12 Pro', slug: 'iphone-12-pro',
    os_type: 'ios', os_version: 'iOS 18',
    display_size_inches: 6.1, display_type: 'Super Retina XDR OLED', display_resolution: '1170 x 2532', refresh_rate_hz: 60,
    chipset: 'Apple A14 Bionic', ram_gb: 6, storage_gb: 128, has_expandable_storage: false,
    main_camera_mp: 12, camera_setup: 'Triple 12MP + 12MP + 12MP (telephoto)', selfie_camera_mp: 12, has_4k_video: true,
    battery_mah: 2815, charging_speed_w: 20, has_wireless_charging: true,
    weight_grams: 187, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: null, security_updates_years: null,
    score_battery: 5, score_camera: 9, score_performance: 9, score_build: 9, score_value: 6,
    gray_market_risk: 'high',
    gray_market_note: 'Verify IMEI and check for iCloud lock before buying',
    local_support_quality: 'poor',
    local_support_note: 'No Apple Store or authorised service in Nigeria',
    is_featured: false, released_year: 2020,
    tags: ['5G iPhone', 'Pro Camera', 'Professional Grade'],
    seed_prices: [],
  },

  {
    brand_slug: 'apple', name: 'iPhone 12 Pro Max', slug: 'iphone-12-pro-max',
    os_type: 'ios', os_version: 'iOS 18',
    display_size_inches: 6.7, display_type: 'Super Retina XDR OLED', display_resolution: '1284 x 2778', refresh_rate_hz: 60,
    chipset: 'Apple A14 Bionic', ram_gb: 6, storage_gb: 128, has_expandable_storage: false,
    main_camera_mp: 12, camera_setup: 'Triple 12MP + 12MP + 12MP (telephoto)', selfie_camera_mp: 12, has_4k_video: true,
    battery_mah: 3687, charging_speed_w: 20, has_wireless_charging: true,
    weight_grams: 228, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: null, security_updates_years: null,
    score_battery: 6, score_camera: 9, score_performance: 9, score_build: 9, score_value: 6,
    gray_market_risk: 'high',
    gray_market_note: 'Verify IMEI and check for iCloud lock before buying',
    local_support_quality: 'poor',
    local_support_note: 'No Apple Store or authorised service in Nigeria',
    is_featured: false, released_year: 2020,
    tags: ['5G iPhone', 'Large Screen', 'Pro Camera'],
    seed_prices: [],
  },

  // --- iPHONE 13 SERIES ---

  {
    brand_slug: 'apple', name: 'iPhone 13 Mini', slug: 'iphone-13-mini',
    os_type: 'ios', os_version: 'iOS 18',
    display_size_inches: 5.4, display_type: 'Super Retina XDR OLED', display_resolution: '1080 x 2340', refresh_rate_hz: 60,
    chipset: 'Apple A15 Bionic', ram_gb: 4, storage_gb: 128, has_expandable_storage: false,
    main_camera_mp: 12, camera_setup: 'Dual 12MP + 12MP (ultra-wide)', selfie_camera_mp: 12, has_4k_video: true,
    battery_mah: 2406, charging_speed_w: 20, has_wireless_charging: true,
    weight_grams: 140, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: null, security_updates_years: null,
    score_battery: 5, score_camera: 8, score_performance: 9, score_build: 9, score_value: 6,
    gray_market_risk: 'high',
    gray_market_note: 'All iPhones in Nigeria are grey imports — verify IMEI before buying',
    local_support_quality: 'poor',
    local_support_note: 'No Apple Store or authorised service in Nigeria',
    is_featured: false, released_year: 2021,
    tags: ['5G Ready', 'Compact iPhone'],
    seed_prices: [],
  },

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
    gray_market_note: 'Very widely sold as UK used in Nigeria â€” most are ex-UK carrier stock. UK units (LL/A, ZD/A) are fine. Watch out for converted phones on Jiji. Run *#06# and check IMEI on checkcoverage.apple.com before paying anything.',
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
    brand_slug: 'apple', name: 'iPhone 13 Pro', slug: 'iphone-13-pro',
    os_type: 'ios', os_version: 'iOS 18',
    display_size_inches: 6.1, display_type: 'Super Retina XDR OLED ProMotion', display_resolution: '1170 x 2532', refresh_rate_hz: 120,
    chipset: 'Apple A15 Bionic', ram_gb: 6, storage_gb: 128, has_expandable_storage: false,
    main_camera_mp: 12, camera_setup: 'Triple 12MP + 12MP + 12MP (telephoto)', selfie_camera_mp: 12, has_4k_video: true,
    battery_mah: 3095, charging_speed_w: 27, has_wireless_charging: true,
    weight_grams: 204, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: null, security_updates_years: null,
    score_battery: 7, score_camera: 9, score_performance: 9, score_build: 9, score_value: 6,
    gray_market_risk: 'high',
    gray_market_note: 'Verify IMEI and check for iCloud lock before buying',
    local_support_quality: 'poor',
    local_support_note: 'No Apple Store or authorised service in Nigeria',
    is_featured: false, released_year: 2021,
    tags: ['120Hz ProMotion', 'Flagship iPhone', 'Pro Camera'],
    seed_prices: [],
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
    gray_market_note: 'Common as UK used. Good value if authentic â€” but heavily faked and converted in Nigerian market. Always check IMEI on checkcoverage.apple.com. Physical SIM slot expected on UK units. Run MagSafe test to confirm genuine unit.',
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
    gray_market_note: 'US iPhone 14 units (A2649) have eSIM-only â€” NO physical SIM slot. These are useless with Nigerian SIMs. Always confirm the unit has a physical SIM tray before buying. UK units are fine. Check Settings â†’ General â†’ About â†’ Model Number: should start with LL/A (US) or ZD/A (UK).',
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
    gray_market_note: 'Same eSIM-only warning as iPhone 14 â€” US units have no physical SIM slot. Confirm physical SIM tray before buying. UK units (ZD/A) are safe.',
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
    gray_market_note: 'iPhone 14 Pro US units are eSIM-only â€” NO physical SIM slot, incompatible with Nigerian SIMs. Confirm physical SIM tray exists before buying. Dynamic Island is a great authenticity check â€” fake units won\'t have it. Run checkcoverage.apple.com with the IMEI.',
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
    gray_market_note: 'Same eSIM-only warning as 14 Pro â€” US units have no physical SIM. The 14 Pro Max is Nigeria\'s most faked iPhone after the 11 Pro Max. Verify Dynamic Island, run MagSafe test, check IMEI on checkcoverage.apple.com. Unusually low prices (under â‚¦900k new) are a red flag.',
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
    gray_market_note: 'iPhone 15 has USB-C charging â€” a major advantage over older iPhones in Nigeria. All variants are eSIM + physical SIM dual â€” no SIM tray issues. Still verify IMEI on checkcoverage.apple.com. Confirm not refurbished or Activation Locked.',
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
    gray_market_note: 'Titanium frame â€” check for scratches along edges which indicate use. All 15 Pro units globally support physical SIM. USB-C with USB 3 speeds. Verify IMEI on checkcoverage.apple.com. Action Button should be functional.',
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
    gray_market_note: 'The 5x periscope telephoto is exclusive to 15 Pro Max â€” a great authenticity tell. All 15 Pro Max units have physical SIM. Titanium frame. Verify IMEI on checkcoverage.apple.com. Prices below â‚¦1.8m for new are suspicious.',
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
    gray_market_note: 'Apple Intelligence requires iOS 18.1+ â€” confirm the phone activates cleanly. Camera Control button is a great authenticity check â€” fakes won\'t have it. All iPhone 16 units support physical SIM globally. Verify IMEI on checkcoverage.apple.com before buying.',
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
    brand_slug: 'apple', name: 'iPhone 16 Plus', slug: 'iphone-16-plus',
    os_type: 'ios', os_version: 'iOS 18',
    display_size_inches: 6.7, display_type: 'Super Retina XDR OLED', display_resolution: '2796 x 1290', refresh_rate_hz: 60,
    chipset: 'Apple A18', ram_gb: 8, storage_gb: 128, has_expandable_storage: false,
    main_camera_mp: 48, camera_setup: 'Dual 48MP Fusion main + 12MP ultrawide with macro', selfie_camera_mp: 12, has_4k_video: true,
    battery_mah: 4674, charging_speed_w: 25, has_wireless_charging: true,
    weight_grams: 199, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: false,
    android_updates_years: null, security_updates_years: null,
    score_battery: 9, score_camera: 9, score_performance: 10, score_build: 9, score_value: 6,
    gray_market_risk: 'high',
    gray_market_note: 'Apple Intelligence, Camera Control, and the larger battery make this a strong big-screen mainstream iPhone. Because Nigerian stock is imported, still verify IMEI on checkcoverage.apple.com and confirm the unit is not activation locked or misrepresented.',
    local_support_quality: 'poor',
    local_support_note: 'No Apple authorised service centres in Nigeria. Apple warranty not valid in Nigeria.',
    is_featured: false, released_year: 2024,
    tags: ['iOS', 'OLED', '5G', 'USB-C', 'IP68', 'NFC', 'Wireless Charging', 'MagSafe', 'Dynamic Island', 'Camera Control', 'Apple Intelligence', 'Large Screen', 'Long Battery'],
    seed_prices: [],
  },

  {
    brand_slug: 'apple', name: 'iPhone 16 Pro', slug: 'iphone-16-pro',
    os_type: 'ios', os_version: 'iOS 18',
    display_size_inches: 6.3, display_type: 'Super Retina XDR OLED ProMotion', display_resolution: '2622 x 1206', refresh_rate_hz: 120,
    chipset: 'Apple A18 Pro', ram_gb: 8, storage_gb: 128, has_expandable_storage: false,
    main_camera_mp: 48, camera_setup: 'Triple 48MP Fusion main + 48MP ultrawide + 12MP 5x telephoto periscope', selfie_camera_mp: 12, has_4k_video: true,
    battery_mah: 3582, charging_speed_w: 27, has_wireless_charging: true,
    weight_grams: 199, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: false,
    android_updates_years: null, security_updates_years: null,
    score_battery: 7, score_camera: 10, score_performance: 10, score_build: 10, score_value: 6,
    gray_market_risk: 'high',
    gray_market_note: 'The 16 Pro adds the lighter compact Pro form factor, A18 Pro, Camera Control, and a 48MP ultrawide to the 2024 line. Imported Nigerian stock still needs the usual IMEI and activation checks before payment.',
    local_support_quality: 'poor',
    local_support_note: 'No Apple authorised service centres in Nigeria. Apple warranty not valid in Nigeria.',
    is_featured: true, released_year: 2024,
    tags: ['iOS', 'OLED', '120Hz ProMotion', '5G', 'USB-C', 'Titanium', 'IP68', 'NFC', 'Wireless Charging', 'MagSafe', 'Telephoto', 'Pro Camera', 'Action Button', 'Camera Control', 'Apple Intelligence'],
    seed_prices: [],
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
    gray_market_note: 'Most expensive phone in the Decide catalogue. 48MP ultrawide (unique to Pro models) is an authenticity tell â€” test it. Camera Control button must work. Prices below â‚¦2.2m for brand new are a major red flag. Always verify IMEI on checkcoverage.apple.com.',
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
    chipset: 'Apple A18', ram_gb: 8, storage_gb: 128, has_expandable_storage: false,
    main_camera_mp: 48, camera_setup: 'Single 48MP Fusion main', selfie_camera_mp: 12, has_4k_video: true,
    battery_mah: 3279, charging_speed_w: 25, has_wireless_charging: true,
    weight_grams: 167, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: false,
    android_updates_years: null, security_updates_years: null,
    score_battery: 6, score_camera: 8, score_performance: 9, score_build: 8, score_value: 7,
    gray_market_risk: 'high',
    gray_market_note: 'Very new model (February 2025) â€” stock in Nigeria is limited and pricing is still settling. Apple positions it as the modern entry iPhone with A18, Action Button, MagSafe, and Apple Intelligence. Official support materials describe it as dual-eSIM only, so buyers here should verify network compatibility and seller honesty before paying.',
    local_support_quality: 'poor',
    local_support_note: 'No Apple authorised service centres in Nigeria. Apple warranty not valid in Nigeria.',
    is_featured: true, released_year: 2025,
    tags: ['iOS', 'OLED', '5G', 'USB-C', 'IP68', 'NFC', 'Wireless Charging', 'MagSafe', 'Action Button', 'Apple Intelligence', 'iOS Entry'],
    seed_prices: [
      { store: 'jumia', price_ngn: 950000 },
      { store: 'slot', price_ngn: 975000 },
    ],
  },

   // APPLE â€” iPHONE 17 SERIES (5 models) 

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
    gray_market_note: 'Very new â€” released September 2025, so fake and misrepresented units are still a real risk. Camera Control, 120Hz ProMotion, and the upgraded dual 48MP rear system are strong authenticity tells. Official specs describe the phone as dual-eSIM only, so buyers in Nigeria should verify network compatibility and seller honesty before paying.',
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
    main_camera_mp: 48, camera_setup: 'Single 48MP Fusion main', selfie_camera_mp: 18, has_4k_video: true,
    battery_mah: 2942, charging_speed_w: 20, has_wireless_charging: true,
    weight_grams: 165, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: false,
    android_updates_years: null, security_updates_years: null,
    score_battery: 5, score_camera: 8, score_performance: 10, score_build: 10, score_value: 5,
    gray_market_risk: 'high',
    gray_market_note: 'Thinnest iPhone ever â€” the ultra-slim 5.64mm profile is a strong authenticity tell because clones will struggle to match it. Titanium frame, single 48MP rear camera, and a lighter 165g body make it very different from the Pro models. Verify IMEI on checkcoverage.apple.com before paying.',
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
    main_camera_mp: 48, camera_setup: 'Triple 48MP Fusion main + 48MP Fusion ultrawide + 48MP Fusion telephoto (4x/8x tetraprism)', selfie_camera_mp: 18, has_4k_video: true,
    battery_mah: 3726, charging_speed_w: 25, has_wireless_charging: true,
    weight_grams: 206, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: false,
    android_updates_years: null, security_updates_years: null,
    score_battery: 7, score_camera: 10, score_performance: 10, score_build: 10, score_value: 6,
    gray_market_risk: 'high',
    gray_market_note: 'Aluminum unibody (not titanium like 15/16 Pro) â€” this is intentional, not a fake tell. The horizontal camera plateau spanning the full rear width is unique to iPhone 17 Pro and a strong authenticity marker. All 3 cameras are 48MP â€” test all three. Apple positions the telephoto as 4x optical with 8x optical-quality zoom. Verify IMEI on checkcoverage.apple.com.',
    local_support_quality: 'poor',
    local_support_note: 'No Apple authorised service centres in Nigeria. Camera plateau design means any drop damage is expensive. Apple warranty not valid in Nigeria.',
    is_featured: true, released_year: 2025,
    tags: ['iOS', 'OLED', '120Hz ProMotion', 'Always-On', '5G', 'USB-C', 'MagSafe', 'Aluminum Unibody', 'IP68', 'NFC', 'Dynamic Island', 'Camera Control', 'Action Button', 'Apple Intelligence', 'Tetraprism Telephoto', 'Pro Camera', 'Ceramic Shield 2'],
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
    main_camera_mp: 48, camera_setup: 'Triple 48MP Fusion main + 48MP Fusion ultrawide + 48MP Fusion telephoto (4x/8x tetraprism)', selfie_camera_mp: 18, has_4k_video: true,
    battery_mah: 5088, charging_speed_w: 25, has_wireless_charging: true,
    weight_grams: 233, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: false,
    android_updates_years: null, security_updates_years: null,
    score_battery: 9, score_camera: 10, score_performance: 10, score_build: 10, score_value: 6,
    gray_market_risk: 'high',
    gray_market_note: 'Most powerful iPhone in the catalogue. The full-width horizontal camera plateau is a strong authenticity tell â€” fakes cannot replicate this accurately. Up to 39 hours video playback (longest ever iPhone battery life). Prices below â‚¦2m for brand new are a serious red flag. Verify IMEI on checkcoverage.apple.com.',
    local_support_quality: 'poor',
    local_support_note: 'No Apple authorised service centres in Nigeria. Any damage to the camera plateau is extremely expensive to repair. 2TB storage option exists but unlikely to be stocked locally. Apple warranty not valid in Nigeria.',
    is_featured: true, released_year: 2025,
    tags: ['iOS', 'OLED', '120Hz ProMotion', 'Always-On', '5G', 'USB-C', 'MagSafe', 'Aluminum Unibody', 'IP68', 'NFC', 'Dynamic Island', 'Camera Control', 'Action Button', 'Apple Intelligence', 'Tetraprism Telephoto', 'Pro Camera', 'Longest Battery Life', 'Large Screen', 'Ceramic Shield 2'],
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
    weight_grams: 169, has_ip_rating: true, ip_rating: 'IP68',
    has_5g: true, has_nfc: true, has_dual_sim: false,
    android_updates_years: null, security_updates_years: null,
    score_battery: 7, score_camera: 8, score_performance: 10, score_build: 8, score_value: 7,
    gray_market_risk: 'high',
    gray_market_note: 'Brand new â€” 2026 stock is still volatile in Nigeria. No Dynamic Island is not a fake tell here; Apple positions this as the simpler 17-line entry model. Official specs describe it as dual-eSIM only, so buyers should verify network compatibility, IMEI status, and seller honesty before paying.',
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
  // ONEPLUS AUTHORITY FOLLOW-THROUGH (7 official models)
  // ==========================================================================

  {
    brand_slug: 'oneplus', name: 'OnePlus Nord CE4 Lite 5G', slug: 'oneplus-nord-ce4-lite-5g',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.67, display_type: 'AMOLED', display_resolution: '1080 x 2400', refresh_rate_hz: 120,
    chipset: 'Snapdragon 695', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + 2MP', selfie_camera_mp: 16, has_4k_video: false,
    battery_mah: 5110, charging_speed_w: 80, has_wireless_charging: false,
    weight_grams: 191, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 9, score_camera: 6, score_performance: 7, score_build: 7, score_value: 8,
    gray_market_risk: 'medium', gray_market_note: 'Grey import â€” no official warranty in Nigeria',
    local_support_quality: 'poor', local_support_note: 'No OnePlus service centre in Nigeria â€” third-party repairs only',
    is_featured: false, released_year: 2024,
    tags: ['5G Ready', 'Super Fast Charging', 'Long Battery'],
    seed_prices: [],
  },

  {
    brand_slug: 'oneplus', name: 'OnePlus Nord CE 3 Lite 5G', slug: 'oneplus-nord-ce-3-lite-5g',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.72, display_type: 'IPS LCD', display_resolution: '1080 x 2400', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 695 5G', ram_gb: 8, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 108, camera_setup: 'Triple 108MP + 2MP depth + 2MP macro', selfie_camera_mp: 16, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 67, has_wireless_charging: false,
    weight_grams: 195, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 6, score_performance: 6, score_build: 6, score_value: 7,
    gray_market_risk: 'medium', gray_market_note: 'Regional official OnePlus release — grey import in Nigeria. Verify IMEI and seller return policy before buying.',
    local_support_quality: 'poor', local_support_note: 'No OnePlus service centre in Nigeria — third-party repairs only',
    is_featured: false, released_year: 2023,
    tags: ['120Hz', '5G Ready', 'Fast Charging', 'NFC', 'Expandable Storage', 'Headphone Jack'],
    seed_prices: [],
  },

  {
    brand_slug: 'oneplus', name: 'OnePlus Nord N30 5G', slug: 'oneplus-nord-n30-5g',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.72, display_type: 'IPS LCD', display_resolution: '1080 x 2400', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 695 5G', ram_gb: 8, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 108, camera_setup: 'Triple 108MP + 2MP depth + 2MP macro', selfie_camera_mp: 16, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 50, has_wireless_charging: false,
    weight_grams: 195, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: true, has_dual_sim: false,
    android_updates_years: 1, security_updates_years: 3,
    score_battery: 8, score_camera: 6, score_performance: 6, score_build: 6, score_value: 7,
    gray_market_risk: 'medium', gray_market_note: 'US-market official OnePlus release — grey import in Nigeria. Check network band fit, IMEI, and return window before buying.',
    local_support_quality: 'poor', local_support_note: 'No OnePlus service centre in Nigeria — third-party repairs only',
    is_featured: false, released_year: 2023,
    tags: ['120Hz', '5G Ready', 'Fast Charging', 'NFC', 'Expandable Storage', 'Headphone Jack'],
    seed_prices: [],
  },

  {
    brand_slug: 'oneplus', name: 'OnePlus Nord N30 SE 5G', slug: 'oneplus-nord-n30-se-5g',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.72, display_type: 'LTPS LCD', display_resolution: '1080 x 2400', refresh_rate_hz: 60,
    chipset: 'MediaTek Dimensity 6020', ram_gb: 4, storage_gb: 128, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + 2MP depth', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 33, has_wireless_charging: false,
    weight_grams: 193, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 3,
    score_battery: 8, score_camera: 5, score_performance: 6, score_build: 6, score_value: 7,
    gray_market_risk: 'medium', gray_market_note: 'Regional official OnePlus release — grey import in Nigeria. Verify IMEI and seller reputation before buying.',
    local_support_quality: 'poor', local_support_note: 'No OnePlus service centre in Nigeria — third-party repairs only',
    is_featured: false, released_year: 2024,
    tags: ['5G Ready', 'FHD Display', 'Long Battery', 'NFC', 'Stereo Speakers'],
    seed_prices: [],
  },

  {
    brand_slug: 'oneplus', name: 'OnePlus Nord N20 SE', slug: 'oneplus-nord-n20-se',
    os_type: 'android', os_version: 'Android 12',
    display_size_inches: 6.56, display_type: 'IPS LCD', display_resolution: '720 x 1612', refresh_rate_hz: 60,
    chipset: 'MediaTek Helio G35', ram_gb: 4, storage_gb: 128, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + 2MP depth', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 33, has_wireless_charging: false,
    weight_grams: 187, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 8, score_camera: 5, score_performance: 4, score_build: 5, score_value: 6,
    gray_market_risk: 'medium', gray_market_note: 'Regional official OnePlus release — grey import in Nigeria. Verify seller reliability because local support is weak.',
    local_support_quality: 'poor', local_support_note: 'No OnePlus service centre in Nigeria — third-party repairs only',
    is_featured: false, released_year: 2022,
    tags: ['Long Battery', 'Fast Charging', 'Budget Pick', 'Headphone Jack'],
    seed_prices: [],
  },

  {
    brand_slug: 'oneplus', name: 'OnePlus Nord N20 5G', slug: 'oneplus-nord-n20-5g',
    os_type: 'android', os_version: 'Android 11',
    display_size_inches: 6.43, display_type: 'AMOLED', display_resolution: '1080 x 2400', refresh_rate_hz: 60,
    chipset: 'Qualcomm Snapdragon 695 5G', ram_gb: 6, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 64, camera_setup: 'Triple 64MP + 2MP macro + 2MP mono', selfie_camera_mp: 16, has_4k_video: false,
    battery_mah: 4500, charging_speed_w: 33, has_wireless_charging: false,
    weight_grams: 173, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: true, has_dual_sim: false,
    android_updates_years: 1, security_updates_years: 3,
    score_battery: 7, score_camera: 6, score_performance: 6, score_build: 7, score_value: 7,
    gray_market_risk: 'medium', gray_market_note: 'US-market official OnePlus release — grey import in Nigeria. Check network band fit and seller return policy before buying.',
    local_support_quality: 'poor', local_support_note: 'No OnePlus service centre in Nigeria — third-party repairs only',
    is_featured: false, released_year: 2022,
    tags: ['AMOLED', '5G Ready', 'NFC', 'Expandable Storage', 'Headphone Jack'],
    seed_prices: [],
  },

  {
    brand_slug: 'oneplus', name: 'OnePlus Nord N300 5G', slug: 'oneplus-nord-n300-5g',
    os_type: 'android', os_version: 'Android 12',
    display_size_inches: 6.56, display_type: 'IPS LCD', display_resolution: '720 x 1612', refresh_rate_hz: 90,
    chipset: 'MediaTek Dimensity 810', ram_gb: 4, storage_gb: 64, has_expandable_storage: true,
    main_camera_mp: 48, camera_setup: 'Dual 48MP + 2MP depth', selfie_camera_mp: 16, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 33, has_wireless_charging: false,
    weight_grams: 190, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: true, has_dual_sim: false,
    android_updates_years: 1, security_updates_years: 3,
    score_battery: 8, score_camera: 5, score_performance: 6, score_build: 6, score_value: 6,
    gray_market_risk: 'medium', gray_market_note: 'US-market official OnePlus release — grey import in Nigeria. Check network band fit and buy only from reputable sellers.',
    local_support_quality: 'poor', local_support_note: 'No OnePlus service centre in Nigeria — third-party repairs only',
    is_featured: false, released_year: 2022,
    tags: ['90Hz', '5G Ready', 'Long Battery', 'NFC', 'Expandable Storage', 'Headphone Jack'],
    seed_prices: [],
  },

  // ==========================================================================
  // ITEL AUTHORITY FOLLOW-THROUGH (2 official models + 1 retired placeholder)
  // ==========================================================================

  {
    // S23+ — official itel curved AMOLED budget phone with 8GB/256GB, Gorilla Glass 5, and in-display fingerprint.
    brand_slug: 'itel', name: 'Itel S23+', slug: 'itel-s23-plus',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.78, display_type: 'AMOLED Curved Screen', display_resolution: '1080 x 2400', refresh_rate_hz: 60,
    chipset: 'Unisoc T616', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + 0.08MP', selfie_camera_mp: 32, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 18, has_wireless_charging: false,
    weight_grams: 178, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 8, score_camera: 5, score_performance: 4, score_build: 6, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Itel service centres available across Nigeria',
    is_featured: false, released_year: 2023,
    tags: ['Curved AMOLED', 'Gorilla Glass 5', 'In-Display Fingerprint', 'Long Battery'],
    seed_prices: [],
  },
  {
    // P55+ — official itel 4G follow-through model with 45W charging, 256GB storage, and NFC.
    brand_slug: 'itel', name: 'Itel P55+', slug: 'itel-p55-plus',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.6, display_type: 'IPS LCD', display_resolution: '720 x 1612', refresh_rate_hz: 90,
    chipset: 'Octa-core Processor', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + AI Lens', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 187, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: true, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 8, score_camera: 4, score_performance: 4, score_build: 5, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Itel service centres available across Nigeria',
    is_featured: false, released_year: 2024,
    tags: ['Best Value', '45W Charging', 'Long Battery', 'NFC'],
    seed_prices: [],
  },

  // ==========================================================================
  // ITEL AUTHORITY EXPANSION
  // Added after checking the current official itel phone catalogue and
  // matching it against the live local-store gaps already showing on Jumia.
  // These ship without seed prices until local Jumia/Slot lanes are scraped.
  // ==========================================================================

  {
    // S25 — official non-Ultra AMOLED follow-through with 50MP rear and 32MP selfie.
    brand_slug: 'itel', name: 'Itel S25', slug: 'itel-s25',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.78, display_type: 'AMOLED', display_resolution: '1080 x 2400', refresh_rate_hz: 60,
    chipset: 'Octa-core Processor', ram_gb: 8, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Single 50MP', selfie_camera_mp: 32, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 18, has_wireless_charging: false,
    weight_grams: 185, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 6, score_performance: 5, score_build: 7, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Carlcare service centres nationwide.',
    is_featured: false, released_year: 2024,
    tags: ['Budget Pick', 'AMOLED', 'Slim Design', 'Long Battery', 'Expandable Storage'],
    seed_prices: [],
  },
  {
    // RS4 — official budget gaming phone with Helio G99 Ultimate, 120Hz, and 45W charging.
    brand_slug: 'itel', name: 'Itel RS4', slug: 'itel-rs4',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.56, display_type: 'IPS LCD', display_resolution: '720 x 1612', refresh_rate_hz: 120,
    chipset: 'MediaTek Helio G99 Ultimate', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Single 50MP', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 198, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 5, score_performance: 7, score_build: 6, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Carlcare service centres nationwide.',
    is_featured: false, released_year: 2024,
    tags: ['Gaming Pick', '120Hz', 'Fast Charging', 'Long Battery', 'Expandable Storage'],
    seed_prices: [],
  },
  {
    // S23 — official 90Hz budget camera phone with 50MP rear camera.
    brand_slug: 'itel', name: 'Itel S23', slug: 'itel-s23',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.6, display_type: 'IPS LCD', display_resolution: '720 x 1612', refresh_rate_hz: 90,
    chipset: 'Unisoc T606', ram_gb: 8, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Single 50MP', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 10, has_wireless_charging: false,
    weight_grams: null, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 8, score_camera: 4, score_performance: 4, score_build: 5, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Carlcare service centres nationwide.',
    is_featured: false, released_year: 2023,
    tags: ['Budget Pick', '50MP Camera', '90Hz', 'Long Battery', 'Expandable Storage'],
    seed_prices: [],
  },
  {
    // S18 Pro — selfie-first official itel phone with 32MP front camera and FHD+ screen.
    brand_slug: 'itel', name: 'Itel S18 Pro', slug: 'itel-s18-pro',
    os_type: 'android', os_version: 'Android 12',
    display_size_inches: 6.6, display_type: 'IPS LCD', display_resolution: '1080 x 2408', refresh_rate_hz: 60,
    chipset: 'Octa-core Processor', ram_gb: 4, storage_gb: 64, has_expandable_storage: true,
    main_camera_mp: 13, camera_setup: 'Triple 13MP + 0.08MP + 0.08MP', selfie_camera_mp: 32, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 18, has_wireless_charging: false,
    weight_grams: 199, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 8, score_camera: 5, score_performance: 3, score_build: 5, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Carlcare service centres nationwide.',
    is_featured: false, released_year: 2023,
    tags: ['Selfie Focus', '32MP Selfie', 'FHD+', 'Long Battery', 'Expandable Storage'],
    seed_prices: [],
  },
  {
    // P55 T — official long-battery P-series follow-through with 6000mAh and 90Hz display.
    brand_slug: 'itel', name: 'Itel P55 T', slug: 'itel-p55-t',
    os_type: 'android', os_version: 'Android 14 Go',
    display_size_inches: 6.6, display_type: 'IPS LCD', display_resolution: '720 x 1612', refresh_rate_hz: 90,
    chipset: 'Octa-core Processor', ram_gb: 4, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Single 50MP', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 6000, charging_speed_w: 18, has_wireless_charging: false,
    weight_grams: null, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 9, score_camera: 4, score_performance: 4, score_build: 5, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Carlcare service centres nationwide.',
    is_featured: false, released_year: 2024,
    tags: ['Long Battery', '6000mAh', '90Hz', 'Budget Pick', 'Expandable Storage'],
    seed_prices: [],
  },
  {
    // P40 — official battery-first entry phone with 6000mAh cell.
    brand_slug: 'itel', name: 'Itel P40', slug: 'itel-p40',
    os_type: 'android', os_version: 'Android 12',
    display_size_inches: 6.6, display_type: 'IPS LCD', display_resolution: '720 x 1612', refresh_rate_hz: 60,
    chipset: 'Octa-core Processor', ram_gb: 4, storage_gb: 64, has_expandable_storage: true,
    main_camera_mp: 13, camera_setup: 'Single 13MP', selfie_camera_mp: 5, has_4k_video: false,
    battery_mah: 6000, charging_speed_w: 18, has_wireless_charging: false,
    weight_grams: null, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 9, score_camera: 3, score_performance: 3, score_build: 5, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Carlcare service centres nationwide.',
    is_featured: false, released_year: 2023,
    tags: ['Massive Battery', '6000mAh', 'Budget Pick', 'Expandable Storage'],
    seed_prices: [],
  },
  {
    // P40+ — official large-battery follow-through with 7000mAh and 18W charging.
    brand_slug: 'itel', name: 'Itel P40+', slug: 'itel-p40-plus',
    os_type: 'android', os_version: 'Android 12',
    display_size_inches: 6.8, display_type: 'IPS LCD', display_resolution: '720 x 1640', refresh_rate_hz: 60,
    chipset: 'Octa-core Processor', ram_gb: 4, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 13, camera_setup: 'Single 13MP', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 7000, charging_speed_w: 18, has_wireless_charging: false,
    weight_grams: null, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 10, score_camera: 3, score_performance: 3, score_build: 5, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Carlcare service centres nationwide.',
    is_featured: false, released_year: 2023,
    tags: ['Battery Champion', '7000mAh', 'Long Battery', 'Expandable Storage'],
    seed_prices: [],
  },
  {
    // City 200 — official follow-through to City 100 with 120Hz, IP65, and AI tools.
    brand_slug: 'itel', name: 'Itel City 200', slug: 'itel-city-200',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.75, display_type: 'IPS LCD', display_resolution: '720 x 1576', refresh_rate_hz: 120,
    chipset: 'Unisoc T7250', ram_gb: 6, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Single 50MP', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5200, charging_speed_w: 18, has_wireless_charging: false,
    weight_grams: null, has_ip_rating: true, ip_rating: 'IP65',
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 5, score_performance: 5, score_build: 7, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Carlcare service centres nationwide.',
    is_featured: false, released_year: 2026,
    tags: ['120Hz', 'AI Features', 'Water Resistant', 'Budget Pick', 'Expandable Storage'],
    seed_prices: [],
  },
  {
    // A200+ — official new A-series step-up model with 120Hz and IP65 durability.
    brand_slug: 'itel', name: 'Itel A200+', slug: 'itel-a200-plus',
    os_type: 'android', os_version: 'Android 15 Go',
    display_size_inches: 6.67, display_type: 'IPS LCD', display_resolution: '720 x 1600', refresh_rate_hz: 120,
    chipset: 'Octa-core Processor', ram_gb: 4, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 13, camera_setup: 'Single 13MP', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 6000, charging_speed_w: 18, has_wireless_charging: false,
    weight_grams: null, has_ip_rating: true, ip_rating: 'IP65',
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 9, score_camera: 4, score_performance: 5, score_build: 7, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Carlcare service centres nationwide.',
    is_featured: false, released_year: 2026,
    tags: ['120Hz', 'IP65', 'Long Battery', 'Android Go', 'Expandable Storage'],
    seed_prices: [],
  },
  {
    // A200 — official baseline sibling to A200+ with the same modern A-series direction.
    brand_slug: 'itel', name: 'Itel A200', slug: 'itel-a200',
    os_type: 'android', os_version: 'Android 15 Go',
    display_size_inches: 6.67, display_type: 'IPS LCD', display_resolution: '720 x 1600', refresh_rate_hz: 120,
    chipset: 'Octa-core Processor', ram_gb: 4, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 13, camera_setup: 'Single 13MP', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 6000, charging_speed_w: 18, has_wireless_charging: false,
    weight_grams: null, has_ip_rating: true, ip_rating: 'IP65',
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 9, score_camera: 4, score_performance: 5, score_build: 7, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Carlcare service centres nationwide.',
    is_featured: false, released_year: 2026,
    tags: ['120Hz', 'IP65', 'Long Battery', 'Android Go', 'Expandable Storage'],
    seed_prices: [],
  },
  {
    // A100C — official 90Hz budget model now clearly visible in local Jumia results.
    brand_slug: 'itel', name: 'Itel A100C', slug: 'itel-a100c',
    os_type: 'android', os_version: 'Android 15 Go',
    display_size_inches: 6.6, display_type: 'IPS LCD', display_resolution: '720 x 1612', refresh_rate_hz: 90,
    chipset: 'Octa-core Processor', ram_gb: 4, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 8, camera_setup: 'Single 8MP', selfie_camera_mp: 5, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 10, has_wireless_charging: false,
    weight_grams: null, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 3, score_performance: 4, score_build: 6, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Carlcare service centres nationwide.',
    is_featured: false, released_year: 2025,
    tags: ['90Hz', 'Budget Pick', 'Android Go', 'Durable', 'Expandable Storage'],
    seed_prices: [],
  },
  {
    // A100 — official higher-memory sibling to A100C with 90Hz display.
    brand_slug: 'itel', name: 'Itel A100', slug: 'itel-a100',
    os_type: 'android', os_version: 'Android 15 Go',
    display_size_inches: 6.67, display_type: 'IPS LCD', display_resolution: '720 x 1600', refresh_rate_hz: 90,
    chipset: 'Octa-core Processor', ram_gb: 4, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 8, camera_setup: 'Single 8MP', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 10, has_wireless_charging: false,
    weight_grams: null, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 3, score_performance: 4, score_build: 6, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Carlcare service centres nationwide.',
    is_featured: false, released_year: 2025,
    tags: ['90Hz', 'Budget Pick', 'Android Go', 'Long Battery', 'Expandable Storage'],
    seed_prices: [],
  },
  {
    // A50 — official value A-series phone with 5000mAh and USB-C.
    brand_slug: 'itel', name: 'Itel A50', slug: 'itel-a50',
    os_type: 'android', os_version: 'Android 14 Go',
    display_size_inches: 6.6, display_type: 'IPS LCD', display_resolution: '720 x 1612', refresh_rate_hz: 60,
    chipset: 'Octa-core Processor', ram_gb: 3, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 8, camera_setup: 'Dual 8MP + auxiliary', selfie_camera_mp: 5, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 10, has_wireless_charging: false,
    weight_grams: 193, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 8, score_camera: 3, score_performance: 3, score_build: 5, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Carlcare service centres nationwide.',
    is_featured: false, released_year: 2024,
    tags: ['Budget Pick', 'Long Battery', 'Android Go', 'Expandable Storage'],
    seed_prices: [],
  },
  {
    // A50C — ultra-cheap official A-series follow-through with 4000mAh battery.
    brand_slug: 'itel', name: 'Itel A50C', slug: 'itel-a50c',
    os_type: 'android', os_version: 'Android 14 Go',
    display_size_inches: 6.56, display_type: 'IPS LCD', display_resolution: '540 x 1208', refresh_rate_hz: 60,
    chipset: 'SC7731E', ram_gb: 2, storage_gb: 64, has_expandable_storage: true,
    main_camera_mp: 8, camera_setup: 'Single 8MP', selfie_camera_mp: 5, has_4k_video: false,
    battery_mah: 4000, charging_speed_w: 5, has_wireless_charging: false,
    weight_grams: 193, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 6, score_camera: 2, score_performance: 2, score_build: 4, score_value: 6,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Carlcare service centres nationwide.',
    is_featured: false, released_year: 2024,
    tags: ['Budget Pick', 'Android Go', 'Cheapest', 'Expandable Storage'],
    seed_prices: [],
  },
  {
    // A06 — official very-entry phone with SC7731E and 4000mAh battery.
    brand_slug: 'itel', name: 'Itel A06', slug: 'itel-a06',
    os_type: 'android', os_version: 'Android 14 Go',
    display_size_inches: 6.56, display_type: 'IPS LCD', display_resolution: '540 x 1208', refresh_rate_hz: 60,
    chipset: 'SC7731E', ram_gb: 2, storage_gb: 64, has_expandable_storage: true,
    main_camera_mp: 8, camera_setup: 'Single 8MP', selfie_camera_mp: 5, has_4k_video: false,
    battery_mah: 4000, charging_speed_w: 5, has_wireless_charging: false,
    weight_grams: 193, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 6, score_camera: 2, score_performance: 1, score_build: 4, score_value: 6,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Carlcare service centres nationwide.',
    is_featured: false, released_year: 2024,
    tags: ['Cheapest', 'Android Go', 'Entry Level', 'Expandable Storage'],
    seed_prices: [],
  },
  {
    // A20 — tiny-screen official entry phone still listed in the current itel phone catalogue.
    brand_slug: 'itel', name: 'Itel A20', slug: 'itel-a20',
    os_type: 'android', os_version: 'Android 14 Go',
    display_size_inches: 5.0, display_type: 'IPS LCD', display_resolution: '540 x 960', refresh_rate_hz: 60,
    chipset: 'SC7731E', ram_gb: 2, storage_gb: 32, has_expandable_storage: true,
    main_camera_mp: 5, camera_setup: 'Single 5MP', selfie_camera_mp: 2, has_4k_video: false,
    battery_mah: 2400, charging_speed_w: 5, has_wireless_charging: false,
    weight_grams: 163, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 1,
    score_battery: 3, score_camera: 1, score_performance: 1, score_build: 3, score_value: 4,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Carlcare service centres nationwide.',
    is_featured: false, released_year: 2024,
    tags: ['Ultra Budget', 'Android Go', 'Small Screen', 'Expandable Storage'],
    seed_prices: [],
  },
  {
    // A60s — official 5000mAh budget phone with side fingerprint and larger storage tiers.
    brand_slug: 'itel', name: 'Itel A60s', slug: 'itel-a60s',
    os_type: 'android', os_version: 'Android 13',
    display_size_inches: 6.6, display_type: 'IPS LCD', display_resolution: '720 x 1612', refresh_rate_hz: 60,
    chipset: 'Octa-core Processor', ram_gb: 4, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 8, camera_setup: 'Dual 8MP + auxiliary', selfie_camera_mp: 5, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 10, has_wireless_charging: false,
    weight_grams: null, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 8, score_camera: 3, score_performance: 3, score_build: 5, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Carlcare service centres nationwide.',
    is_featured: false, released_year: 2024,
    tags: ['Budget Pick', 'Long Battery', 'Fingerprint Sensor', 'Expandable Storage'],
    seed_prices: [],
  },
  {
    // A05s — official entry follow-through still present in the current A-series catalogue.
    brand_slug: 'itel', name: 'Itel A05s', slug: 'itel-a05s',
    os_type: 'android', os_version: 'Android 13 Go',
    display_size_inches: 6.6, display_type: 'IPS LCD', display_resolution: '720 x 1612', refresh_rate_hz: 60,
    chipset: 'Unisoc SC9863A', ram_gb: 4, storage_gb: 64, has_expandable_storage: true,
    main_camera_mp: 8, camera_setup: 'Single 8MP', selfie_camera_mp: 5, has_4k_video: false,
    battery_mah: 4000, charging_speed_w: 10, has_wireless_charging: false,
    weight_grams: null, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 6, score_camera: 3, score_performance: 2, score_build: 4, score_value: 6,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Carlcare service centres nationwide.',
    is_featured: false, released_year: 2024,
    tags: ['Budget Pick', 'Android Go', 'Type-C', 'Expandable Storage'],
    seed_prices: [],
  },
  {
    // A04 — older official entry phone still listed on the current itel phone page.
    brand_slug: 'itel', name: 'Itel A04', slug: 'itel-a04',
    os_type: 'android', os_version: 'Android 12 Go',
    display_size_inches: 6.3, display_type: 'IPS LCD', display_resolution: '480 x 960', refresh_rate_hz: 60,
    chipset: 'Unisoc SC9832E', ram_gb: 2, storage_gb: 32, has_expandable_storage: true,
    main_camera_mp: 5, camera_setup: 'Dual 5MP + AI Lens', selfie_camera_mp: 5, has_4k_video: false,
    battery_mah: 4000, charging_speed_w: 10, has_wireless_charging: false,
    weight_grams: null, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 1,
    score_battery: 6, score_camera: 2, score_performance: 1, score_build: 4, score_value: 5,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'good', local_support_note: 'Carlcare service centres nationwide.',
    is_featured: false, released_year: 2023,
    tags: ['Ultra Budget', 'Android Go', 'Expandable Storage'],
    seed_prices: [],
  },

  // ==========================================================================
// REALME AUTHORITY ADDITIONS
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
    brand_slug: 'realme', name: 'Realme 12 5G', slug: 'realme-12-5g',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.72, display_type: 'IPS LCD', display_resolution: '1080 x 2400', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 6100+', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 108, camera_setup: 'Dual 108MP + 2MP depth', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 188, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 7, score_performance: 6, score_build: 7, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair', local_support_note: 'Realme distributor in Nigeria but limited service points',
    is_featured: false, released_year: 2024,
    tags: ['120Hz', '5G', 'Fast Charging', 'Expandable Storage'],
    seed_prices: [],
  },
  {
    brand_slug: 'realme', name: 'Realme 12 Pro 5G', slug: 'realme-12-pro-5g',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.7, display_type: 'AMOLED', display_resolution: '1080 x 2412', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 6 Gen 1', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP OIS + 32MP 2x telephoto + 8MP ultrawide', selfie_camera_mp: 16, has_4k_video: true,
    battery_mah: 5000, charging_speed_w: 67, has_wireless_charging: false,
    weight_grams: 190, has_ip_rating: true, ip_rating: 'IP65',
    has_5g: true, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 8, score_performance: 7, score_build: 8, score_value: 7,
    gray_market_risk: 'medium', gray_market_note: 'Some units are grey imports — confirm warranty with retailer',
    local_support_quality: 'fair', local_support_note: 'Realme distributor in Nigeria but limited service points',
    is_featured: false, released_year: 2024,
    tags: ['AMOLED', '120Hz', '5G', 'Telephoto', 'Fast Charging', 'IP65'],
    seed_prices: [],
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
    gray_market_risk: 'medium', gray_market_note: 'Some units are grey imports â€” confirm warranty with retailer',
    local_support_quality: 'fair', local_support_note: 'Realme distributor in Nigeria but limited service points',
    is_featured: true, released_year: 2024,
    tags: ['Periscope Zoom', '5G Ready', 'Fast Charging'],
    seed_prices: [
      { store: 'jumia', price_ngn: 265000 },
      { store: 'konga', price_ngn: 270000 },
    ],
  },
  {
    brand_slug: 'realme', name: 'Realme 12+ 5G', slug: 'realme-12-plus-5g',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.67, display_type: 'OLED', display_resolution: '1080 x 2400', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 7050', ram_gb: 8, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP OIS + 8MP ultrawide + 2MP macro', selfie_camera_mp: 16, has_4k_video: true,
    battery_mah: 5000, charging_speed_w: 67, has_wireless_charging: false,
    weight_grams: 190, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 8, score_performance: 7, score_build: 7, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair', local_support_note: 'Realme distributor in Nigeria but limited service points',
    is_featured: false, released_year: 2024,
    tags: ['AMOLED', '120Hz', '5G', 'Fast Charging', 'OIS'],
    seed_prices: [],
  },
  {
    brand_slug: 'realme', name: 'Realme 13 5G', slug: 'realme-13-5g',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.72, display_type: 'IPS LCD', display_resolution: '1080 x 2400', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 6300', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP + 2MP depth', selfie_camera_mp: 16, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 190, has_ip_rating: true, ip_rating: 'IP64',
    has_5g: true, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 6, score_performance: 6, score_build: 7, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair', local_support_note: 'Realme distributor in Nigeria but limited service points',
    is_featured: false, released_year: 2024,
    tags: ['120Hz', '5G', 'Fast Charging', 'Water Resistant'],
    seed_prices: [],
  },
  {
    brand_slug: 'realme', name: 'Realme 13+ 5G', slug: 'realme-13-plus-5g',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.67, display_type: 'AMOLED', display_resolution: '1080 x 2400', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 7300 Energy', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Dual 50MP OIS + 2MP depth', selfie_camera_mp: 16, has_4k_video: true,
    battery_mah: 5000, charging_speed_w: 80, has_wireless_charging: false,
    weight_grams: 185, has_ip_rating: true, ip_rating: 'IP65',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 7, score_performance: 8, score_build: 8, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair', local_support_note: 'Realme distributor in Nigeria but limited service points',
    is_featured: false, released_year: 2024,
    tags: ['AMOLED', '120Hz', '5G', 'Fast Charging', 'OIS', 'IP65'],
    seed_prices: [],
  },
  {
    brand_slug: 'realme', name: 'Realme 13 Pro 5G', slug: 'realme-13-pro-5g',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.7, display_type: 'OLED', display_resolution: '2412 x 1080', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 7s Gen 2', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Dual 50MP OIS + 8MP ultrawide', selfie_camera_mp: 32, has_4k_video: true,
    battery_mah: 5200, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 188, has_ip_rating: true, ip_rating: 'IP65',
    has_5g: true, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 8, score_performance: 8, score_build: 8, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair', local_support_note: 'Realme distributor in Nigeria but limited service points',
    is_featured: false, released_year: 2024,
    tags: ['AMOLED', '120Hz', '5G', 'OIS', 'IP65'],
    seed_prices: [],
  },
  {
    brand_slug: 'realme', name: 'Realme 13 Pro+ 5G', slug: 'realme-13-pro-plus-5g',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.7, display_type: 'OLED', display_resolution: '2412 x 1080', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 7s Gen 2', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP OIS + 50MP 3x periscope OIS + 8MP ultrawide', selfie_camera_mp: 32, has_4k_video: true,
    battery_mah: 5200, charging_speed_w: 80, has_wireless_charging: false,
    weight_grams: 186, has_ip_rating: true, ip_rating: 'IP65',
    has_5g: true, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 9, score_performance: 8, score_build: 8, score_value: 8,
    gray_market_risk: 'medium', gray_market_note: 'Some units are grey imports - confirm warranty with retailer',
    local_support_quality: 'fair', local_support_note: 'Realme distributor in Nigeria but limited service points',
    is_featured: true, released_year: 2024,
    tags: ['Periscope Zoom', 'AMOLED', '120Hz', '5G', 'Fast Charging', 'IP65'],
    seed_prices: [],
  },
  {
    brand_slug: 'realme', name: 'Realme 14 5G', slug: 'realme-14-5g',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.67, display_type: 'AMOLED', display_resolution: '1080 x 2400', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 6 Gen 4', ram_gb: 12, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Dual 50MP OIS + 2MP depth', selfie_camera_mp: 16, has_4k_video: true,
    battery_mah: 6000, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 196, has_ip_rating: false, ip_rating: null,
    has_5g: true, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 10, score_camera: 7, score_performance: 8, score_build: 7, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair', local_support_note: 'Realme distributor in Nigeria but limited service points',
    is_featured: false, released_year: 2025,
    tags: ['AMOLED', '120Hz', '5G', 'Massive Battery', 'OIS'],
    seed_prices: [],
  },
  {
    brand_slug: 'realme', name: 'Realme 14 Pro 5G', slug: 'realme-14-pro-5g',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.77, display_type: 'OLED', display_resolution: '2392 x 1080', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 7300 Energy', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Dual 50MP OIS + 2MP monochrome', selfie_camera_mp: 16, has_4k_video: true,
    battery_mah: 6000, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 181, has_ip_rating: true, ip_rating: 'IP66/IP68/IP69',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 10, score_camera: 8, score_performance: 8, score_build: 9, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair', local_support_note: 'Realme distributor in Nigeria but limited service points',
    is_featured: true, released_year: 2025,
    tags: ['AMOLED', '120Hz', '5G', 'Massive Battery', 'OIS', 'IP69'],
    seed_prices: [],
  },
  {
    brand_slug: 'realme', name: 'Realme 14 Pro+ 5G', slug: 'realme-14-pro-plus-5g',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.83, display_type: 'OLED', display_resolution: '2800 x 1272', refresh_rate_hz: 120,
    chipset: 'Qualcomm Snapdragon 7s Gen 3', ram_gb: 12, storage_gb: 256, has_expandable_storage: false,
    main_camera_mp: 50, camera_setup: 'Triple 50MP OIS + 50MP periscope OIS + 8MP ultrawide', selfie_camera_mp: 32, has_4k_video: true,
    battery_mah: 6000, charging_speed_w: 80, has_wireless_charging: false,
    weight_grams: 194, has_ip_rating: true, ip_rating: 'IP66/IP68/IP69',
    has_5g: true, has_nfc: true, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 10, score_camera: 9, score_performance: 8, score_build: 9, score_value: 8,
    gray_market_risk: 'medium', gray_market_note: 'Some units are grey imports - confirm warranty with retailer',
    local_support_quality: 'fair', local_support_note: 'Realme distributor in Nigeria but limited service points',
    is_featured: true, released_year: 2025,
    tags: ['Periscope Zoom', 'AMOLED', '120Hz', '5G', 'Massive Battery', 'Fast Charging', 'IP69'],
    seed_prices: [],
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
    gray_market_risk: 'medium', gray_market_note: 'Some units are grey imports â€” confirm warranty with retailer',
    local_support_quality: 'fair', local_support_note: 'Realme distributor in Nigeria but limited service points',
    is_featured: false, released_year: 2024,
    tags: ['Gaming Beast', '5G Ready', '120W Charging'],
    seed_prices: [
      { store: 'jumia', price_ngn: 320000 },
      { store: 'konga', price_ngn: 326000 },
    ],
  },
  {
    brand_slug: 'realme', name: 'Realme C63', slug: 'realme-c63',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.75, display_type: 'IPS LCD', display_resolution: '720 x 1600', refresh_rate_hz: 90,
    chipset: 'Unisoc T612', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Single 50MP', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 190, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 1, security_updates_years: 2,
    score_battery: 8, score_camera: 5, score_performance: 4, score_build: 6, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Realme has an official Nigeria presence (realme.com/ng). Call 08001235234 for support. Service centres in Lagos and Abuja.',
    is_featured: false, released_year: 2024,
    tags: ['Budget Pick', 'Long Battery', 'Fast Charging', 'Expandable Storage'],
    seed_prices: [],
  },
  {
    brand_slug: 'realme', name: 'Realme C63 5G', slug: 'realme-c63-5g',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.67, display_type: 'IPS LCD', display_resolution: '720 x 1604', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 6300', ram_gb: 8, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 32, camera_setup: 'Single 32MP', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 10, has_wireless_charging: false,
    weight_grams: 192, has_ip_rating: true, ip_rating: 'IP64',
    has_5g: true, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 5, score_performance: 6, score_build: 6, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Realme has an official Nigeria presence (realme.com/ng). Call 08001235234 for support. Service centres in Lagos and Abuja.',
    is_featured: false, released_year: 2024,
    tags: ['Budget Pick', '5G', '120Hz', 'Water Resistant', 'Expandable Storage'],
    seed_prices: [],
  },
  {
    brand_slug: 'realme', name: 'Realme C65', slug: 'realme-c65',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.67, display_type: 'IPS LCD', display_resolution: '720 x 1604', refresh_rate_hz: 90,
    chipset: 'Mediatek Helio G85', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Single 50MP', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 185, has_ip_rating: false, ip_rating: null,
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 5, score_performance: 5, score_build: 6, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Realme has an official Nigeria presence (realme.com/ng). Call 08001235234 for support. Service centres in Lagos and Abuja.',
    is_featured: false, released_year: 2024,
    tags: ['Budget Pick', 'Long Battery', 'Fast Charging', 'Expandable Storage'],
    seed_prices: [],
  },
  {
    brand_slug: 'realme', name: 'Realme C65 5G', slug: 'realme-c65-5g',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.67, display_type: 'IPS LCD', display_resolution: '720 x 1604', refresh_rate_hz: 120,
    chipset: 'Mediatek Dimensity 6300', ram_gb: 6, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Single 50MP', selfie_camera_mp: 8, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 15, has_wireless_charging: false,
    weight_grams: 190, has_ip_rating: true, ip_rating: 'IP54',
    has_5g: true, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 8, score_camera: 5, score_performance: 6, score_build: 6, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Realme has an official Nigeria presence (realme.com/ng). Call 08001235234 for support. Service centres in Lagos and Abuja.',
    is_featured: false, released_year: 2024,
    tags: ['Budget Pick', '5G', '120Hz', 'Water Resistant', 'Expandable Storage'],
    seed_prices: [],
  },
  {
    brand_slug: 'realme', name: 'Realme Note 60x', slug: 'realme-note-60x',
    os_type: 'android', os_version: 'Android 14',
    display_size_inches: 6.74, display_type: 'IPS LCD', display_resolution: '720 x 1600', refresh_rate_hz: 90,
    chipset: 'Unisoc T612', ram_gb: 4, storage_gb: 128, has_expandable_storage: true,
    main_camera_mp: 8, camera_setup: 'Single 8MP', selfie_camera_mp: 5, has_4k_video: false,
    battery_mah: 5000, charging_speed_w: 10, has_wireless_charging: false,
    weight_grams: 187, has_ip_rating: true, ip_rating: 'IP54',
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 2,
    score_battery: 8, score_camera: 3, score_performance: 4, score_build: 6, score_value: 7,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Realme has an official Nigeria presence (realme.com/ng). Call 08001235234 for support. Service centres in Lagos and Abuja.',
    is_featured: false, released_year: 2024,
    tags: ['Budget Pick', 'Water Resistant', 'Long Battery', 'Expandable Storage'],
    seed_prices: [],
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
  {
    brand_slug: 'realme', name: 'Realme Note 70', slug: 'realme-note-70',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.74, display_type: 'IPS LCD', display_resolution: '720 x 1600', refresh_rate_hz: 90,
    chipset: 'Unisoc T7250', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 13, camera_setup: 'Single 13MP', selfie_camera_mp: 5, has_4k_video: false,
    battery_mah: 6300, charging_speed_w: 15, has_wireless_charging: false,
    weight_grams: 201, has_ip_rating: true, ip_rating: 'IP54',
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 10, score_camera: 4, score_performance: 4, score_build: 6, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Realme has an official Nigeria presence (realme.com/ng). Call 08001235234 for support. Service centres in Lagos and Abuja.',
    is_featured: false, released_year: 2025,
    tags: ['Budget Pick', 'Massive Battery', 'Water Resistant', 'Expandable Storage'],
    seed_prices: [],
  },
  {
    brand_slug: 'realme', name: 'Realme C75x', slug: 'realme-c75x',
    os_type: 'android', os_version: 'Android 15',
    display_size_inches: 6.67, display_type: 'IPS LCD', display_resolution: '720 x 1604', refresh_rate_hz: 120,
    chipset: 'Mediatek Helio G81 Ultra', ram_gb: 8, storage_gb: 256, has_expandable_storage: true,
    main_camera_mp: 50, camera_setup: 'Single 50MP', selfie_camera_mp: 5, has_4k_video: false,
    battery_mah: 5600, charging_speed_w: 45, has_wireless_charging: false,
    weight_grams: 196, has_ip_rating: true, ip_rating: 'IP66/IP68/IP69',
    has_5g: false, has_nfc: false, has_dual_sim: true,
    android_updates_years: 2, security_updates_years: 3,
    score_battery: 9, score_camera: 5, score_performance: 5, score_build: 8, score_value: 8,
    gray_market_risk: 'low', gray_market_note: null,
    local_support_quality: 'fair',
    local_support_note: 'Realme has an official Nigeria presence (realme.com/ng). Call 08001235234 for support. Service centres in Lagos and Abuja.',
    is_featured: false, released_year: 2025,
    tags: ['Budget Pick', 'Rugged', '120Hz', 'Massive Battery', 'Water Resistant', 'Expandable Storage'],
    seed_prices: [],
  },

]
// ---------------------------------------------------------------------------
// SEED FUNCTIONS
// ---------------------------------------------------------------------------

export const buildVariantLabel = (
  storage_gb: number | null,
  ram_gb: number | null
): string => {
  if (storage_gb && ram_gb) return `${storage_gb}GB / ${ram_gb}GB RAM`
  if (storage_gb) return `${storage_gb}GB`
  if (ram_gb) return `${ram_gb}GB RAM`
  return 'Default variant'
}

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
    const brandId = normalizeDatabaseId(result.rows[0].id)
    if (!brandId) {
      throw new Error(`[seed] could not normalize brand id for ${brand.name}`)
    }

    brandIdMap.set(brand.slug, brandId)
    console.log(`  âœ“ ${brand.name} (id: ${brandId})`)
  }

  return brandIdMap
}

async function seedPhones(brandIdMap: Map<string, number>): Promise<void> {
  console.log('\n[seed] Seeding phones...')
  let count = 0

  for (const phone of PHONES) {
    const brandId = normalizeDatabaseId(brandIdMap.get(phone.brand_slug))
    if (!brandId) {
      console.error(`  âœ— No brand found for slug: ${phone.brand_slug} (${phone.name})`)
      continue
    }

    assertSeedInteger(phone.name, 'refresh_rate_hz', phone.refresh_rate_hz)
    assertSeedInteger(phone.name, 'ram_gb', phone.ram_gb)
    assertSeedInteger(phone.name, 'storage_gb', phone.storage_gb)
    assertSeedInteger(phone.name, 'main_camera_mp', phone.main_camera_mp)
    assertSeedInteger(phone.name, 'selfie_camera_mp', phone.selfie_camera_mp)
    assertSeedInteger(phone.name, 'battery_mah', phone.battery_mah)
    assertSeedInteger(phone.name, 'charging_speed_w', phone.charging_speed_w)
    assertSeedInteger(phone.name, 'weight_grams', phone.weight_grams)
    assertSeedInteger(phone.name, 'android_updates_years', phone.android_updates_years)
    assertSeedInteger(phone.name, 'security_updates_years', phone.security_updates_years)
    assertSeedInteger(phone.name, 'score_battery', phone.score_battery)
    assertSeedInteger(phone.name, 'score_camera', phone.score_camera)
    assertSeedInteger(phone.name, 'score_performance', phone.score_performance)
    assertSeedInteger(phone.name, 'score_build', phone.score_build)
    assertSeedInteger(phone.name, 'score_value', phone.score_value)
    assertSeedInteger(phone.name, 'released_year', phone.released_year)

    const existingByName = await pool.query<{
      id: number
      slug: string | null
      name: string
      brand_id: number
      is_active: boolean
      is_featured: boolean
      showcase_priority: number
    }>(
      `SELECT id, slug, name, brand_id, is_active, is_featured, showcase_priority
       FROM phones
       WHERE brand_id = $1
         AND LOWER(name) = LOWER($2)
       ORDER BY
         CASE WHEN slug = $3 THEN 0 ELSE 1 END,
         is_active DESC,
         is_featured DESC,
         showcase_priority DESC,
         id ASC`,
      [brandId, phone.name, phone.slug]
    )

    if (existingByName.rows.length > 1) {
      const duplicateSummary = existingByName.rows
        .map((row) => `${row.id}:${row.slug ?? '<null>'}`)
        .join(', ')
      console.warn(
        `[seed] duplicate phone rows detected for ${phone.name}: ${duplicateSummary}`
      )
    }

    const existingBySlug = await pool.query<{
      id: number
      slug: string | null
      name: string
      brand_id: number
      is_active: boolean
      is_featured: boolean
      showcase_priority: number
    }>(
      `SELECT id, slug, name, brand_id, is_active, is_featured, showcase_priority
       FROM phones
       WHERE slug = $1
       LIMIT 1`,
      [phone.slug]
    )

    let slugOwner = existingBySlug.rows[0]
    const sameNamePhone = existingByName.rows[0]

    const slugOwnerBrandId = normalizeDatabaseId(slugOwner?.brand_id)
    const slugOwnerIdentity = slugOwner
      ? normalizeCatalogSeedNameIdentity(phone.brand_slug, slugOwner.name)
      : null
    const phoneIdentity = normalizeCatalogSeedNameIdentity(phone.brand_slug, phone.name)

    if (
      slugOwner &&
      (slugOwnerBrandId !== brandId || slugOwnerIdentity !== phoneIdentity)
    ) {
      console.error(
        `[seed] slug collision for ${phone.name}: ${phone.slug} already belongs to ${slugOwner.name} (id ${slugOwner.id})`
      )
      continue
    }

    if (
      !slugOwner &&
      sameNamePhone &&
      sameNamePhone.slug &&
      sameNamePhone.slug !== phone.slug
    ) {
      await pool.query(
        `UPDATE phones
         SET slug = $1,
             updated_at = NOW()
         WHERE id = $2`,
        [phone.slug, Number(sameNamePhone.id)]
      )

      console.log(
        `[seed] reconciled slug drift for ${phone.name}: ${sameNamePhone.slug} -> ${phone.slug}`
      )
    }

    if (!slugOwner && !sameNamePhone) {
      const reconciliationAlias = getLegacyPhoneReconciliationAlias(phone)
      const legacyNames = (reconciliationAlias?.legacy_names ?? []).map((name) =>
        name.trim().toLowerCase()
      )
      const legacySlugs = (reconciliationAlias?.legacy_slugs ?? []).map((slug) =>
        slug.trim().toLowerCase()
      )

      if (legacyNames.length > 0 || legacySlugs.length > 0) {
        const legacyCandidates = await pool.query<{
          id: number
          slug: string | null
          name: string
          brand_id: number
          is_active: boolean
          is_featured: boolean
          showcase_priority: number
        }>(
          `SELECT id, slug, name, brand_id, is_active, is_featured, showcase_priority
           FROM phones
           WHERE brand_id = $1
             AND (
               LOWER(name) = ANY($2::text[])
               OR LOWER(COALESCE(slug, '')) = ANY($3::text[])
             )
           ORDER BY
             is_active DESC,
             is_featured DESC,
             showcase_priority DESC,
             id ASC`,
          [brandId, legacyNames, legacySlugs]
        )

        if (legacyCandidates.rows.length === 1) {
          const legacyPhone = legacyCandidates.rows[0]

          await pool.query(
            `UPDATE phones
             SET slug = $1,
                 updated_at = NOW()
             WHERE id = $2`,
            [phone.slug, Number(legacyPhone.id)]
          )

          slugOwner = {
            ...legacyPhone,
            slug: phone.slug,
          }

          console.log(
            `[seed] reconciled renamed canon row for ${phone.name}: ${legacyPhone.name} (${legacyPhone.slug ?? '<null>'}) -> ${phone.slug}`
          )
        } else if (legacyCandidates.rows.length > 1) {
          const duplicateSummary = legacyCandidates.rows
            .map((row) => `${row.id}:${row.slug ?? '<null>'}:${row.name}`)
            .join(', ')

          console.warn(
            `[seed] skipped alias reconciliation for ${phone.name}: multiple legacy candidates found (${duplicateSummary})`
          )
          continue
        }
      }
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
    const defaultVariantLabel = buildVariantLabel(phone.storage_gb, phone.ram_gb)

    await pool.query(
      `UPDATE phone_variants
       SET is_default = false,
           updated_at = NOW()
       WHERE phone_id = $1
         AND label <> $2
         AND is_default = true`,
      [phoneId, defaultVariantLabel]
    )

    const variantResult = await pool.query<{ id: number }>(
      `INSERT INTO phone_variants (
         phone_id, label, ram_gb, storage_gb, is_default, is_active
       ) VALUES ($1, $2, $3, $4, true, true)
       ON CONFLICT (phone_id, label) DO UPDATE SET
         ram_gb = EXCLUDED.ram_gb,
         storage_gb = EXCLUDED.storage_gb,
         is_default = true,
         is_active = true,
         updated_at = NOW()
       RETURNING id`,
      [phoneId, defaultVariantLabel, phone.ram_gb, phone.storage_gb]
    )
    const variantId = variantResult.rows[0].id

    // Upsert seed prices â€” clear old seed prices first, then insert.
    // When --skip-prices is used, catalog truth is refreshed without
    // touching live or scraped pricing rows.
    if (!SKIP_SEED_PRICES && phone.seed_prices.length > 0) {
      await pool.query(
        `DELETE FROM prices WHERE phone_id = $1`,
        [phoneId]
      )
      for (const p of phone.seed_prices) {
        await pool.query(
          `INSERT INTO prices (phone_id, variant_id, store, price_ngn, in_stock, scraped_at, is_valid)
           VALUES ($1, $2, $3, $4, true, NOW(), true)`,
          [phoneId, variantId, p.store, p.price_ngn]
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
    console.log(`  âœ“ ${phone.name}`)
  }

  console.log(`\n[seed] ${count} phones seeded.`)
}

// ---------------------------------------------------------------------------
// MAIN
// ---------------------------------------------------------------------------

async function main(): Promise<void> {
  console.log('[seed] Starting seed...')
  console.log(`[seed] Database: ${process.env.DATABASE_URL?.split('@')[1] ?? 'unknown'}`)
  console.log(
    `[seed] Mode: ${
      SKIP_SEED_PRICES
        ? 'catalog only (existing prices untouched)'
        : 'full seed (legacy seed prices may be written)'
    }`
  )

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
    console.log('\n[seed] âœ… Seed complete.')
    console.log(`[seed] Totals: ${row.brands} brands Â· ${row.phones} phones Â· ${row.tags} tags Â· ${row.prices} prices`)
  } catch (err) {
    console.error('[seed] âœ— Seed failed:', err)
    process.exit(1)
  } finally {
    await pool.end()
  }
}

if (require.main === module) {
  void main()
}

export { main }

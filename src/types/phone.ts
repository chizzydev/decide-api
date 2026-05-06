// decide-api/src/types/phone.ts
// Core types for phones and brands.
// These mirror the database schema columns exactly —
// no guessing what shape comes back from a query.

export interface Brand {
  id: number
  name: string
  slug: string
  os_type: 'android' | 'ios'
  logo_url: string | null
  is_active: boolean
  created_at: Date
  updated_at: Date
}

export interface Phone {
  id: number
  brand_id: number
  name: string
  slug: string
  os_type: 'android' | 'ios'
  os_version: string | null

  // Display
  display_size_inches: number | null
  display_type: string | null
  display_resolution: string | null
  refresh_rate_hz: number | null

  // Processor
  chipset: string | null
  cpu_cores: number | null
  cpu_description: string | null
  gpu: string | null

  // Memory
  ram_gb: number | null
  storage_gb: number | null
  has_expandable_storage: boolean

  // Camera
  main_camera_mp: number | null
  camera_setup: string | null
  selfie_camera_mp: number | null
  has_4k_video: boolean

  // Battery
  battery_mah: number | null
  charging_speed_w: number | null
  has_wireless_charging: boolean

  // Build
  build_material: string | null
  weight_grams: number | null
  has_ip_rating: boolean
  ip_rating: string | null

  // Connectivity
  has_5g: boolean
  has_nfc: boolean
  has_dual_sim: boolean

  // Software support
  android_updates_years: number | null
  security_updates_years: number | null

  // Scores — 1 to 10
  score_battery: number
  score_camera: number
  score_performance: number
  score_build: number
  score_value: number

  // Nigerian market context
  gray_market_risk: 'low' | 'medium' | 'high'
  gray_market_note: string | null
  local_support_quality: 'good' | 'fair' | 'poor' | null
  local_support_note: string | null

  // Meta
  image_url: string | null
  manual_image_url: string | null
  manual_image_note: string | null
  exclude_from_price_attention: boolean
  price_attention_note: string | null
  is_active: boolean
  is_featured: boolean
  showcase_priority: number
  released_year: number | null
  source_id: string | null

  created_at: Date
  updated_at: Date
}

// Phone row joined with its brand name and logo —
// the shape returned by most list and detail queries
export interface PhoneWithBrand extends Phone {
  brand_name: string
  brand_logo_url: string | null
}

export interface PhoneVariant {
  id: number
  phone_id: number
  label: string
  ram_gb: number | null
  storage_gb: number | null
  is_default: boolean
  is_active: boolean
  prices: CurrentPrice[]
}

// The shape returned on a phone detail page —
// includes current prices and tags alongside the full spec sheet
export interface PhoneDetail extends PhoneWithBrand {
  prices: PriceRecord[]
  variants?: PhoneVariant[]
  tags: string[]
}

export interface PriceRecord {
  id: number
  phone_id: number
  variant_id?: number | null
  store: 'jumia'|'slot'
  price_ngn: number
  url: string | null
  in_stock: boolean
  scraped_at: Date
  variant_label?: string | null
  variant_ram_gb?: number | null
  variant_storage_gb?: number | null
}

// The latest price per store for a phone —
// what the frontend actually displays
export interface CurrentPrice {
  store: 'jumia' | 'slot'
  price_ngn: number
  url: string | null
  in_stock: boolean
  scraped_at: Date
  variant_id?: number | null
  variant_label?: string | null
  variant_ram_gb?: number | null
  variant_storage_gb?: number | null
}

export interface PhoneTag {
  id: number
  phone_id: number
  tag: string
}

// Filters accepted by the phone list endpoint
export interface PhoneFilters {
  os_type?: 'android' | 'ios'
  brand_slug?: string
  min_price?: number
  max_price?: number
  search?: string
  is_featured?: boolean
  limit?: number
  offset?: number
}

import { PHONES } from '../db/seed'
import {
  buildCatalogSeedLookupKey,
  buildCatalogSeedLookupMap,
} from './catalogSeedIdentity'

export interface CatalogSeedAuthorityComparableRow {
  brand_slug: string
  name: string
  os_type: string | null
  os_version: string | null
  display_size_inches: number | string | null
  display_type: string | null
  display_resolution: string | null
  refresh_rate_hz: number | null
  chipset: string | null
  ram_gb: number | null
  storage_gb: number | null
  has_expandable_storage: boolean | null
  main_camera_mp: number | null
  camera_setup: string | null
  selfie_camera_mp: number | null
  has_4k_video: boolean | null
  battery_mah: number | null
  charging_speed_w: number | null
  has_wireless_charging: boolean | null
  weight_grams: number | null
  has_ip_rating: boolean | null
  ip_rating: string | null
  has_5g: boolean | null
  has_nfc: boolean | null
  has_dual_sim: boolean | null
  android_updates_years: number | null
  security_updates_years: number | null
  released_year: number | null
}

type SeedAuthorityPhone = (typeof PHONES)[number]

type SeedAuthorityFieldKind = 'string' | 'number' | 'boolean'

export type SeedAuthorityFieldKey =
  | 'os_type'
  | 'os_version'
  | 'display_size_inches'
  | 'display_type'
  | 'display_resolution'
  | 'refresh_rate_hz'
  | 'chipset'
  | 'ram_gb'
  | 'storage_gb'
  | 'has_expandable_storage'
  | 'main_camera_mp'
  | 'camera_setup'
  | 'selfie_camera_mp'
  | 'has_4k_video'
  | 'battery_mah'
  | 'charging_speed_w'
  | 'has_wireless_charging'
  | 'weight_grams'
  | 'has_ip_rating'
  | 'ip_rating'
  | 'has_5g'
  | 'has_nfc'
  | 'has_dual_sim'
  | 'android_updates_years'
  | 'security_updates_years'
  | 'released_year'

export interface SeedAuthorityFieldDefinition {
  key: SeedAuthorityFieldKey
  label: string
  kind: SeedAuthorityFieldKind
}

export const SEED_AUTHORITY_FIELD_DEFINITIONS: SeedAuthorityFieldDefinition[] = [
  { key: 'os_type', label: 'OS family', kind: 'string' },
  { key: 'os_version', label: 'OS version', kind: 'string' },
  { key: 'display_size_inches', label: 'display size', kind: 'number' },
  { key: 'display_type', label: 'display type', kind: 'string' },
  { key: 'display_resolution', label: 'display resolution', kind: 'string' },
  { key: 'refresh_rate_hz', label: 'refresh rate', kind: 'number' },
  { key: 'chipset', label: 'chipset', kind: 'string' },
  { key: 'ram_gb', label: 'base RAM', kind: 'number' },
  { key: 'storage_gb', label: 'base storage', kind: 'number' },
  {
    key: 'has_expandable_storage',
    label: 'expandable storage',
    kind: 'boolean',
  },
  { key: 'main_camera_mp', label: 'main camera', kind: 'number' },
  { key: 'camera_setup', label: 'camera setup', kind: 'string' },
  { key: 'selfie_camera_mp', label: 'selfie camera', kind: 'number' },
  { key: 'has_4k_video', label: '4K video support', kind: 'boolean' },
  { key: 'battery_mah', label: 'battery size', kind: 'number' },
  { key: 'charging_speed_w', label: 'charging speed', kind: 'number' },
  {
    key: 'has_wireless_charging',
    label: 'wireless charging',
    kind: 'boolean',
  },
  { key: 'weight_grams', label: 'weight', kind: 'number' },
  { key: 'has_ip_rating', label: 'IP support flag', kind: 'boolean' },
  { key: 'ip_rating', label: 'IP rating', kind: 'string' },
  { key: 'has_5g', label: '5G support', kind: 'boolean' },
  { key: 'has_nfc', label: 'NFC support', kind: 'boolean' },
  { key: 'has_dual_sim', label: 'dual-SIM support', kind: 'boolean' },
  {
    key: 'android_updates_years',
    label: 'Android update years',
    kind: 'number',
  },
  {
    key: 'security_updates_years',
    label: 'security update years',
    kind: 'number',
  },
  { key: 'released_year', label: 'release year', kind: 'number' },
]

const SEED_AUTHORITY_PHONES_BY_KEY = buildCatalogSeedLookupMap<SeedAuthorityPhone>(
  PHONES
)

const normalizeStringValue = (value: unknown): string | null => {
  if (value == null) return null
  const normalized = String(value).trim().replace(/\s+/g, ' ').toLowerCase()
  return normalized.length > 0 ? normalized : null
}

const normalizeNumberValue = (value: unknown): number | null => {
  if (value == null || value === '') return null
  const normalized = Number(value)
  return Number.isFinite(normalized) ? normalized : null
}

const normalizeNumberValueForField = (
  key: SeedAuthorityFieldKey,
  value: unknown
): number | null => {
  const normalized = normalizeNumberValue(value)
  if (normalized == null) return null

  if (key === 'display_size_inches') {
    // The live DB column is NUMERIC(3,1), so seed values like 6.67 persist as 6.7.
    return Math.round(normalized * 10) / 10
  }

  return normalized
}

const normalizeBooleanValue = (value: unknown): boolean | null => {
  if (value == null) return null
  if (typeof value === 'boolean') return value

  const normalized = String(value).trim().toLowerCase()
  if (['true', 't', '1', 'yes'].includes(normalized)) return true
  if (['false', 'f', '0', 'no'].includes(normalized)) return false
  return null
}

const areFieldValuesEqual = (
  key: SeedAuthorityFieldKey,
  kind: SeedAuthorityFieldKind,
  left: unknown,
  right: unknown
): boolean => {
  if (kind === 'string') {
    return normalizeStringValue(left) === normalizeStringValue(right)
  }

  if (kind === 'number') {
    return (
      normalizeNumberValueForField(key, left) ===
      normalizeNumberValueForField(key, right)
    )
  }

  return normalizeBooleanValue(left) === normalizeBooleanValue(right)
}

export const getSeedAuthorityPhoneForRow = (
  row: Pick<CatalogSeedAuthorityComparableRow, 'brand_slug' | 'name'>
): SeedAuthorityPhone | null =>
  SEED_AUTHORITY_PHONES_BY_KEY.get(
    buildCatalogSeedLookupKey(row.brand_slug, row.name)
  ) ?? null

export const listSeedAuthorityDriftFields = (
  row: CatalogSeedAuthorityComparableRow
): SeedAuthorityFieldDefinition[] => {
  const seedPhone = getSeedAuthorityPhoneForRow(row)

  if (!seedPhone) return []

  return SEED_AUTHORITY_FIELD_DEFINITIONS.filter((field) => {
    const liveValue = row[field.key]
    const seedValue = seedPhone[field.key]
    return !areFieldValuesEqual(field.key, field.kind, liveValue, seedValue)
  })
}

const formatDriftLabels = (
  fields: Array<Pick<SeedAuthorityFieldDefinition, 'label'>>
): string => {
  if (fields.length === 0) return 'no fields'

  const labels = fields.map((field) => field.label)
  if (labels.length <= 3) return labels.join(', ')
  return `${labels.slice(0, 3).join(', ')}, +${labels.length - 3} more`
}

export const buildSeedAuthorityDriftDetail = (
  fields: Array<Pick<SeedAuthorityFieldDefinition, 'label'>>
): string => `Canonical seed drift on ${formatDriftLabels(fields)}.`

export const buildSeedAuthorityResyncDetail = (
  fields: Array<Pick<SeedAuthorityFieldDefinition, 'label'>>
): string => `Resynced from canonical seed: ${formatDriftLabels(fields)}.`

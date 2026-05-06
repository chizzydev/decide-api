import pool from '../config/db'
import { BRANDS, PHONES } from '../db/seed'
import { buildCatalogSeedLookupKey } from './catalogSeedIdentity'

type SeedCatalogPhone = (typeof PHONES)[number]
type SeedCatalogBrand = (typeof BRANDS)[number]

interface CatalogSeedPresenceRow {
  id: number
  name: string
  slug: string
  is_active: boolean
  is_featured: boolean
  showcase_priority: number
  brand_slug: string
  brand_name: string
}

export interface CatalogSeedMissingLivePhone {
  seed_slug: string
  brand_slug: string
  brand_name: string
  name: string
  detail: string
  restore_strategy: 'reactivate_existing' | 'insert_new'
  existing_phone_id: number | null
  existing_phone_slug: string | null
}

const SEED_PHONES_BY_SLUG = new Map<string, SeedCatalogPhone>(
  PHONES.map((phone) => [phone.slug, phone])
)

const SEED_BRANDS_BY_SLUG = new Map<string, SeedCatalogBrand>(
  BRANDS.map((brand) => [brand.slug, brand])
)

const isMergedPhoneRow = (row: Pick<CatalogSeedPresenceRow, 'name' | 'slug'>) =>
  /\[merged\]/i.test(row.name) || /-merged-\d+\b/i.test(row.slug)

const buildMissingLiveDetail = (
  seedPhone: SeedCatalogPhone,
  candidate: CatalogSeedPresenceRow | null
) => {
  if (candidate) {
    if (candidate.slug === seedPhone.slug) {
      return `Canonical seed phone is missing from the active catalog, but inactive row ${candidate.slug} can be restored in place.`
    }

    return `Canonical seed phone is missing from the active catalog. Existing inactive row ${candidate.slug} can be reconciled back to canonical slug ${seedPhone.slug}.`
  }

  return 'Canonical seed phone exists in the approved seed source but has no live phone row yet. Restore it from seed and backfill its default variant.'
}

export const getSeedPhoneBySlug = (slug: string): SeedCatalogPhone | null =>
  SEED_PHONES_BY_SLUG.get(slug) ?? null

export const getSeedBrandBySlug = (slug: string): SeedCatalogBrand | null =>
  SEED_BRANDS_BY_SLUG.get(slug) ?? null

export const listCanonicalSeedMissingLivePhones = async (): Promise<
  CatalogSeedMissingLivePhone[]
> => {
  const result = await pool.query<CatalogSeedPresenceRow>(
    `SELECT
       p.id,
       p.name,
       p.slug,
       p.is_active,
       p.is_featured,
       p.showcase_priority,
       b.slug AS brand_slug,
       b.name AS brand_name
     FROM phones p
     JOIN brands b
       ON b.id = p.brand_id`
  )

  const rows = result.rows
  const activeLiveKeys = new Set(
    rows
      .filter((row) => row.is_active && !isMergedPhoneRow(row))
      .map((row) => buildCatalogSeedLookupKey(row.brand_slug, row.name))
  )

  const rowsByKey = new Map<string, CatalogSeedPresenceRow[]>()
  for (const row of rows) {
    const key = buildCatalogSeedLookupKey(row.brand_slug, row.name)
    const existing = rowsByKey.get(key) ?? []
    existing.push(row)
    rowsByKey.set(key, existing)
  }

  return PHONES.filter(
    (seedPhone) =>
      !activeLiveKeys.has(buildCatalogSeedLookupKey(seedPhone.brand_slug, seedPhone.name))
  )
    .map((seedPhone) => {
      const key = buildCatalogSeedLookupKey(seedPhone.brand_slug, seedPhone.name)
      const candidates = rowsByKey.get(key) ?? []
      const reusableCandidate =
        candidates
          .filter((row) => !row.is_active && !isMergedPhoneRow(row) && row.slug === seedPhone.slug)
          .sort((left, right) => left.id - right.id)[0] ??
        candidates
          .filter((row) => !row.is_active && !isMergedPhoneRow(row))
          .sort((left, right) => {
            if (left.is_featured !== right.is_featured) {
              return Number(right.is_featured) - Number(left.is_featured)
            }

            if (left.showcase_priority !== right.showcase_priority) {
              return right.showcase_priority - left.showcase_priority
            }

            return left.id - right.id
          })[0] ??
        null

      return {
        seed_slug: seedPhone.slug,
        brand_slug: seedPhone.brand_slug,
        brand_name:
          reusableCandidate?.brand_name ??
          getSeedBrandBySlug(seedPhone.brand_slug)?.name ??
          seedPhone.brand_slug,
        name: seedPhone.name,
        detail: buildMissingLiveDetail(seedPhone, reusableCandidate),
        restore_strategy: reusableCandidate
          ? ('reactivate_existing' as const)
          : ('insert_new' as const),
        existing_phone_id: reusableCandidate?.id ?? null,
        existing_phone_slug: reusableCandidate?.slug ?? null,
      }
    })
    .sort((left, right) => {
      const leftSeedPhone = getSeedPhoneBySlug(left.seed_slug)
      const rightSeedPhone = getSeedPhoneBySlug(right.seed_slug)
      const featuredDiff =
        Number(rightSeedPhone?.is_featured === true) -
        Number(leftSeedPhone?.is_featured === true)

      if (featuredDiff !== 0) return featuredDiff

      const brandDiff = left.brand_name.localeCompare(right.brand_name)
      if (brandDiff !== 0) return brandDiff

      return left.name.localeCompare(right.name)
    })
}

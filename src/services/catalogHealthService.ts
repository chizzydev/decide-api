import pool from '../config/db'
import { phoneImageScrapingService } from './phoneImageScrapingService'
import { BRANDS, PHONES } from '../db/seed'
import {
  type CatalogSeedAuthorityComparableRow,
  buildSeedAuthorityDriftDetail,
  getSeedAuthorityPhoneForRow,
  listSeedAuthorityDriftFields,
} from './catalogSeedAuthority'
import {
  listCanonicalSeedMissingLivePhones,
  type CatalogSeedMissingLivePhone,
} from './catalogSeedRestoration'
import { buildCatalogSeedLookupKey } from './catalogSeedIdentity'

const STALE_PRICE_HOURS = 72
const SPOTLIGHT_LIMIT = 6

interface CatalogHealthPhoneRow extends CatalogSeedAuthorityComparableRow {
  id: number
  name: string
  slug: string
  brand_name: string
  brand_slug: string
  is_featured: boolean
  showcase_priority: number
  exclude_from_price_attention: boolean
  variant_count: number
  current_store_count: number
  has_current_jumia: boolean
  has_current_slot: boolean
  current_store_count_unbound: number
  legacy_store_count: number
  legacy_store_names: string[] | null
  freshest_scraped_at: Date | null
}

interface CatalogHealthSpotlightPhone {
  id: number
  name: string
  slug: string
  brand_name: string
  detail: string
  suggested_target_id?: number | null
  suggested_target_slug?: string | null
}

export interface CatalogHealthSummary {
  active_phones: number
  featured_phones: number
  unranked_featured_phones: number
  price_tracking_scope_phones: number
  price_attention_excluded_phones: number
  phones_with_current_prices: number
  phones_missing_current_prices: number
  stale_current_price_phones: number
  phones_with_variant_rows: number
  phones_missing_variant_rows: number
  phones_with_unbound_current_prices: number
  phones_with_legacy_prices: number
  canonical_slug_mismatch_phones: number
  phones_outside_canonical_seed: number
  duplicate_active_phone_rows: number
  canonical_seed_missing_live_phones: number
  seed_authority_drift_phones: number
  localized_images: number
  remote_only_images: number
  image_attention: number
  stale_threshold_hours: number
}

export interface CatalogHealthResult {
  summary: CatalogHealthSummary
  brand_authority: CatalogHealthBrandAuthority[]
  brand_store_truth: CatalogHealthBrandStoreTruth[]
  spotlight: {
    unranked_featured: CatalogHealthSpotlightPhone[]
    missing_prices: CatalogHealthSpotlightPhone[]
    stale_prices: CatalogHealthSpotlightPhone[]
    legacy_prices: CatalogHealthSpotlightPhone[]
    duplicate_active_phones: CatalogHealthSpotlightPhone[]
    canonical_seed_missing_live: CatalogSeedMissingLivePhone[]
    canonical_slug_mismatch: CatalogHealthSpotlightPhone[]
    seed_authority_drift: CatalogHealthSpotlightPhone[]
    noncanonical_active: CatalogHealthSpotlightPhone[]
    missing_variants: CatalogHealthSpotlightPhone[]
    unbound_current_prices: CatalogHealthSpotlightPhone[]
    image_attention: CatalogHealthSpotlightPhone[]
  }
  operator_queue: CatalogHealthOperatorDecision[]
}

export interface CatalogHealthBrandAuthority {
  brand_slug: string
  brand_name: string
  seed_phone_count: number
  active_live_phone_count: number
  missing_live_seed_phone_count: number
  duplicate_active_phone_count: number
  canonical_slug_mismatch_count: number
  seed_authority_drift_count: number
  noncanonical_active_phone_count: number
  missing_variant_phone_count: number
  current_price_gap_count: number
  image_attention_count: number
  coverage_percent: number
  authority_gap_score: number
  spotlight: {
    missing_live_seed: CatalogSeedMissingLivePhone[]
    duplicate_active: CatalogHealthSpotlightPhone[]
    canonical_slug_mismatch: CatalogHealthSpotlightPhone[]
    seed_authority_drift: CatalogHealthSpotlightPhone[]
    noncanonical_active: CatalogHealthSpotlightPhone[]
  }
}

export interface CatalogHealthBrandStoreTruth {
  brand_slug: string
  brand_name: string
  tracked_scope_phone_count: number
  phones_with_current_prices: number
  phones_missing_current_prices: number
  stale_current_price_count: number
  phones_with_unbound_current_prices: number
  phones_missing_variants: number
  phones_with_both_store_offers: number
  phones_with_single_store_offer: number
  phones_with_no_store_offer: number
  jumia_current_offer_phones: number
  slot_current_offer_phones: number
  truth_gap_score: number
  spotlight: {
    missing_prices: CatalogHealthSpotlightPhone[]
    stale_prices: CatalogHealthSpotlightPhone[]
    unbound_current_prices: CatalogHealthSpotlightPhone[]
  }
}

export type CatalogHealthOperatorLane = 'pricing' | 'images' | 'showcase' | 'catalog'

export type CatalogHealthOperatorRecommendation =
  | 'exclude_price_attention'
  | 'review_price_attention'
  | 'delete_legacy_prices'
  | 'repair_canonical_slug'
  | 'backfill_variant_rows'
  | 'repair_unbound_current_prices'
  | 'merge_duplicate_phone'
  | 'resync_seed_authority'
  | 'deactivate_noncanonical_phone'
  | 'upload_manual_image'
  | 'repair_missing_local_image'
  | 'localize_image'
  | 'fix_showcase_priority'

export interface CatalogHealthOperatorDecision {
  id: number
  name: string
  slug: string
  brand_name: string
  lane: CatalogHealthOperatorLane
  recommendation: CatalogHealthOperatorRecommendation
  detail: string
  priority: number
  additional_issue_count?: number
  additional_lanes?: CatalogHealthOperatorLane[]
  suggested_target_id?: number | null
  suggested_target_slug?: string | null
}

interface SeedPhoneReference {
  brand_slug: string
  name: string
  slug: string
}

interface DuplicateActivePhoneResolution {
  source: CatalogHealthPhoneRow
  target: CatalogHealthPhoneRow
  detail: string
}

interface SeedAuthorityDriftResolution {
  row: CatalogHealthPhoneRow
  detail: string
}

interface CanonicalSlugMismatchResolution {
  row: CatalogHealthPhoneRow
  canonical_slug: string
  detail: string
}

const CANONICAL_SEED_PHONE_REFERENCES = new Map<string, SeedPhoneReference>(
  PHONES.map((phone) => [
    buildCatalogSeedLookupKey(phone.brand_slug, phone.name),
    {
      brand_slug: phone.brand_slug,
      name: phone.name,
      slug: phone.slug,
    },
  ])
)

const SEED_BRAND_NAMES = new Map<string, string>(
  BRANDS.map((brand) => [brand.slug, brand.name])
)

const countSeedPhonesByBrand = () => {
  const counts = new Map<string, number>()

  for (const phone of PHONES) {
    counts.set(phone.brand_slug, (counts.get(phone.brand_slug) ?? 0) + 1)
  }

  return counts
}

const SEED_PHONE_COUNTS_BY_BRAND = countSeedPhonesByBrand()

const formatFreshnessDetail = (value: Date | null): string => {
  if (!value) {
    return 'No current normalized store offer yet'
  }

  return `Freshest current check: ${value.toLocaleDateString('en-NG', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })}`
}

const roundCoveragePercent = (value: number): number =>
  Number(value.toFixed(1))

const toSpotlightPhone = (
  row: CatalogHealthPhoneRow,
  detail: string,
  options?: {
    suggested_target_id?: number | null
    suggested_target_slug?: string | null
  }
): CatalogHealthSpotlightPhone => ({
  id: row.id,
  name: row.name,
  slug: row.slug,
  brand_name: row.brand_name,
  detail,
  suggested_target_id: options?.suggested_target_id ?? null,
  suggested_target_slug: options?.suggested_target_slug ?? null,
})

const getCanonicalSeedSlug = (row: Pick<CatalogHealthPhoneRow, 'brand_slug' | 'name'>) =>
  CANONICAL_SEED_PHONE_REFERENCES.get(
    buildCatalogSeedLookupKey(row.brand_slug, row.name)
  )?.slug ?? null

const getDuplicateTargetScore = (
  row: CatalogHealthPhoneRow,
  canonicalSeedSlug: string | null
) => {
  let score = 0

  if (canonicalSeedSlug && row.slug === canonicalSeedSlug) score += 1000
  score += row.current_store_count * 120
  score -= row.current_store_count_unbound * 25
  score += row.variant_count * 40
  score += row.is_featured ? 30 : 0
  score += Math.min(row.showcase_priority, 100)
  score -= row.legacy_store_count * 10
  score += row.freshest_scraped_at ? 5 : 0

  return score
}

const buildDuplicateActivePhoneResolutions = (
  rows: CatalogHealthPhoneRow[]
): DuplicateActivePhoneResolution[] => {
  const groups = new Map<string, CatalogHealthPhoneRow[]>()

  for (const row of rows) {
    const key = buildCatalogSeedLookupKey(row.brand_slug, row.name)
    const existing = groups.get(key) ?? []
    existing.push(row)
    groups.set(key, existing)
  }

  const resolutions: DuplicateActivePhoneResolution[] = []

  for (const groupRows of groups.values()) {
    if (groupRows.length <= 1) continue

    const canonicalSeedSlug = getCanonicalSeedSlug(groupRows[0])
    const ordered = [...groupRows].sort((left, right) => {
      const scoreDiff =
        getDuplicateTargetScore(right, canonicalSeedSlug) -
        getDuplicateTargetScore(left, canonicalSeedSlug)

      if (scoreDiff !== 0) return scoreDiff
      return left.id - right.id
    })

    const [target, ...sources] = ordered

    for (const source of sources) {
      resolutions.push({
        source,
        target,
        detail: `Active duplicate row for the same ${source.brand_name} model. Keep ${target.slug} as the canonical live phone and merge this row into it before prices, variants, or images split again.`,
      })
    }
  }

  return resolutions
}

const buildSeedAuthorityDriftResolutions = (
  rows: CatalogHealthPhoneRow[]
): SeedAuthorityDriftResolution[] =>
  rows
    .map((row) => {
      const seedPhone = getSeedAuthorityPhoneForRow(row)

      if (!seedPhone || row.slug !== seedPhone.slug) {
        return null
      }

      const driftFields = listSeedAuthorityDriftFields(row)
      if (driftFields.length === 0) return null

      return {
        row,
        detail: buildSeedAuthorityDriftDetail(driftFields),
      }
    })
    .filter((value): value is SeedAuthorityDriftResolution => value !== null)

const buildCanonicalSlugMismatchResolutions = (
  rows: CatalogHealthPhoneRow[],
  excludedIds: Set<number>
): CanonicalSlugMismatchResolution[] =>
  rows
    .map((row) => {
      if (excludedIds.has(row.id)) return null

      const seedPhone = getSeedAuthorityPhoneForRow(row)

      if (!seedPhone || row.slug === seedPhone.slug) {
        return null
      }

      return {
        row,
        canonical_slug: seedPhone.slug,
        detail: `Canonical seed still maps this ${row.brand_name} phone to ${seedPhone.slug}, but the live row currently uses ${row.slug}. Repair the slug before treating this row as a leftover or manual exception.`,
      }
    })
    .filter((value): value is CanonicalSlugMismatchResolution => value !== null)

const buildBrandAuthorityGapScore = (metrics: {
  missing_live_seed_phone_count: number
  duplicate_active_phone_count: number
  canonical_slug_mismatch_count: number
  seed_authority_drift_count: number
  noncanonical_active_phone_count: number
  missing_variant_phone_count: number
  current_price_gap_count: number
  image_attention_count: number
}) =>
  metrics.missing_live_seed_phone_count * 40 +
  metrics.duplicate_active_phone_count * 32 +
  metrics.canonical_slug_mismatch_count * 24 +
  metrics.noncanonical_active_phone_count * 24 +
  metrics.seed_authority_drift_count * 18 +
  metrics.missing_variant_phone_count * 12 +
  metrics.current_price_gap_count * 8 +
  metrics.image_attention_count * 4

const buildBrandStoreTruthGapScore = (metrics: {
  phones_missing_current_prices: number
  stale_current_price_count: number
  phones_with_unbound_current_prices: number
  phones_missing_variants: number
  phones_with_single_store_offer: number
}) =>
  metrics.phones_missing_current_prices * 24 +
  metrics.phones_with_unbound_current_prices * 18 +
  metrics.stale_current_price_count * 14 +
  metrics.phones_missing_variants * 10 +
  metrics.phones_with_single_store_offer * 5

const collapseOperatorQueue = (
  decisions: CatalogHealthOperatorDecision[],
  limit: number
): CatalogHealthOperatorDecision[] => {
  const grouped = new Map<number, CatalogHealthOperatorDecision[]>()

  for (const decision of decisions) {
    const existing = grouped.get(decision.id) ?? []
    existing.push(decision)
    grouped.set(decision.id, existing)
  }

  return Array.from(grouped.values())
    .map((group) => {
      const ordered = [...group].sort((left, right) => {
        if (left.priority !== right.priority) {
          return right.priority - left.priority
        }

        if (left.lane !== right.lane) {
          return left.lane.localeCompare(right.lane)
        }

        return left.recommendation.localeCompare(right.recommendation)
      })

      const [primary, ...rest] = ordered

      return {
        ...primary,
        additional_issue_count: rest.length,
        additional_lanes: Array.from(new Set(rest.map((decision) => decision.lane))),
      }
    })
    .sort((left, right) => {
      if (left.priority !== right.priority) {
        return right.priority - left.priority
      }

      if ((left.additional_issue_count ?? 0) !== (right.additional_issue_count ?? 0)) {
        return (right.additional_issue_count ?? 0) - (left.additional_issue_count ?? 0)
      }

      return left.name.localeCompare(right.name)
    })
    .slice(0, limit)
}

export const catalogHealthService = {
  getCatalogHealth: async (): Promise<CatalogHealthResult> => {
    const rowsResult = await pool.query<CatalogHealthPhoneRow>(
      `WITH latest_variant_prices AS (
         SELECT
           pr.phone_id,
           pr.store,
           pr.variant_id,
           pr.price_ngn,
           pr.in_stock,
           pr.scraped_at,
           ROW_NUMBER() OVER (
             PARTITION BY pr.phone_id, pr.store, COALESCE(pr.variant_id, -1)
             ORDER BY pr.scraped_at DESC, pr.price_ngn ASC
           ) AS variant_rank
         FROM prices pr
         WHERE pr.price_ngn > 0
           AND pr.is_valid = true
           AND pr.store IN ('jumia', 'slot')
       ),
       current_store_offers AS (
         SELECT
           lvp.phone_id,
           lvp.store,
           lvp.variant_id,
           lvp.price_ngn,
           lvp.in_stock,
           lvp.scraped_at,
           ROW_NUMBER() OVER (
             PARTITION BY lvp.phone_id, lvp.store
             ORDER BY lvp.in_stock DESC, lvp.price_ngn ASC, lvp.scraped_at DESC
           ) AS store_rank
         FROM latest_variant_prices lvp
         WHERE lvp.variant_rank = 1
       ),
       active_variant_counts AS (
         SELECT
           pv.phone_id,
           COUNT(*)::int AS variant_count
         FROM phone_variants pv
         WHERE pv.is_active = true
         GROUP BY pv.phone_id
       ),
       legacy_valid_store_rows AS (
         SELECT
           pr.phone_id,
           LOWER(pr.store) AS store
         FROM prices pr
         WHERE pr.price_ngn > 0
           AND pr.is_valid = true
           AND NOT (LOWER(pr.store) = ANY(ARRAY['jumia', 'slot']))
         GROUP BY pr.phone_id, LOWER(pr.store)
       ),
       legacy_valid_store_counts AS (
         SELECT
           lvsr.phone_id,
           COUNT(*)::int AS legacy_store_count,
           ARRAY_AGG(lvsr.store ORDER BY lvsr.store)::text[] AS legacy_store_names
         FROM legacy_valid_store_rows lvsr
         GROUP BY lvsr.phone_id
       )
       SELECT
         p.id,
         p.name,
        p.slug,
        b.name AS brand_name,
        b.slug AS brand_slug,
        p.is_featured,
        p.showcase_priority,
        p.exclude_from_price_attention,
        p.os_type,
        p.os_version,
        p.display_size_inches::double precision AS display_size_inches,
        p.display_type,
        p.display_resolution,
        p.refresh_rate_hz,
        p.chipset,
        p.ram_gb,
        p.storage_gb,
        p.has_expandable_storage,
        p.main_camera_mp,
        p.camera_setup,
        p.selfie_camera_mp,
        p.has_4k_video,
        p.battery_mah,
        p.charging_speed_w,
        p.has_wireless_charging,
        p.weight_grams,
        p.has_ip_rating,
        p.ip_rating,
        p.has_5g,
        p.has_nfc,
        p.has_dual_sim,
        p.android_updates_years,
        p.security_updates_years,
        p.released_year,
        COALESCE(avc.variant_count, 0)::int AS variant_count,
        COUNT(*) FILTER (WHERE cso.store_rank = 1)::int AS current_store_count,
        COALESCE(BOOL_OR(cso.store = 'jumia' AND cso.store_rank = 1), false) AS has_current_jumia,
        COALESCE(BOOL_OR(cso.store = 'slot' AND cso.store_rank = 1), false) AS has_current_slot,
         COUNT(*) FILTER (
           WHERE cso.store_rank = 1
             AND cso.variant_id IS NULL
         )::int AS current_store_count_unbound,
         COALESCE(lvsc.legacy_store_count, 0)::int AS legacy_store_count,
         lvsc.legacy_store_names,
         MAX(cso.scraped_at) FILTER (WHERE cso.store_rank = 1) AS freshest_scraped_at
       FROM phones p
       JOIN brands b
         ON b.id = p.brand_id
       LEFT JOIN active_variant_counts avc
         ON avc.phone_id = p.id
       LEFT JOIN legacy_valid_store_counts lvsc
         ON lvsc.phone_id = p.id
       LEFT JOIN current_store_offers cso
         ON cso.phone_id = p.id
       WHERE p.is_active = true
       GROUP BY
        p.id,
        p.name,
        p.slug,
        b.name,
        b.slug,
        p.is_featured,
        p.showcase_priority,
        p.exclude_from_price_attention,
        p.os_type,
        p.os_version,
        p.display_size_inches,
        p.display_type,
        p.display_resolution,
        p.refresh_rate_hz,
        p.chipset,
        p.ram_gb,
        p.storage_gb,
        p.has_expandable_storage,
        p.main_camera_mp,
        p.camera_setup,
        p.selfie_camera_mp,
        p.has_4k_video,
        p.battery_mah,
        p.charging_speed_w,
        p.has_wireless_charging,
        p.weight_grams,
        p.has_ip_rating,
        p.ip_rating,
        p.has_5g,
        p.has_nfc,
        p.has_dual_sim,
        p.android_updates_years,
        p.security_updates_years,
        p.released_year,
        avc.variant_count,
        lvsc.legacy_store_count,
        lvsc.legacy_store_names
       ORDER BY
         p.is_featured DESC,
         p.showcase_priority DESC,
         p.name ASC`
    )

    const [imageAudit, missingCanonicalSeedLivePhones] = await Promise.all([
      phoneImageScrapingService.auditImages(),
      listCanonicalSeedMissingLivePhones(),
    ])
    const rows = rowsResult.rows
    const rowsById = new Map(rows.map((row) => [row.id, row]))
    const staleCutoff = Date.now() - STALE_PRICE_HOURS * 60 * 60 * 1000
    const priceTrackingScopeRows = rows.filter(
      (row) => row.exclude_from_price_attention !== true
    )

    const unrankedFeatured = rows.filter(
      (row) => row.is_featured && row.showcase_priority <= 0
    )
    const missingPrices = priceTrackingScopeRows.filter(
      (row) => row.current_store_count === 0
    )
    const stalePrices = priceTrackingScopeRows.filter(
      (row) =>
        row.current_store_count > 0 &&
        row.freshest_scraped_at !== null &&
        new Date(row.freshest_scraped_at).getTime() < staleCutoff
    )
    const legacyPrices = rows.filter((row) => row.legacy_store_count > 0)
    const duplicateActivePhoneResolutions = buildDuplicateActivePhoneResolutions(rows)
    const seedAuthorityDriftResolutions = buildSeedAuthorityDriftResolutions(rows)
    const duplicateSourceIds = new Set(
      duplicateActivePhoneResolutions.map((resolution) => resolution.source.id)
    )
    const canonicalSlugMismatchResolutions =
      buildCanonicalSlugMismatchResolutions(rows, duplicateSourceIds)
    const canonicalSlugMismatchIds = new Set(
      canonicalSlugMismatchResolutions.map((resolution) => resolution.row.id)
    )
    const nonCanonicalActive = rows.filter(
      (row) =>
        !duplicateSourceIds.has(row.id) &&
        !canonicalSlugMismatchIds.has(row.id) &&
        getCanonicalSeedSlug(row) === null
    )
    const missingVariants = rows.filter((row) => row.variant_count === 0)
    const unboundCurrentPrices = rows.filter(
      (row) => row.current_store_count_unbound > 0
    )
    const brandSlugs = new Set<string>([
      ...Array.from(SEED_PHONE_COUNTS_BY_BRAND.keys()),
      ...rows.map((row) => row.brand_slug),
      ...missingCanonicalSeedLivePhones.map((row) => row.brand_slug),
    ])

    const summary: CatalogHealthSummary = {
      active_phones: rows.length,
      featured_phones: rows.filter((row) => row.is_featured).length,
      unranked_featured_phones: unrankedFeatured.length,
      price_tracking_scope_phones: priceTrackingScopeRows.length,
      price_attention_excluded_phones: rows.filter(
        (row) => row.exclude_from_price_attention
      ).length,
      phones_with_current_prices: priceTrackingScopeRows.filter(
        (row) => row.current_store_count > 0
      ).length,
      phones_missing_current_prices: missingPrices.length,
      stale_current_price_phones: stalePrices.length,
      phones_with_variant_rows: rows.filter((row) => row.variant_count > 0).length,
      phones_missing_variant_rows: missingVariants.length,
      phones_with_unbound_current_prices: unboundCurrentPrices.length,
      phones_with_legacy_prices: legacyPrices.length,
      canonical_slug_mismatch_phones: canonicalSlugMismatchResolutions.length,
      phones_outside_canonical_seed: nonCanonicalActive.length,
      duplicate_active_phone_rows: duplicateActivePhoneResolutions.length,
      canonical_seed_missing_live_phones: missingCanonicalSeedLivePhones.length,
      seed_authority_drift_phones: seedAuthorityDriftResolutions.length,
      localized_images: imageAudit.summary.resolved_local,
      remote_only_images: imageAudit.summary.resolved_external,
      image_attention:
        imageAudit.summary.resolved_external +
        imageAudit.summary.missing_local_file +
        imageAudit.summary.fallback +
        imageAudit.summary.missing,
      stale_threshold_hours: STALE_PRICE_HOURS,
    }

    const rawOperatorQueue: CatalogHealthOperatorDecision[] = [
      ...missingPrices.map((row) => ({
        id: row.id,
        name: row.name,
        slug: row.slug,
        brand_name: row.brand_name,
        lane: 'pricing' as const,
        recommendation: 'exclude_price_attention' as const,
        detail:
          'Still missing a current normalized store offer after cleanup. Decide whether to exclude this phone from the pricing lane or keep researching its live store coverage.',
        priority: 100,
      })),
      ...stalePrices.map((row) => ({
        id: row.id,
        name: row.name,
        slug: row.slug,
        brand_name: row.brand_name,
        lane: 'pricing' as const,
        recommendation: 'review_price_attention' as const,
        detail: `${formatFreshnessDetail(
          row.freshest_scraped_at
        )}. Review whether this phone still belongs in the active pricing lane.`,
        priority: 82,
      })),
      ...legacyPrices.map((row) => ({
        id: row.id,
        name: row.name,
        slug: row.slug,
        brand_name: row.brand_name,
        lane: 'pricing' as const,
        recommendation: 'delete_legacy_prices' as const,
        detail: `Legacy valid price row${
          row.legacy_store_count === 1 ? '' : 's'
        } still exist for ${row.legacy_store_names?.join(', ') ?? 'untracked stores'}. Delete them so admin pricing truth stays aligned to the tracked-store lane.`,
        priority: 84,
      })),
      ...unboundCurrentPrices.map((row) => ({
        id: row.id,
        name: row.name,
        slug: row.slug,
        brand_name: row.brand_name,
        lane: 'pricing' as const,
        recommendation: 'repair_unbound_current_prices' as const,
        detail: `${row.current_store_count_unbound} current tracked-store offer${
          row.current_store_count_unbound === 1 ? '' : 's'
        } still lack variant binding. Repair them so current price truth stops depending on unbound rows.`,
        priority: 92,
      })),
      ...missingVariants.map((row) => ({
        id: row.id,
        name: row.name,
        slug: row.slug,
        brand_name: row.brand_name,
        lane: 'catalog' as const,
        recommendation: 'backfill_variant_rows' as const,
        detail:
          'This phone still has no active variant rows. Backfill its default variant so price sync, compare, and alert flows can bind configuration truth cleanly.',
        priority: 81,
      })),
      ...duplicateActivePhoneResolutions.map((resolution) => ({
        id: resolution.source.id,
        name: resolution.source.name,
        slug: resolution.source.slug,
        brand_name: resolution.source.brand_name,
        lane: 'catalog' as const,
        recommendation: 'merge_duplicate_phone' as const,
        detail: resolution.detail,
        priority: 97,
        suggested_target_id: resolution.target.id,
        suggested_target_slug: resolution.target.slug,
      })),
      ...canonicalSlugMismatchResolutions.map((resolution) => ({
        id: resolution.row.id,
        name: resolution.row.name,
        slug: resolution.row.slug,
        brand_name: resolution.row.brand_name,
        lane: 'catalog' as const,
        recommendation: 'repair_canonical_slug' as const,
        detail: resolution.detail,
        priority: 89,
      })),
      ...seedAuthorityDriftResolutions.map((resolution) => ({
        id: resolution.row.id,
        name: resolution.row.name,
        slug: resolution.row.slug,
        brand_name: resolution.row.brand_name,
        lane: 'catalog' as const,
        recommendation: 'resync_seed_authority' as const,
        detail: `${resolution.detail} Restore the live row from canonical seed so the catalog stays aligned to our approved source of truth.`,
        priority: 78,
      })),
      ...nonCanonicalActive.map((row) => ({
        id: row.id,
        name: row.name,
        slug: row.slug,
        brand_name: row.brand_name,
        lane: 'catalog' as const,
        recommendation: 'deactivate_noncanonical_phone' as const,
        detail:
          'This phone is still active in the live DB but its current slug is missing from the canonical seed source. Renamed manual rows can show up here too, so review carefully before treating it as a leftover.',
        priority: 86,
      })),
      ...unrankedFeatured.map((row) => ({
        id: row.id,
        name: row.name,
        slug: row.slug,
        brand_name: row.brand_name,
        lane: 'showcase' as const,
        recommendation: 'fix_showcase_priority' as const,
        detail:
          'Featured showcase phone still has priority 0. Rank it intentionally so homepage and starter surfaces stay curated.',
        priority: 55,
      })),
      ...imageAudit.rows
        .filter((row) => row.health_status !== 'resolved_local')
        .map((row) => {
          const phoneRow = rowsById.get(row.id)

          if (row.health_status === 'resolved_external') {
            return {
              id: row.id,
              name: row.name,
              slug: row.slug,
              brand_name: phoneRow?.brand_name ?? 'Image health',
              lane: 'images' as const,
              recommendation: row.manual_override
                ? ('upload_manual_image' as const)
                : ('localize_image' as const),
              detail: row.manual_override
                ? 'Manual override still depends on a remote image. Upload a stable local copy so the catalog stops depending on an external URL.'
                : 'Remote-only image is still live. Localize it now, or upload a stronger local image if the current source is not trustworthy enough to keep.',
              priority: row.manual_override ? 96 : 74,
            }
          }

          if (row.health_status === 'missing_local_file') {
            return {
              id: row.id,
              name: row.name,
              slug: row.slug,
              brand_name: phoneRow?.brand_name ?? 'Image health',
              lane: 'images' as const,
              recommendation: 'repair_missing_local_image' as const,
              detail: row.manual_override
                ? 'Manual local override points at a missing file. Repair it first; if automation still cannot restore a stable asset, then re-upload a manual image.'
                : 'Current local image file is missing on disk. Repair it first; if automation still cannot restore it cleanly, then pin a manual replacement.',
              priority: row.manual_override ? 98 : 92,
            }
          }

          return {
            id: row.id,
            name: row.name,
            slug: row.slug,
            brand_name: phoneRow?.brand_name ?? 'Image health',
            lane: 'images' as const,
            recommendation: 'upload_manual_image' as const,
            detail:
              row.health_status === 'fallback'
                ? 'Still on the fallback image after cleanup. Upload a stable local phone image if scraping keeps surfacing accessories or placeholders.'
                : 'No image resolved yet. Upload a stable local phone image to stop fallback churn on this phone.',
            priority: row.health_status === 'fallback' ? 90 : 88,
          }
        }),
    ]
      .sort((left, right) => {
        if (left.priority !== right.priority) {
          return right.priority - left.priority
        }

        return left.name.localeCompare(right.name)
      })
    const operatorQueue = collapseOperatorQueue(rawOperatorQueue, 12)

    const brandAuthority: CatalogHealthBrandAuthority[] = Array.from(brandSlugs)
      .map((brandSlug) => {
        const brandRows = rows.filter((row) => row.brand_slug === brandSlug)
        const brandMissingLiveSeed = missingCanonicalSeedLivePhones.filter(
          (row) => row.brand_slug === brandSlug
        )
        const brandDuplicateResolutions = duplicateActivePhoneResolutions.filter(
          (resolution) => resolution.source.brand_slug === brandSlug
        )
        const brandCanonicalSlugMismatchResolutions =
          canonicalSlugMismatchResolutions.filter(
            (resolution) => resolution.row.brand_slug === brandSlug
          )
        const brandSeedAuthorityDriftResolutions =
          seedAuthorityDriftResolutions.filter(
            (resolution) => resolution.row.brand_slug === brandSlug
          )
        const brandNonCanonicalActive = nonCanonicalActive.filter(
          (row) => row.brand_slug === brandSlug
        )
        const brandMissingVariants = missingVariants.filter(
          (row) => row.brand_slug === brandSlug
        )
        const brandMissingPrices = missingPrices.filter(
          (row) => row.brand_slug === brandSlug
        )
        const brandImageAttention = imageAudit.rows.filter((row) => {
          if (row.health_status === 'resolved_local') return false
          return rowsById.get(row.id)?.brand_slug === brandSlug
        })
        const seedPhoneCount = SEED_PHONE_COUNTS_BY_BRAND.get(brandSlug) ?? 0
        const coveragePercent =
          seedPhoneCount > 0
            ? roundCoveragePercent(
                ((seedPhoneCount - brandMissingLiveSeed.length) / seedPhoneCount) * 100
              )
            : 100
        const authorityGapScore = buildBrandAuthorityGapScore({
          missing_live_seed_phone_count: brandMissingLiveSeed.length,
          duplicate_active_phone_count: brandDuplicateResolutions.length,
          canonical_slug_mismatch_count:
            brandCanonicalSlugMismatchResolutions.length,
          seed_authority_drift_count: brandSeedAuthorityDriftResolutions.length,
          noncanonical_active_phone_count: brandNonCanonicalActive.length,
          missing_variant_phone_count: brandMissingVariants.length,
          current_price_gap_count: brandMissingPrices.length,
          image_attention_count: brandImageAttention.length,
        })

        return {
          brand_slug: brandSlug,
          brand_name:
            brandRows[0]?.brand_name ??
            brandMissingLiveSeed[0]?.brand_name ??
            SEED_BRAND_NAMES.get(brandSlug) ??
            brandSlug,
          seed_phone_count: seedPhoneCount,
          active_live_phone_count: brandRows.length,
          missing_live_seed_phone_count: brandMissingLiveSeed.length,
          duplicate_active_phone_count: brandDuplicateResolutions.length,
          canonical_slug_mismatch_count:
            brandCanonicalSlugMismatchResolutions.length,
          seed_authority_drift_count: brandSeedAuthorityDriftResolutions.length,
          noncanonical_active_phone_count: brandNonCanonicalActive.length,
          missing_variant_phone_count: brandMissingVariants.length,
          current_price_gap_count: brandMissingPrices.length,
          image_attention_count: brandImageAttention.length,
          coverage_percent: coveragePercent,
          authority_gap_score: authorityGapScore,
          spotlight: {
            missing_live_seed: brandMissingLiveSeed.slice(0, 5),
            duplicate_active: brandDuplicateResolutions
              .slice(0, 3)
              .map((resolution) =>
                toSpotlightPhone(resolution.source, resolution.detail, {
                  suggested_target_id: resolution.target.id,
                  suggested_target_slug: resolution.target.slug,
                })
              ),
            canonical_slug_mismatch: brandCanonicalSlugMismatchResolutions
              .slice(0, 3)
              .map((resolution) =>
                toSpotlightPhone(resolution.row, resolution.detail)
              ),
            seed_authority_drift: brandSeedAuthorityDriftResolutions
              .slice(0, 3)
              .map((resolution) =>
                toSpotlightPhone(resolution.row, resolution.detail)
              ),
            noncanonical_active: brandNonCanonicalActive
              .slice(0, 3)
              .map((row) =>
                toSpotlightPhone(
                  row,
                  'Active in the live DB but no longer maps to any canonical seed phone by brand and name'
                )
              ),
          },
        }
      })
      .filter(
        (brand) =>
          brand.seed_phone_count > 0 ||
          brand.active_live_phone_count > 0 ||
          brand.authority_gap_score > 0
      )
      .sort((left, right) => {
        if (left.authority_gap_score !== right.authority_gap_score) {
          return right.authority_gap_score - left.authority_gap_score
        }

        if (left.missing_live_seed_phone_count !== right.missing_live_seed_phone_count) {
          return (
            right.missing_live_seed_phone_count - left.missing_live_seed_phone_count
          )
        }

        return left.brand_name.localeCompare(right.brand_name)
      })

    const brandStoreTruth: CatalogHealthBrandStoreTruth[] = Array.from(brandSlugs)
      .map((brandSlug) => {
        const brandScopeRows = priceTrackingScopeRows.filter(
          (row) => row.brand_slug === brandSlug
        )
        const brandMissingPrices = missingPrices.filter(
          (row) => row.brand_slug === brandSlug
        )
        const brandStalePrices = stalePrices.filter(
          (row) => row.brand_slug === brandSlug
        )
        const brandUnboundCurrentPrices = unboundCurrentPrices.filter(
          (row) => row.brand_slug === brandSlug
        )
        const brandMissingVariants = missingVariants.filter(
          (row) => row.brand_slug === brandSlug
        )
        const phonesWithBothStoreOffers = brandScopeRows.filter(
          (row) => row.has_current_jumia && row.has_current_slot
        )
        const phonesWithSingleStoreOffer = brandScopeRows.filter(
          (row) =>
            (row.has_current_jumia ? 1 : 0) + (row.has_current_slot ? 1 : 0) === 1
        )
        const truthGapScore = buildBrandStoreTruthGapScore({
          phones_missing_current_prices: brandMissingPrices.length,
          stale_current_price_count: brandStalePrices.length,
          phones_with_unbound_current_prices: brandUnboundCurrentPrices.length,
          phones_missing_variants: brandMissingVariants.length,
          phones_with_single_store_offer: phonesWithSingleStoreOffer.length,
        })

        return {
          brand_slug: brandSlug,
          brand_name:
            brandScopeRows[0]?.brand_name ??
            SEED_BRAND_NAMES.get(brandSlug) ??
            brandSlug,
          tracked_scope_phone_count: brandScopeRows.length,
          phones_with_current_prices: brandScopeRows.filter(
            (row) => row.current_store_count > 0
          ).length,
          phones_missing_current_prices: brandMissingPrices.length,
          stale_current_price_count: brandStalePrices.length,
          phones_with_unbound_current_prices: brandUnboundCurrentPrices.length,
          phones_missing_variants: brandMissingVariants.length,
          phones_with_both_store_offers: phonesWithBothStoreOffers.length,
          phones_with_single_store_offer: phonesWithSingleStoreOffer.length,
          phones_with_no_store_offer: brandMissingPrices.length,
          jumia_current_offer_phones: brandScopeRows.filter(
            (row) => row.has_current_jumia
          ).length,
          slot_current_offer_phones: brandScopeRows.filter(
            (row) => row.has_current_slot
          ).length,
          truth_gap_score: truthGapScore,
          spotlight: {
            missing_prices: brandMissingPrices
              .slice(0, 3)
              .map((row) =>
                toSpotlightPhone(row, 'No current normalized store offer yet')
              ),
            stale_prices: brandStalePrices
              .slice(0, 3)
              .map((row) =>
                toSpotlightPhone(
                  row,
                  formatFreshnessDetail(row.freshest_scraped_at)
                )
              ),
            unbound_current_prices: brandUnboundCurrentPrices
              .slice(0, 3)
              .map((row) =>
                toSpotlightPhone(
                  row,
                  `${row.current_store_count_unbound} current store offer${
                    row.current_store_count_unbound === 1 ? '' : 's'
                  } still missing variant binding`
                )
              ),
          },
        }
      })
      .filter(
        (brand) => brand.tracked_scope_phone_count > 0 || brand.truth_gap_score > 0
      )
      .sort((left, right) => {
        if (left.truth_gap_score !== right.truth_gap_score) {
          return right.truth_gap_score - left.truth_gap_score
        }

        if (left.phones_missing_current_prices !== right.phones_missing_current_prices) {
          return right.phones_missing_current_prices - left.phones_missing_current_prices
        }

        return left.brand_name.localeCompare(right.brand_name)
      })

    return {
      summary,
      brand_authority: brandAuthority,
      brand_store_truth: brandStoreTruth,
      spotlight: {
        unranked_featured: unrankedFeatured
          .slice(0, SPOTLIGHT_LIMIT)
          .map((row) =>
            toSpotlightPhone(row, 'Featured, but showcase priority is still 0')
          ),
        missing_prices: missingPrices
          .slice(0, SPOTLIGHT_LIMIT)
          .map((row) => toSpotlightPhone(row, 'No current normalized store offer yet')),
        stale_prices: stalePrices
          .slice(0, SPOTLIGHT_LIMIT)
          .map((row) => toSpotlightPhone(row, formatFreshnessDetail(row.freshest_scraped_at))),
        legacy_prices: legacyPrices
          .slice(0, SPOTLIGHT_LIMIT)
          .map((row) =>
            toSpotlightPhone(
              row,
              `Legacy valid price row${
                row.legacy_store_count === 1 ? '' : 's'
              } still exist for ${row.legacy_store_names?.join(', ') ?? 'untracked stores'}`
            )
          ),
        duplicate_active_phones: duplicateActivePhoneResolutions
          .slice(0, SPOTLIGHT_LIMIT)
          .map((resolution) =>
            toSpotlightPhone(resolution.source, resolution.detail, {
              suggested_target_id: resolution.target.id,
              suggested_target_slug: resolution.target.slug,
            })
          ),
        canonical_seed_missing_live: missingCanonicalSeedLivePhones.slice(
          0,
          SPOTLIGHT_LIMIT
        ),
        canonical_slug_mismatch: canonicalSlugMismatchResolutions
          .slice(0, SPOTLIGHT_LIMIT)
          .map((resolution) =>
            toSpotlightPhone(resolution.row, resolution.detail)
          ),
        seed_authority_drift: seedAuthorityDriftResolutions
          .slice(0, SPOTLIGHT_LIMIT)
          .map((resolution) =>
            toSpotlightPhone(resolution.row, resolution.detail)
          ),
        noncanonical_active: nonCanonicalActive
          .slice(0, SPOTLIGHT_LIMIT)
          .map((row) =>
            toSpotlightPhone(
              row,
              'Active in the live DB but no longer maps to any canonical seed phone by brand and name'
            )
          ),
        missing_variants: missingVariants
          .slice(0, SPOTLIGHT_LIMIT)
          .map((row) => toSpotlightPhone(row, 'No active variants yet')),
        unbound_current_prices: unboundCurrentPrices
          .slice(0, SPOTLIGHT_LIMIT)
          .map((row) =>
            toSpotlightPhone(
              row,
              `${row.current_store_count_unbound} current store offer${
                row.current_store_count_unbound === 1 ? '' : 's'
              } still missing variant binding`
            )
          ),
        image_attention: imageAudit.rows
          .filter((row) => row.health_status !== 'resolved_local')
          .slice(0, SPOTLIGHT_LIMIT)
          .map((row) => ({
            id: row.id,
            name: row.name,
            slug: row.slug,
            brand_name: 'Image health',
            detail:
              row.health_status === 'resolved_external'
                ? row.manual_override
                  ? 'Manual override is still remote-only; localize it for long-term stability'
                  : 'Remote-only image; localize it for stability'
                : row.health_status === 'missing_local_file'
                ? row.manual_override
                  ? 'Manual local override points at a file that is missing on disk; repair or re-upload it'
                  : 'DB points at a local image that is missing on disk; repair it now'
                : row.health_status === 'fallback'
                ? 'Still on fallback image'
                : 'No image resolved yet',
          })),
      },
      operator_queue: operatorQueue,
    }
  },
}

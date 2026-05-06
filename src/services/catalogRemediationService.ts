import pool from '../config/db'
import { buildVariantLabel } from '../db/seed'
import { phoneImageScrapingService } from './phoneImageScrapingService'
import { runPriceSyncForPhones } from '../jobs/priceSync'
import {
  type CatalogSeedAuthorityComparableRow,
  SEED_AUTHORITY_FIELD_DEFINITIONS,
  buildSeedAuthorityResyncDetail,
  getSeedAuthorityPhoneForRow,
  listSeedAuthorityDriftFields,
} from './catalogSeedAuthority'
import {
  getSeedBrandBySlug,
  getSeedPhoneBySlug,
  listCanonicalSeedMissingLivePhones,
} from './catalogSeedRestoration'

type CatalogRemediationAction =
  | 'normalize_showcase'
  | 'restore_missing_canonical_seed_phones'
  | 'repair_canonical_slugs'
  | 'backfill_variants'
  | 'repair_unbound_current_prices'
  | 'resync_seed_authority'
  | 'repair_missing_local_images'
  | 'localize_remote_images'
  | 'refresh_price_attention'
  | 'delete_legacy_prices'
  | 'repopulate_fallback_images'

type CatalogRemediationItemStatus = 'updated' | 'skipped' | 'failed'

interface CatalogRemediationPhoneRow {
  id: number
  name: string
  slug: string
}

interface CatalogSeedAuthorityPhoneRow
  extends CatalogRemediationPhoneRow,
    CatalogSeedAuthorityComparableRow {}

export interface CatalogRemediationItem extends CatalogRemediationPhoneRow {
  status: CatalogRemediationItemStatus
  detail: string
}

export interface CatalogRemediationResult {
  action: CatalogRemediationAction
  processed: number
  updated: number
  skipped: number
  failed: number
  items: CatalogRemediationItem[]
  message: string
}

const DEFAULT_BATCH_LIMIT = 24
const PRICE_ATTENTION_LIMIT = 12
const FALLBACK_IMAGE_LIMIT = 12
const LEGACY_PRICE_LIMIT = 24
const STALE_PRICE_HOURS = 72
const TRACKED_PRICE_STORES = ['jumia', 'slot'] as const
const SEED_RESTORE_PHONE_COLUMNS = [
  'brand_id',
  'name',
  'slug',
  'os_type',
  'os_version',
  'display_size_inches',
  'display_type',
  'display_resolution',
  'refresh_rate_hz',
  'chipset',
  'ram_gb',
  'storage_gb',
  'has_expandable_storage',
  'main_camera_mp',
  'camera_setup',
  'selfie_camera_mp',
  'has_4k_video',
  'battery_mah',
  'charging_speed_w',
  'has_wireless_charging',
  'weight_grams',
  'has_ip_rating',
  'ip_rating',
  'has_5g',
  'has_nfc',
  'has_dual_sim',
  'android_updates_years',
  'security_updates_years',
  'score_battery',
  'score_camera',
  'score_performance',
  'score_build',
  'score_value',
  'gray_market_risk',
  'gray_market_note',
  'local_support_quality',
  'local_support_note',
  'is_active',
  'is_featured',
  'released_year',
] as const
const SEED_AUTHORITY_UPDATE_SQL = `
  UPDATE phones
  SET ${SEED_AUTHORITY_FIELD_DEFINITIONS.map(
    (field, index) => `${field.key} = $${index + 2}`
  ).join(', ')},
      updated_at = NOW()
  WHERE id = $1
`
const SEED_AUTHORITY_SLUG_REPAIR_SQL = `
  UPDATE phones
  SET slug = $2,
      ${SEED_AUTHORITY_FIELD_DEFINITIONS.map(
        (field, index) => `${field.key} = $${index + 3}`
      ).join(', ')},
      updated_at = NOW()
  WHERE id = $1
`
const SEED_RESTORE_PHONE_INSERT_SQL = `
  INSERT INTO phones (${SEED_RESTORE_PHONE_COLUMNS.join(', ')})
  VALUES (${SEED_RESTORE_PHONE_COLUMNS.map((_, index) => `$${index + 1}`).join(', ')})
  RETURNING id
`
const SEED_RESTORE_PHONE_UPDATE_SQL = `
  UPDATE phones
  SET ${SEED_RESTORE_PHONE_COLUMNS.map(
    (column, index) => `${column} = $${index + 2}`
  ).join(', ')},
      updated_at = NOW()
  WHERE id = $1
`

const buildSeedRestorePhoneValues = (
  brandId: number,
  seedPhone: NonNullable<ReturnType<typeof getSeedPhoneBySlug>>
) => [
  brandId,
  seedPhone.name,
  seedPhone.slug,
  seedPhone.os_type,
  seedPhone.os_version,
  seedPhone.display_size_inches,
  seedPhone.display_type,
  seedPhone.display_resolution,
  seedPhone.refresh_rate_hz,
  seedPhone.chipset,
  seedPhone.ram_gb,
  seedPhone.storage_gb,
  seedPhone.has_expandable_storage,
  seedPhone.main_camera_mp,
  seedPhone.camera_setup,
  seedPhone.selfie_camera_mp,
  seedPhone.has_4k_video,
  seedPhone.battery_mah,
  seedPhone.charging_speed_w,
  seedPhone.has_wireless_charging,
  seedPhone.weight_grams,
  seedPhone.has_ip_rating,
  seedPhone.ip_rating,
  seedPhone.has_5g,
  seedPhone.has_nfc,
  seedPhone.has_dual_sim,
  seedPhone.android_updates_years,
  seedPhone.security_updates_years,
  seedPhone.score_battery,
  seedPhone.score_camera,
  seedPhone.score_performance,
  seedPhone.score_build,
  seedPhone.score_value,
  seedPhone.gray_market_risk,
  seedPhone.gray_market_note,
  seedPhone.local_support_quality,
  seedPhone.local_support_note,
  true,
  seedPhone.is_featured,
  seedPhone.released_year,
]

interface CatalogSeedRestoreExistingPhoneRow extends CatalogRemediationPhoneRow {
  is_active: boolean
  is_featured: boolean
  showcase_priority: number
  brand_slug: string
}

type TrackedPriceStore = (typeof TRACKED_PRICE_STORES)[number]

interface UnboundCurrentPriceRepairTarget extends CatalogRemediationPhoneRow {
  store: TrackedPriceStore
  active_variant_count: number
  default_variant_id: number | null
  ram_gb: number | null
  storage_gb: number | null
}

interface UnboundPriceWinnerRow {
  id: number
  price_ngn: number
  url: string | null
  in_stock: boolean
  scraped_at: Date
}

interface CurrentTrackedStoreBindingRow {
  variant_id: number | null
}

interface ActiveVariantRow {
  id: number
  label: string
  is_default: boolean
}

type Queryable = {
  query: <T = unknown>(text: string, params?: unknown[]) => Promise<{ rows: T[]; rowCount: number | null }>
}

const isMergedPhoneRow = (
  row: Pick<CatalogSeedRestoreExistingPhoneRow, 'name' | 'slug'>
) => /\[merged\]/i.test(row.name) || /-merged-\d+\b/i.test(row.slug)

const listUnboundCurrentPriceRepairTargets = async ({
  limit,
  phoneIds,
}: {
  limit: number
  phoneIds: number[]
}): Promise<UnboundCurrentPriceRepairTarget[]> => {
  const requestedPhoneIds = Array.from(
    new Set(phoneIds.filter((value) => Number.isFinite(value) && value > 0))
  )

  const result = await pool.query<UnboundCurrentPriceRepairTarget>(
    `WITH latest_variant_prices AS (
       SELECT
         pr.phone_id,
         LOWER(pr.store) AS store,
         pr.variant_id,
         pr.price_ngn,
         pr.in_stock,
         pr.scraped_at,
         ROW_NUMBER() OVER (
           PARTITION BY pr.phone_id, LOWER(pr.store), COALESCE(pr.variant_id, -1)
           ORDER BY pr.scraped_at DESC, pr.price_ngn ASC
         ) AS variant_rank
       FROM prices pr
       WHERE pr.price_ngn > 0
         AND pr.is_valid = true
         AND LOWER(pr.store) = ANY($1::text[])
     ),
     current_store_offers AS (
       SELECT
         lvp.phone_id,
         lvp.store,
         lvp.variant_id,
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
         COUNT(*)::int AS active_variant_count,
         MAX(CASE WHEN pv.is_default THEN pv.id END)::int AS default_variant_id
       FROM phone_variants pv
       WHERE pv.is_active = true
       GROUP BY pv.phone_id
     )
     SELECT
       p.id,
       p.name,
       p.slug,
       cso.store::text AS store,
       COALESCE(avc.active_variant_count, 0)::int AS active_variant_count,
       avc.default_variant_id,
       p.ram_gb,
       p.storage_gb
     FROM current_store_offers cso
     JOIN phones p
       ON p.id = cso.phone_id
     LEFT JOIN active_variant_counts avc
       ON avc.phone_id = p.id
     WHERE p.is_active = true
       AND cso.store_rank = 1
       AND cso.variant_id IS NULL
       AND ($2::bigint[] = '{}'::bigint[] OR p.id = ANY($2::bigint[]))
     ORDER BY p.is_featured DESC, p.showcase_priority DESC, p.name ASC, cso.store ASC
     LIMIT $3`,
    [TRACKED_PRICE_STORES, requestedPhoneIds, limit]
  )

  return result.rows.map((row) => ({
    ...row,
    id: Number(row.id),
    active_variant_count: Number(row.active_variant_count ?? 0),
    default_variant_id:
      row.default_variant_id == null ? null : Number(row.default_variant_id),
    ram_gb: row.ram_gb == null ? null : Number(row.ram_gb),
    storage_gb: row.storage_gb == null ? null : Number(row.storage_gb),
  }))
}

const getCurrentTrackedStoreBindingState = async (
  db: Queryable,
  phoneId: number,
  store: TrackedPriceStore
): Promise<'bound' | 'unbound' | 'missing'> => {
  const result = await db.query<CurrentTrackedStoreBindingRow>(
    `WITH latest_variant_prices AS (
       SELECT
         pr.variant_id,
         pr.price_ngn,
         pr.in_stock,
         pr.scraped_at,
         ROW_NUMBER() OVER (
           PARTITION BY COALESCE(pr.variant_id, -1)
           ORDER BY pr.scraped_at DESC, pr.price_ngn ASC
         ) AS variant_rank
       FROM prices pr
       WHERE pr.phone_id = $1
         AND LOWER(pr.store) = $2
         AND pr.price_ngn > 0
         AND pr.is_valid = true
     ),
     current_store_offer AS (
       SELECT
         lvp.variant_id,
         ROW_NUMBER() OVER (
           ORDER BY lvp.in_stock DESC, lvp.price_ngn ASC, lvp.scraped_at DESC
         ) AS store_rank
       FROM latest_variant_prices lvp
       WHERE lvp.variant_rank = 1
     )
     SELECT variant_id
     FROM current_store_offer
     WHERE store_rank = 1
     LIMIT 1`,
    [phoneId, store]
  )

  if (result.rows.length === 0) return 'missing'
  return result.rows[0].variant_id == null ? 'unbound' : 'bound'
}

const getBestValidUnboundPrice = async (
  db: Queryable,
  phoneId: number,
  store: TrackedPriceStore
): Promise<UnboundPriceWinnerRow | null> => {
  const result = await db.query<UnboundPriceWinnerRow>(
    `SELECT
       pr.id,
       pr.price_ngn,
       pr.url,
       pr.in_stock,
       pr.scraped_at
     FROM prices pr
     WHERE pr.phone_id = $1
       AND LOWER(pr.store) = $2
       AND pr.variant_id IS NULL
       AND pr.price_ngn > 0
       AND pr.is_valid = true
     ORDER BY pr.in_stock DESC, pr.price_ngn ASC, pr.scraped_at DESC
     LIMIT 1`,
    [phoneId, store]
  )

  return result.rows[0] ?? null
}

const ensureDefaultVariantForPhone = async (
  db: Queryable,
  {
    phoneId,
    ramGb,
    storageGb,
  }: {
    phoneId: number
    ramGb: number | null
    storageGb: number | null
  }
): Promise<{
  variantId: number
  label: string
  action: 'created' | 'promoted' | 'kept'
}> => {
  const activeVariants = await db.query<ActiveVariantRow>(
    `SELECT id, label, is_default
     FROM phone_variants
     WHERE phone_id = $1
       AND is_active = true
     ORDER BY is_default DESC, id ASC`,
    [phoneId]
  )

  const defaultVariant = activeVariants.rows.find((variant) => variant.is_default)
  if (defaultVariant) {
    return {
      variantId: Number(defaultVariant.id),
      label: defaultVariant.label,
      action: 'kept',
    }
  }

  const firstActiveVariant = activeVariants.rows[0]
  if (firstActiveVariant) {
    await db.query(
      `UPDATE phone_variants
       SET is_default = false,
           updated_at = NOW()
       WHERE phone_id = $1
         AND is_default = true`,
      [phoneId]
    )

    await db.query(
      `UPDATE phone_variants
       SET is_default = true,
           updated_at = NOW()
       WHERE id = $1`,
      [firstActiveVariant.id]
    )

    return {
      variantId: Number(firstActiveVariant.id),
      label: firstActiveVariant.label,
      action: 'promoted',
    }
  }

  const label = buildVariantLabel(storageGb, ramGb)

  await db.query(
    `UPDATE phone_variants
     SET is_default = false,
         updated_at = NOW()
     WHERE phone_id = $1`,
    [phoneId]
  )

  const insertResult = await db.query<{ id: number; label: string }>(
    `INSERT INTO phone_variants (
       phone_id,
       label,
       ram_gb,
       storage_gb,
       is_default,
       is_active
     )
     VALUES ($1, $2, $3, $4, true, true)
     ON CONFLICT (phone_id, label)
     DO UPDATE SET
       ram_gb = EXCLUDED.ram_gb,
       storage_gb = EXCLUDED.storage_gb,
       is_default = true,
       is_active = true,
       updated_at = NOW()
     RETURNING id, label`,
    [phoneId, label, ramGb, storageGb]
  )

  return {
    variantId: Number(insertResult.rows[0].id),
    label: insertResult.rows[0].label,
    action: 'created',
  }
}

const invalidateValidUnboundPrices = async (
  db: Queryable,
  phoneId: number,
  store: TrackedPriceStore,
  reason: string
): Promise<number> => {
  const result = await db.query(
    `UPDATE prices
     SET is_valid = false,
         invalid_reason = $3,
         scraped_at = NOW()
     WHERE phone_id = $1
       AND LOWER(store) = $2
       AND variant_id IS NULL
       AND price_ngn > 0
       AND is_valid = true`,
    [phoneId, store, reason]
  )

  return result.rowCount ?? 0
}

const upsertBoundPriceFromUnboundWinner = async (
  db: Queryable,
  phoneId: number,
  variantId: number,
  store: TrackedPriceStore,
  winner: UnboundPriceWinnerRow
): Promise<void> => {
  await db.query(
    `INSERT INTO prices (
       phone_id,
       variant_id,
       store,
       price_ngn,
       url,
       in_stock,
       scraped_at,
       is_valid,
       invalid_reason
     )
     VALUES ($1, $2, $3, $4, $5, $6, NOW(), true, NULL)
     ON CONFLICT (phone_id, variant_id, store)
     DO UPDATE SET
       price_ngn = EXCLUDED.price_ngn,
       url = EXCLUDED.url,
       in_stock = EXCLUDED.in_stock,
       scraped_at = NOW(),
       is_valid = true,
       invalid_reason = NULL`,
    [phoneId, variantId, store, winner.price_ngn, winner.url, winner.in_stock]
  )
}

export const catalogRemediationService = {
  normalizeFeaturedShowcase: async (): Promise<CatalogRemediationResult> => {
    const result = await pool.query<
      CatalogRemediationPhoneRow & { showcase_priority: number }
    >(
      `SELECT id, name, slug, showcase_priority
       FROM phones
       WHERE is_active = true
         AND is_featured = true
       ORDER BY
         CASE WHEN showcase_priority > 0 THEN 0 ELSE 1 END ASC,
         showcase_priority DESC,
         name ASC`
    )

    const phones = result.rows
    const client = await pool.connect()
    const items: CatalogRemediationItem[] = []
    let updated = 0

    try {
      await client.query('BEGIN')

      phones.forEach((phone, index) => {
        const desiredPriority = phones.length - index

        if (phone.showcase_priority === desiredPriority) {
          items.push({
            id: phone.id,
            name: phone.name,
            slug: phone.slug,
            status: 'skipped',
            detail: `Already ranked at ${desiredPriority}`,
          })
          return
        }

        updated += 1
      })

      for (let index = 0; index < phones.length; index += 1) {
        const phone = phones[index]
        const desiredPriority = phones.length - index

        if (phone.showcase_priority === desiredPriority) continue

        await client.query(
          `UPDATE phones
           SET showcase_priority = $1,
               updated_at = NOW()
           WHERE id = $2`,
          [desiredPriority, phone.id]
        )

        items.push({
          id: phone.id,
          name: phone.name,
          slug: phone.slug,
          status: 'updated',
          detail: `Showcase priority set to ${desiredPriority}`,
        })
      }

      await client.query('COMMIT')
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }

    return {
      action: 'normalize_showcase',
      processed: phones.length,
      updated,
      skipped: items.filter((item) => item.status === 'skipped').length,
      failed: 0,
      items,
      message:
        phones.length === 0
          ? 'No featured phones needed showcase normalization.'
          : updated === 0
          ? 'Featured showcase order was already normalized.'
          : `Normalized showcase priorities across ${phones.length} featured phones.`,
    }
  },

  restoreMissingCanonicalSeedPhones: async ({
    limit = DEFAULT_BATCH_LIMIT,
    seedSlugs = [],
  }: {
    limit?: number
    seedSlugs?: string[]
  } = {}): Promise<CatalogRemediationResult> => {
    const requestedSeedSlugs = Array.from(
      new Set(
        seedSlugs
          .map((value) => String(value).trim().toLowerCase())
          .filter((value) => value.length > 0)
      )
    )
    const missingTargets = await listCanonicalSeedMissingLivePhones()
    const targetSlugs =
      requestedSeedSlugs.length > 0
        ? requestedSeedSlugs
        : missingTargets.slice(0, limit).map((target) => target.seed_slug)

    const client = await pool.connect()
    const items: CatalogRemediationItem[] = []
    let updated = 0
    let skipped = 0
    let failed = 0

    try {
      await client.query('BEGIN')

      for (const seedSlug of targetSlugs) {
        const seedPhone = getSeedPhoneBySlug(seedSlug)

        if (!seedPhone) {
          failed += 1
          items.push({
            id: 0,
            name: seedSlug,
            slug: seedSlug,
            status: 'failed',
            detail: 'Slug is not part of the canonical seed source.',
          })
          continue
        }

        const seedBrand = getSeedBrandBySlug(seedPhone.brand_slug)

        if (!seedBrand) {
          failed += 1
          items.push({
            id: 0,
            name: seedPhone.name,
            slug: seedPhone.slug,
            status: 'failed',
            detail: `Brand ${seedPhone.brand_slug} is missing from the canonical seed source.`,
          })
          continue
        }

        let savepointCreated = false

        try {
          await client.query('SAVEPOINT restore_missing_seed_phone')
          savepointCreated = true

          const brandResult = await client.query<{ id: number }>(
            `INSERT INTO brands (name, slug, os_type, logo_url)
             VALUES ($1, $2, $3, $4)
             ON CONFLICT (slug) DO UPDATE SET
               name = EXCLUDED.name,
               os_type = EXCLUDED.os_type,
               logo_url = EXCLUDED.logo_url,
               updated_at = NOW()
             RETURNING id`,
            [
              seedBrand.name,
              seedBrand.slug,
              seedBrand.os_type,
              seedBrand.logo_url,
            ]
          )
          const brandId = Number(brandResult.rows[0]?.id)

          const existingByName = await client.query<CatalogSeedRestoreExistingPhoneRow>(
            `SELECT
               p.id,
               p.name,
               p.slug,
               p.is_active,
               p.is_featured,
               p.showcase_priority,
               b.slug AS brand_slug
             FROM phones p
             JOIN brands b
               ON b.id = p.brand_id
             WHERE b.slug = $1
               AND LOWER(p.name) = LOWER($2)
             ORDER BY
               CASE WHEN p.slug = $3 THEN 0 ELSE 1 END,
               p.is_active DESC,
               p.is_featured DESC,
               p.showcase_priority DESC,
               p.id ASC`,
            [seedPhone.brand_slug, seedPhone.name, seedPhone.slug]
          )

          const slugOwnerResult = await client.query<{
            id: number
            name: string
            brand_slug: string
          }>(
            `SELECT
               p.id,
               p.name,
               b.slug AS brand_slug
             FROM phones p
             JOIN brands b
               ON b.id = p.brand_id
             WHERE p.slug = $1
             LIMIT 1`,
            [seedPhone.slug]
          )

          const slugOwner = slugOwnerResult.rows[0]

          if (
            slugOwner &&
            (slugOwner.brand_slug !== seedPhone.brand_slug ||
              slugOwner.name.toLowerCase() !== seedPhone.name.toLowerCase())
          ) {
            throw new Error(
              `Canonical slug ${seedPhone.slug} already belongs to ${slugOwner.name}.`
            )
          }

          const activeLiveRows = existingByName.rows.filter(
            (row) => row.is_active && !isMergedPhoneRow(row)
          )

          if (activeLiveRows.length > 0) {
            skipped += 1
            items.push({
              id: Number(activeLiveRows[0].id),
              name: seedPhone.name,
              slug: activeLiveRows[0].slug,
              status: 'skipped',
              detail:
                'Canonical phone is already present in the active live catalog.',
            })
            continue
          }

          const reusableCandidate =
            existingByName.rows.find(
              (row) =>
                !row.is_active &&
                !isMergedPhoneRow(row) &&
                row.slug === seedPhone.slug
            ) ??
            existingByName.rows.find(
              (row) => !row.is_active && !isMergedPhoneRow(row)
            ) ??
            null

          const phoneValues = buildSeedRestorePhoneValues(brandId, seedPhone)
          let phoneId = 0
          let restoreDetail = ''

          if (reusableCandidate) {
            await client.query(SEED_RESTORE_PHONE_UPDATE_SQL, [
              reusableCandidate.id,
              ...phoneValues,
            ])
            phoneId = Number(reusableCandidate.id)
            restoreDetail =
              reusableCandidate.slug === seedPhone.slug
                ? 'Restored canonical inactive row from seed'
                : `Restored existing inactive row ${reusableCandidate.slug} and reconciled it to canonical slug ${seedPhone.slug}`
          } else {
            const insertResult = await client.query<{ id: number }>(
              SEED_RESTORE_PHONE_INSERT_SQL,
              phoneValues
            )
            phoneId = Number(insertResult.rows[0]?.id)
            restoreDetail = 'Inserted canonical phone from seed into the live catalog'
          }

          const defaultVariantLabel = buildVariantLabel(
            seedPhone.storage_gb,
            seedPhone.ram_gb
          )

          await client.query(
            `UPDATE phone_variants
             SET is_default = false,
                 updated_at = NOW()
             WHERE phone_id = $1
               AND label <> $2
               AND is_default = true`,
            [phoneId, defaultVariantLabel]
          )

          await client.query(
            `INSERT INTO phone_variants (
               phone_id,
               label,
               ram_gb,
               storage_gb,
               is_default,
               is_active
             )
             VALUES ($1, $2, $3, $4, true, true)
             ON CONFLICT (phone_id, label)
             DO UPDATE SET
               ram_gb = EXCLUDED.ram_gb,
               storage_gb = EXCLUDED.storage_gb,
               is_default = true,
               is_active = true,
               updated_at = NOW()`,
            [phoneId, defaultVariantLabel, seedPhone.ram_gb, seedPhone.storage_gb]
          )

          await client.query(`DELETE FROM phone_tags WHERE phone_id = $1`, [phoneId])
          for (const tag of seedPhone.tags) {
            await client.query(
              `INSERT INTO phone_tags (phone_id, tag)
               VALUES ($1, $2)`,
              [phoneId, tag]
            )
          }

          updated += 1
          items.push({
            id: phoneId,
            name: seedPhone.name,
            slug: seedPhone.slug,
            status: 'updated',
            detail: `${restoreDetail}; default variant synced as ${defaultVariantLabel}; refreshed ${seedPhone.tags.length} canonical tag${
              seedPhone.tags.length === 1 ? '' : 's'
            }`,
          })
        } catch (error) {
          if (savepointCreated) {
            await client.query(
              'ROLLBACK TO SAVEPOINT restore_missing_seed_phone'
            )
          }

          failed += 1
          items.push({
            id: 0,
            name: seedPhone.name,
            slug: seedPhone.slug,
            status: 'failed',
            detail:
              error instanceof Error
                ? error.message
                : 'Failed to restore canonical seed phone',
          })
        } finally {
          if (savepointCreated) {
            await client.query('RELEASE SAVEPOINT restore_missing_seed_phone')
          }
        }
      }

      await client.query('COMMIT')
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }

    return {
      action: 'restore_missing_canonical_seed_phones',
      processed: targetSlugs.length,
      updated,
      skipped,
      failed,
      items,
      message:
        targetSlugs.length === 0
          ? requestedSeedSlugs.length > 0
            ? 'Selected canonical seed phones are already present in the live catalog.'
            : 'No canonical seed phones are currently missing from the live catalog.'
          : `Restored ${updated} canonical seed phone${
              updated === 1 ? '' : 's'
            } into the live catalog.`,
    }
  },

  backfillMissingVariants: async ({
    limit = DEFAULT_BATCH_LIMIT,
    phoneIds = [],
  }: {
    limit?: number
    phoneIds?: number[]
  } = {}): Promise<CatalogRemediationResult> => {
    const requestedPhoneIds = Array.from(
      new Set(
        phoneIds
          .map((value) => Number(value))
          .filter((value) => Number.isFinite(value) && value > 0)
      )
    )
    const result = await pool.query<
      CatalogRemediationPhoneRow & {
        ram_gb: number | null
        storage_gb: number | null
      }
    >(
      `SELECT
         p.id,
         p.name,
         p.slug,
         p.ram_gb,
         p.storage_gb
       FROM phones p
       WHERE p.is_active = true
         AND NOT EXISTS (
           SELECT 1
           FROM phone_variants pv
           WHERE pv.phone_id = p.id
             AND pv.is_active = true
         )
         AND ($2::bigint[] = '{}'::bigint[] OR p.id = ANY($2::bigint[]))
       ORDER BY p.is_featured DESC, p.showcase_priority DESC, p.name ASC
       LIMIT $1`,
      [limit, requestedPhoneIds]
    )

    const phones = result.rows
    const client = await pool.connect()
    const items: CatalogRemediationItem[] = []
    let updated = 0
    let failed = 0

    try {
      await client.query('BEGIN')

      for (const phone of phones) {
        const label = buildVariantLabel(phone.storage_gb, phone.ram_gb)
        let savepointCreated = false

        try {
          await client.query('SAVEPOINT backfill_variant_phone')
          savepointCreated = true

          await client.query(
            `UPDATE phone_variants
             SET is_default = false,
                 updated_at = NOW()
             WHERE phone_id = $1`,
            [phone.id]
          )

          await client.query(
            `INSERT INTO phone_variants (
               phone_id,
               label,
               ram_gb,
               storage_gb,
               is_default,
               is_active
             )
             VALUES ($1, $2, $3, $4, true, true)
             ON CONFLICT (phone_id, label)
             DO UPDATE SET
               ram_gb = EXCLUDED.ram_gb,
               storage_gb = EXCLUDED.storage_gb,
               is_default = true,
               is_active = true,
               updated_at = NOW()`,
            [phone.id, label, phone.ram_gb, phone.storage_gb]
          )

          updated += 1
          items.push({
            id: phone.id,
            name: phone.name,
            slug: phone.slug,
            status: 'updated',
            detail: `Default variant backfilled as ${label}`,
          })
        } catch (error) {
          if (savepointCreated) {
            await client.query('ROLLBACK TO SAVEPOINT backfill_variant_phone')
          }
          failed += 1
          items.push({
            id: phone.id,
            name: phone.name,
            slug: phone.slug,
            status: 'failed',
            detail:
              error instanceof Error
                ? error.message
                : 'Failed to backfill default variant',
          })
        } finally {
          if (savepointCreated) {
            await client.query('RELEASE SAVEPOINT backfill_variant_phone')
          }
        }
      }

      await client.query('COMMIT')
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }

    return {
      action: 'backfill_variants',
      processed: phones.length,
      updated,
      skipped: 0,
      failed,
      items,
      message:
        phones.length === 0
          ? requestedPhoneIds.length > 0
            ? 'Selected phones already have active variants, or they are no longer active.'
            : 'No active phones are still missing default variants.'
          : `Backfilled default variants for ${updated} phone${
              updated === 1 ? '' : 's'
            }.`,
    }
  },

  repairUnboundCurrentPrices: async ({
    limit = DEFAULT_BATCH_LIMIT,
    phoneIds = [],
  }: {
    limit?: number
    phoneIds?: number[]
  } = {}): Promise<CatalogRemediationResult> => {
    const requestedPhoneIds = Array.from(
      new Set(
        phoneIds
          .map((value) => Number(value))
          .filter((value) => Number.isFinite(value) && value > 0)
      )
    )

    const targets = await listUnboundCurrentPriceRepairTargets({
      limit,
      phoneIds: requestedPhoneIds,
    })

    const phonesToSync = Array.from(
      new Map(targets.map((target) => [target.id, { id: target.id, name: target.name }])).values()
    )

    if (phonesToSync.length > 0) {
      await runPriceSyncForPhones(phonesToSync)
    }

    const groupedTargets = new Map<number, UnboundCurrentPriceRepairTarget[]>()
    for (const target of targets) {
      const existing = groupedTargets.get(target.id) ?? []
      existing.push(target)
      groupedTargets.set(target.id, existing)
    }

    const client = await pool.connect()
    const items: CatalogRemediationItem[] = []
    let updated = 0
    let skipped = 0
    let failed = 0

    try {
      await client.query('BEGIN')

      for (const [phoneId, phoneTargets] of groupedTargets.entries()) {
        const phone = phoneTargets[0]
        const storeNotes: string[] = []
        let phoneFailed = false
        let phoneUpdated = false

        for (const target of phoneTargets) {
          let savepointCreated = false

          try {
            await client.query('SAVEPOINT repair_unbound_current_store')
            savepointCreated = true

            const currentState = await getCurrentTrackedStoreBindingState(
              client,
              phoneId,
              target.store
            )

            if (currentState === 'bound') {
              const invalidatedCount = await invalidateValidUnboundPrices(
                client,
                phoneId,
                target.store,
                'variant_binding_repaired'
              )

              phoneUpdated = phoneUpdated || invalidatedCount > 0
              storeNotes.push(
                invalidatedCount > 0
                  ? `${target.store}: retired ${invalidatedCount} lingering unbound row${
                      invalidatedCount === 1 ? '' : 's'
                    } after bound offer repair`
                  : `${target.store}: binding already repaired`
              )
              continue
            }

            if (currentState === 'unbound' && target.active_variant_count <= 1) {
              const ensuredVariant = await ensureDefaultVariantForPhone(client, {
                phoneId,
                ramGb: target.ram_gb,
                storageGb: target.storage_gb,
              })
              const winner = await getBestValidUnboundPrice(client, phoneId, target.store)

              if (!winner) {
                throw new Error(
                  `${target.store}: no valid unbound price row remained to rebind`
                )
              }

              await upsertBoundPriceFromUnboundWinner(
                client,
                phoneId,
                ensuredVariant.variantId,
                target.store,
                winner
              )
              const invalidatedCount = await invalidateValidUnboundPrices(
                client,
                phoneId,
                target.store,
                'variant_binding_repaired'
              )

              phoneUpdated = true
              const variantRepairDetail =
                ensuredVariant.action === 'created'
                  ? `after creating default variant ${ensuredVariant.label}`
                  : ensuredVariant.action === 'promoted'
                  ? `after marking ${ensuredVariant.label} as default`
                  : `to ${ensuredVariant.label}`
              storeNotes.push(
                `${target.store}: rebound ${variantRepairDetail} and retired ${invalidatedCount} unbound row${
                  invalidatedCount === 1 ? '' : 's'
                }`
              )
              continue
            }

            if (currentState === 'missing') {
              storeNotes.push(
                `${target.store}: no current valid tracked offer remained after refresh`
              )
              continue
            }

            throw new Error(
              `${target.store}: still ambiguous after refresh because this phone has ${target.active_variant_count} active variants`
            )
          } catch (error) {
            if (savepointCreated) {
              await client.query('ROLLBACK TO SAVEPOINT repair_unbound_current_store')
            }

            phoneFailed = true
            storeNotes.push(
              error instanceof Error
                ? error.message
                : `${target.store}: failed to repair variant binding`
            )
          } finally {
            if (savepointCreated) {
              await client.query('RELEASE SAVEPOINT repair_unbound_current_store')
            }
          }
        }

        if (phoneFailed) {
          failed += 1
          items.push({
            id: phone.id,
            name: phone.name,
            slug: phone.slug,
            status: 'failed',
            detail: storeNotes.join('; '),
          })
          continue
        }

        if (phoneUpdated) {
          updated += 1
          items.push({
            id: phone.id,
            name: phone.name,
            slug: phone.slug,
            status: 'updated',
            detail: storeNotes.join('; '),
          })
          continue
        }

        skipped += 1
        items.push({
          id: phone.id,
          name: phone.name,
          slug: phone.slug,
          status: 'skipped',
          detail: storeNotes.join('; '),
        })
      }

      await client.query('COMMIT')
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }

    return {
      action: 'repair_unbound_current_prices',
      processed: groupedTargets.size,
      updated,
      skipped,
      failed,
      items,
      message:
        groupedTargets.size === 0
          ? requestedPhoneIds.length > 0
            ? 'Selected phones no longer have unbound current tracked-store offers.'
            : 'No active phones currently have unbound tracked-store offers.'
          : `Repaired tracked-store variant binding for ${updated} phone${
              updated === 1 ? '' : 's'
            }.`,
    }
  },

  repairCanonicalSlugs: async ({
    limit = DEFAULT_BATCH_LIMIT,
    phoneIds = [],
  }: {
    limit?: number
    phoneIds?: number[]
  } = {}): Promise<CatalogRemediationResult> => {
    const result = await pool.query<CatalogSeedAuthorityPhoneRow>(
      `SELECT
         p.id,
         p.name,
         p.slug,
         b.slug AS brand_slug,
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
         p.released_year
       FROM phones p
       JOIN brands b
         ON b.id = p.brand_id
       WHERE p.is_active = true
       ORDER BY p.is_featured DESC, p.showcase_priority DESC, p.name ASC`
    )

    const requestedPhoneIds = Array.from(
      new Set(
        phoneIds
          .map((value) => Number(value))
          .filter((value) => Number.isFinite(value) && value > 0)
      )
    )

    const targets = result.rows
      .filter(
        (row) =>
          requestedPhoneIds.length === 0 || requestedPhoneIds.includes(Number(row.id))
      )
      .map((row) => {
        const seedPhone = getSeedAuthorityPhoneForRow(row)

        if (!seedPhone || row.slug === seedPhone.slug) {
          return null
        }

        return {
          row,
          seedPhone,
          driftFields: listSeedAuthorityDriftFields(row),
        }
      })
      .filter(
        (
          value
        ): value is {
          row: CatalogSeedAuthorityPhoneRow
          seedPhone: NonNullable<ReturnType<typeof getSeedAuthorityPhoneForRow>>
          driftFields: ReturnType<typeof listSeedAuthorityDriftFields>
        } => value !== null
      )

    const selectedTargets =
      requestedPhoneIds.length > 0 ? targets : targets.slice(0, limit)

    const client = await pool.connect()
    const items: CatalogRemediationItem[] = []
    let updated = 0
    let skipped = 0
    let failed = 0

    try {
      await client.query('BEGIN')

      for (const target of selectedTargets) {
        let savepointCreated = false

        try {
          await client.query('SAVEPOINT repair_canonical_slug_phone')
          savepointCreated = true

          const conflictingSlugResult = await client.query<{
            id: number
            name: string
            slug: string
          }>(
            `SELECT id, name, slug
             FROM phones
             WHERE slug = $1
               AND id <> $2
             LIMIT 1`,
            [target.seedPhone.slug, target.row.id]
          )

          const conflictingRow = conflictingSlugResult.rows[0] ?? null
          if (conflictingRow) {
            skipped += 1
            items.push({
              id: target.row.id,
              name: target.row.name,
              slug: target.row.slug,
              status: 'skipped',
              detail: `Canonical slug ${target.seedPhone.slug} is already owned by ${conflictingRow.name} (${conflictingRow.slug}). Merge or review that row before repairing this slug.`,
            })
            continue
          }

          const fieldValues = SEED_AUTHORITY_FIELD_DEFINITIONS.map(
            (field) => target.seedPhone[field.key] ?? null
          )

          await client.query(SEED_AUTHORITY_SLUG_REPAIR_SQL, [
            target.row.id,
            target.seedPhone.slug,
            ...fieldValues,
          ])

          updated += 1
          items.push({
            id: target.row.id,
            name: target.row.name,
            slug: target.seedPhone.slug,
            status: 'updated',
            detail:
              target.driftFields.length > 0
                ? `Repaired slug from ${target.row.slug} to ${target.seedPhone.slug}. ${buildSeedAuthorityResyncDetail(target.driftFields)}`
                : `Repaired slug from ${target.row.slug} to ${target.seedPhone.slug}.`,
          })
        } catch (error) {
          if (savepointCreated) {
            await client.query(
              'ROLLBACK TO SAVEPOINT repair_canonical_slug_phone'
            )
          }

          failed += 1
          items.push({
            id: target.row.id,
            name: target.row.name,
            slug: target.row.slug,
            status: 'failed',
            detail:
              error instanceof Error
                ? error.message
                : 'Failed to repair canonical slug',
          })
        } finally {
          if (savepointCreated) {
            await client.query('RELEASE SAVEPOINT repair_canonical_slug_phone')
          }
        }
      }

      await client.query('COMMIT')
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }

    return {
      action: 'repair_canonical_slugs',
      processed: selectedTargets.length,
      updated,
      skipped,
      failed,
      items,
      message:
        selectedTargets.length === 0
          ? requestedPhoneIds.length > 0
            ? 'Selected phones already use canonical slugs, or they no longer map cleanly to canonical seed truth.'
            : 'No canonical slug mismatches are waiting for repair right now.'
          : `Repaired canonical slugs for ${updated} phone${
              updated === 1 ? '' : 's'
            }.`,
    }
  },

  resyncSeedAuthority: async ({
    limit = DEFAULT_BATCH_LIMIT,
    phoneIds = [],
  }: {
    limit?: number
    phoneIds?: number[]
  } = {}): Promise<CatalogRemediationResult> => {
    const result = await pool.query<CatalogSeedAuthorityPhoneRow>(
      `SELECT
         p.id,
         p.name,
         p.slug,
         b.slug AS brand_slug,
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
         p.released_year
       FROM phones p
       JOIN brands b
         ON b.id = p.brand_id
       WHERE p.is_active = true
       ORDER BY p.is_featured DESC, p.showcase_priority DESC, p.name ASC`
    )

    const requestedPhoneIds = Array.from(
      new Set(
        phoneIds
          .map((value) => Number(value))
          .filter((value) => Number.isFinite(value) && value > 0)
      )
    )

    const driftTargets = result.rows
      .filter(
        (row) =>
          requestedPhoneIds.length === 0 || requestedPhoneIds.includes(Number(row.id))
      )
      .map((row) => {
        const seedPhone = getSeedAuthorityPhoneForRow(row)

        if (!seedPhone || row.slug !== seedPhone.slug) {
          return null
        }

        const driftFields = listSeedAuthorityDriftFields(row)
        if (driftFields.length === 0) return null

        return {
          row,
          seedPhone,
          driftFields,
        }
      })
      .filter(
        (
          value
        ): value is {
          row: CatalogSeedAuthorityPhoneRow
          seedPhone: NonNullable<ReturnType<typeof getSeedAuthorityPhoneForRow>>
          driftFields: ReturnType<typeof listSeedAuthorityDriftFields>
        } => value !== null
      )

    const targets =
      requestedPhoneIds.length > 0 ? driftTargets : driftTargets.slice(0, limit)

    const client = await pool.connect()
    const items: CatalogRemediationItem[] = []
    let updated = 0
    let failed = 0

    try {
      await client.query('BEGIN')

      for (const target of targets) {
        let savepointCreated = false

        try {
          await client.query('SAVEPOINT resync_seed_authority_phone')
          savepointCreated = true

          const fieldValues = SEED_AUTHORITY_FIELD_DEFINITIONS.map(
            (field) => target.seedPhone[field.key] ?? null
          )

          await client.query(SEED_AUTHORITY_UPDATE_SQL, [
            target.row.id,
            ...fieldValues,
          ])

          updated += 1
          items.push({
            id: target.row.id,
            name: target.row.name,
            slug: target.row.slug,
            status: 'updated',
            detail: buildSeedAuthorityResyncDetail(target.driftFields),
          })
        } catch (error) {
          if (savepointCreated) {
            await client.query(
              'ROLLBACK TO SAVEPOINT resync_seed_authority_phone'
            )
          }

          failed += 1
          items.push({
            id: target.row.id,
            name: target.row.name,
            slug: target.row.slug,
            status: 'failed',
            detail:
              error instanceof Error
                ? error.message
                : 'Failed to resync canonical seed fields',
          })
        } finally {
          if (savepointCreated) {
            await client.query('RELEASE SAVEPOINT resync_seed_authority_phone')
          }
        }
      }

      await client.query('COMMIT')
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }

    return {
      action: 'resync_seed_authority',
      processed: targets.length,
      updated,
      skipped: 0,
      failed,
      items,
      message:
        targets.length === 0
          ? requestedPhoneIds.length > 0
            ? 'Selected phones already match canonical seed truth, or they are no longer canonical seed-backed rows.'
            : 'No canonical seed drift is waiting for repair right now.'
          : `Resynced canonical seed authority for ${updated} phone${
              updated === 1 ? '' : 's'
            }.`,
    }
  },

  repairMissingLocalImages: async (
    limit = DEFAULT_BATCH_LIMIT
  ): Promise<CatalogRemediationResult> => {
    const audit = await phoneImageScrapingService.auditImages()
    const targets = audit.rows
      .filter((row) => row.health_status === 'missing_local_file')
      .slice(0, limit)

    const items: CatalogRemediationItem[] = []
    let updated = 0
    let skipped = 0
    let failed = 0

    for (const phone of targets) {
      try {
        const result =
          await phoneImageScrapingService.repairMissingLocalImageByPhoneId(phone.id)

        if (result.status === 'updated') updated += 1
        if (result.status === 'skipped') skipped += 1
        if (result.status === 'failed') failed += 1

        items.push({
          id: phone.id,
          name: phone.name,
          slug: phone.slug,
          status: result.status,
          detail: result.detail,
        })
      } catch (error) {
        failed += 1
        items.push({
          id: phone.id,
          name: phone.name,
          slug: phone.slug,
          status: 'failed',
          detail:
            error instanceof Error
              ? error.message
              : 'Failed to repair missing local image',
        })
      }
    }

    return {
      action: 'repair_missing_local_images',
      processed: targets.length,
      updated,
      skipped,
      failed,
      items,
      message:
        targets.length === 0
          ? 'No missing local images are waiting for repair right now.'
          : `Repaired ${updated} missing local image${
              updated === 1 ? '' : 's'
            } from the current attention set.`,
    }
  },

  localizeRemoteImages: async (
    limit = DEFAULT_BATCH_LIMIT
  ): Promise<CatalogRemediationResult> => {
    const audit = await phoneImageScrapingService.auditImages()
    const targets = audit.rows
      .filter((row) => row.health_status === 'resolved_external')
      .slice(0, limit)

    const items: CatalogRemediationItem[] = []
    let updated = 0
    let failed = 0

    for (const phone of targets) {
      try {
        const localizedPath =
          await phoneImageScrapingService.localizeExistingExternalImage(phone.id)

        if (!localizedPath) {
          failed += 1
          items.push({
            id: phone.id,
            name: phone.name,
            slug: phone.slug,
            status: 'failed',
            detail: 'Localization failed; image fell back or stayed unresolved',
          })
          continue
        }

        updated += 1
        items.push({
          id: phone.id,
          name: phone.name,
          slug: phone.slug,
          status: 'updated',
          detail: `Localized to ${localizedPath}`,
        })
      } catch (error) {
        failed += 1
        items.push({
          id: phone.id,
          name: phone.name,
          slug: phone.slug,
          status: 'failed',
          detail:
            error instanceof Error
              ? error.message
              : 'Failed to localize external image',
        })
      }
    }

    return {
      action: 'localize_remote_images',
      processed: targets.length,
      updated,
      skipped: 0,
      failed,
      items,
      message:
            targets.length === 0
          ? 'No remote-only images are waiting to be localized right now.'
          : `Localized ${updated} remote image${updated === 1 ? '' : 's'} from the current attention set.`,
    }
  },

  refreshPriceAttention: async (
    limit = PRICE_ATTENTION_LIMIT
  ): Promise<CatalogRemediationResult> => {
    const result = await pool.query<CatalogRemediationPhoneRow & { reason: string }>(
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
           lvp.scraped_at,
           ROW_NUMBER() OVER (
             PARTITION BY lvp.phone_id, lvp.store
             ORDER BY lvp.in_stock DESC, lvp.price_ngn ASC, lvp.scraped_at DESC
           ) AS store_rank
         FROM latest_variant_prices lvp
         WHERE lvp.variant_rank = 1
       ),
       current_summary AS (
         SELECT
           p.id,
           p.name,
           p.slug,
           COUNT(*) FILTER (WHERE cso.store_rank = 1)::int AS current_store_count,
           MAX(cso.scraped_at) FILTER (WHERE cso.store_rank = 1) AS freshest_scraped_at
         FROM phones p
         LEFT JOIN current_store_offers cso
           ON cso.phone_id = p.id
         WHERE p.is_active = true
         GROUP BY p.id, p.name, p.slug
       )
       SELECT
         cs.id,
         cs.name,
         cs.slug,
         CASE
           WHEN cs.current_store_count = 0 THEN 'Missing current normalized store offer'
           ELSE 'Current normalized price is stale'
         END AS reason
       FROM current_summary cs
       JOIN phones p ON p.id = cs.id
       WHERE p.exclude_from_price_attention = false
         AND (
           cs.current_store_count = 0
           OR cs.freshest_scraped_at < NOW() - make_interval(hours => $1::int)
         )
       ORDER BY p.is_featured DESC, p.showcase_priority DESC, cs.name ASC
       LIMIT $2`,
      [STALE_PRICE_HOURS, limit]
    )

    const phones = result.rows.map((row) => ({ id: row.id, name: row.name }))

    if (phones.length === 0) {
      return {
        action: 'refresh_price_attention',
        processed: 0,
        updated: 0,
        skipped: 0,
        failed: 0,
        items: [],
        message: 'No phones are currently sitting in the missing/stale price attention lane.',
      }
    }

    const syncSummary = await runPriceSyncForPhones(phones)

    const items: CatalogRemediationItem[] = result.rows.map((row) => {
      const phoneResult = syncSummary.items.find((item) => item.phoneId === row.id)

      if (!phoneResult) {
        return {
          id: row.id,
          name: row.name,
          slug: row.slug,
          status: 'failed',
          detail: `${row.reason}; no scoped sync result was recorded`,
        }
      }

      const detailParts = [
        row.reason,
        `${phoneResult.success} saved`,
        `${phoneResult.invalidated} invalidated`,
        `${phoneResult.notFound} not found`,
        `${phoneResult.errors} errors`,
      ]

      return {
        id: row.id,
        name: row.name,
        slug: row.slug,
        status: phoneResult.status,
        detail: detailParts.join('; '),
      }
    })

    return {
      action: 'refresh_price_attention',
      processed: result.rows.length,
      updated: items.filter((item) => item.status === 'updated').length,
      skipped: items.filter((item) => item.status === 'skipped').length,
      failed: items.filter((item) => item.status === 'failed').length,
      items,
      message: `Ran targeted price refresh for ${result.rows.length} phone${
        result.rows.length === 1 ? '' : 's'
      } in the attention lane. ${syncSummary.success} saves, ${syncSummary.invalidated} invalidations, ${syncSummary.notFound} not-found checks, ${syncSummary.errors} errors.`,
    }
  },

  deleteLegacyPrices: async (
    limit = LEGACY_PRICE_LIMIT
  ): Promise<CatalogRemediationResult> => {
    const result = await pool.query<
      CatalogRemediationPhoneRow & {
        legacy_row_count: number
        legacy_store_names: string[] | null
      }
    >(
      `WITH legacy_rows AS (
         SELECT
           pr.phone_id,
           LOWER(pr.store) AS store
         FROM prices pr
         WHERE pr.price_ngn > 0
           AND pr.is_valid = true
           AND NOT (LOWER(pr.store) = ANY(ARRAY['jumia', 'slot']))
       )
       SELECT
         p.id,
         p.name,
         p.slug,
         COUNT(*)::int AS legacy_row_count,
         ARRAY_AGG(DISTINCT lr.store ORDER BY lr.store)::text[] AS legacy_store_names
       FROM phones p
       JOIN legacy_rows lr
         ON lr.phone_id = p.id
       WHERE p.is_active = true
       GROUP BY p.id, p.name, p.slug
       ORDER BY p.is_featured DESC, p.showcase_priority DESC, p.name ASC
       LIMIT $1`,
      [limit]
    )

    const phones = result.rows
    const items: CatalogRemediationItem[] = []
    let updated = 0
    let failed = 0

    for (const phone of phones) {
      try {
        const deleteResult = await pool.query(
          `DELETE FROM prices
           WHERE phone_id = $1
             AND NOT (LOWER(store) = ANY($2::text[]))`,
          [phone.id, ['jumia', 'slot']]
        )

        updated += 1
        items.push({
          id: phone.id,
          name: phone.name,
          slug: phone.slug,
          status: 'updated',
          detail: `Deleted ${deleteResult.rowCount ?? 0} legacy row${
            deleteResult.rowCount === 1 ? '' : 's'
          } from ${phone.legacy_store_names?.join(', ') ?? 'non-tracked stores'}`,
        })
      } catch (error) {
        failed += 1
        items.push({
          id: phone.id,
          name: phone.name,
          slug: phone.slug,
          status: 'failed',
          detail:
            error instanceof Error
              ? error.message
              : 'Failed to delete legacy prices',
        })
      }
    }

    return {
      action: 'delete_legacy_prices',
      processed: phones.length,
      updated,
      skipped: 0,
      failed,
      items,
      message:
        phones.length === 0
          ? 'No legacy non-tracked price rows are waiting for cleanup right now.'
          : `Deleted legacy non-tracked price rows for ${updated} phone${
              updated === 1 ? '' : 's'
            }.`,
    }
  },

  repopulateFallbackImages: async (
    limit = FALLBACK_IMAGE_LIMIT
  ): Promise<CatalogRemediationResult> => {
    const audit = await phoneImageScrapingService.auditImages()
    const targets = audit.rows
      .filter((row) => row.health_status === 'fallback')
      .slice(0, limit)

    const items: CatalogRemediationItem[] = []
    let updated = 0
    let failed = 0

    for (const phone of targets) {
      try {
        const result = await phoneImageScrapingService.fetchAndSaveLocalImageByPhoneId(
          phone.id
        )

        if (!result.localPath) {
          failed += 1
          items.push({
            id: phone.id,
            name: phone.name,
            slug: phone.slug,
            status: 'failed',
            detail: 'Image scrape still fell back to the placeholder',
          })
          continue
        }

        updated += 1
        items.push({
          id: phone.id,
          name: phone.name,
          slug: phone.slug,
          status: 'updated',
          detail: `Localized fresh image from ${result.source}`,
        })
      } catch (error) {
        failed += 1
        items.push({
          id: phone.id,
          name: phone.name,
          slug: phone.slug,
          status: 'failed',
          detail:
            error instanceof Error
              ? error.message
              : 'Failed to repopulate fallback image',
        })
      }
    }

    return {
      action: 'repopulate_fallback_images',
      processed: targets.length,
      updated,
      skipped: 0,
      failed,
      items,
      message:
        targets.length === 0
          ? 'No fallback images are waiting for repopulation right now.'
          : `Repopulated ${updated} fallback image${
              updated === 1 ? '' : 's'
            } from the current attention set.`,
    }
  },
}

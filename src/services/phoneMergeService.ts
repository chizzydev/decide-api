import type { PoolClient } from 'pg'
import pool from '../config/db'
import { AppError } from '../utils/AppError'
import { movePhoneSearchAliases } from './phoneSearchAliasService'

interface MergeablePhoneRow {
  id: number
  brand_id: number
  name: string
  slug: string
  is_active: boolean
  is_featured: boolean
  showcase_priority: number
  exclude_from_price_attention: boolean
  price_attention_note: string | null
  manual_image_url: string | null
  manual_image_note: string | null
  image_url: string | null
  image_status: 'resolved' | 'fallback' | null
  image_source: 'jumia' | 'slot' | 'manual' | 'fallback' | null
  image_source_url: string | null
  source_id: string | null
  ram_gb: number | null
  storage_gb: number | null
}

interface MergeableVariantRow {
  id: number
  phone_id: number
  label: string
  ram_gb: number | null
  storage_gb: number | null
  is_default: boolean
  is_active: boolean
}

interface MergeablePriceRow {
  id: number
  variant_id: number | null
  store: string
  price_ngn: number
  url: string | null
  in_stock: boolean
  scraped_at: Date
  is_valid: boolean
  invalid_reason: string | null
}

interface MergeableAlertRow {
  id: number
  user_id: string | null
  variant_id: number | null
  target_price: number
  store: string | null
  is_active: boolean
  triggered_at: Date | null
}

interface MergeableReviewRow {
  id: string
  user_id: string | null
}

const normalizeMergeablePhoneRow = (
  phone: MergeablePhoneRow
): MergeablePhoneRow => ({
  ...phone,
  id: Number(phone.id),
  brand_id: Number(phone.brand_id),
  showcase_priority: Number(phone.showcase_priority ?? 0),
  ram_gb: phone.ram_gb != null ? Number(phone.ram_gb) : null,
  storage_gb: phone.storage_gb != null ? Number(phone.storage_gb) : null,
})

const normalizeMergeableVariantRow = (
  variant: MergeableVariantRow
): MergeableVariantRow => ({
  ...variant,
  id: Number(variant.id),
  phone_id: Number(variant.phone_id),
  ram_gb: variant.ram_gb != null ? Number(variant.ram_gb) : null,
  storage_gb: variant.storage_gb != null ? Number(variant.storage_gb) : null,
})

const normalizeMergeablePriceRow = (
  price: MergeablePriceRow
): MergeablePriceRow => ({
  ...price,
  id: Number(price.id),
  variant_id: price.variant_id != null ? Number(price.variant_id) : null,
  price_ngn: Number(price.price_ngn),
})

const normalizeMergeableAlertRow = (
  alert: MergeableAlertRow
): MergeableAlertRow => ({
  ...alert,
  id: Number(alert.id),
  variant_id: alert.variant_id != null ? Number(alert.variant_id) : null,
  target_price: Number(alert.target_price),
})

export interface PhoneMergeResult {
  source_phone: {
    id: number
    name: string
    slug: string
  }
  target_phone: {
    id: number
    name: string
    slug: string
  }
  copied_fields: string[]
  moved: {
    variants_created: number
    aliases_added: number
    tags_added: number
    saved_phones_moved: number
    saved_phones_duplicates: number
    reviews_moved: number
    reviews_removed: number
    prices_moved: number
    prices_merged: number
    alerts_moved: number
    alerts_deactivated: number
  }
}

const buildDefaultVariantLabel = (
  ram_gb: number | null,
  storage_gb: number | null
) => {
  if (storage_gb != null && ram_gb != null) {
    return `${storage_gb}GB / ${ram_gb}GB RAM`
  }

  if (storage_gb != null) {
    return `${storage_gb}GB`
  }

  if (ram_gb != null) {
    return `${ram_gb}GB RAM`
  }

  return 'Default variant'
}

const variantSpecsMatch = (
  left: Pick<MergeableVariantRow, 'ram_gb' | 'storage_gb'>,
  right: Pick<MergeableVariantRow, 'ram_gb' | 'storage_gb'>
) => left.ram_gb === right.ram_gb && left.storage_gb === right.storage_gb

const normalizeVariantLabel = (label: string) => label.trim().toLowerCase()

const formatMergeMarker = (target: Pick<MergeablePhoneRow, 'name' | 'slug'>) =>
  `Merged into ${target.name} (${target.slug}) on ${new Date().toISOString().slice(0, 10)}`

const ensurePhoneVariants = async (
  client: PoolClient,
  phone: Pick<MergeablePhoneRow, 'id' | 'ram_gb' | 'storage_gb'>
): Promise<MergeableVariantRow[]> => {
  const existing = await client.query<MergeableVariantRow>(
    `SELECT id, phone_id, label, ram_gb, storage_gb, is_default, is_active
     FROM phone_variants
     WHERE phone_id = $1
     ORDER BY is_default DESC, id ASC`,
    [phone.id]
  )

  if (existing.rows.length > 0) {
    return existing.rows.map(normalizeMergeableVariantRow)
  }

  const inserted = await client.query<MergeableVariantRow>(
    `INSERT INTO phone_variants (
       phone_id,
       label,
       ram_gb,
       storage_gb,
       is_default,
       is_active
     )
     VALUES ($1, $2, $3, $4, true, true)
     RETURNING id, phone_id, label, ram_gb, storage_gb, is_default, is_active`,
    [phone.id, buildDefaultVariantLabel(phone.ram_gb, phone.storage_gb), phone.ram_gb, phone.storage_gb]
  )

  return inserted.rows.map(normalizeMergeableVariantRow)
}

const setDefaultVariant = async (
  client: PoolClient,
  phoneId: number,
  variantId: number
): Promise<void> => {
  await client.query(
    `UPDATE phone_variants
     SET is_default = CASE WHEN id = $2 THEN true ELSE false END,
         is_active = true,
         updated_at = NOW()
     WHERE phone_id = $1`,
    [phoneId, variantId]
  )
}

const reactivateVariant = async (
  client: PoolClient,
  variant: MergeableVariantRow
): Promise<MergeableVariantRow> => {
  if (variant.is_active) {
    return variant
  }

  const result = await client.query<MergeableVariantRow>(
    `UPDATE phone_variants
     SET is_active = true,
         updated_at = NOW()
     WHERE id = $1
     RETURNING id, phone_id, label, ram_gb, storage_gb, is_default, is_active`,
    [variant.id]
  )

  return result.rows[0] ? normalizeMergeableVariantRow(result.rows[0]) : variant
}

const getTargetVariantForSource = async (
  client: PoolClient,
  targetPhoneId: number,
  sourceVariant: MergeableVariantRow,
  targetVariants: MergeableVariantRow[],
  hasTargetDefault: boolean
): Promise<MergeableVariantRow> => {
  const byLabel = targetVariants.find(
    (candidate) => normalizeVariantLabel(candidate.label) === normalizeVariantLabel(sourceVariant.label)
  )

  if (byLabel) {
    return reactivateVariant(client, byLabel)
  }

  const bySpecs = targetVariants.find((candidate) => variantSpecsMatch(candidate, sourceVariant))
  if (bySpecs) {
    return reactivateVariant(client, bySpecs)
  }

  const desiredDefault = sourceVariant.is_default && !hasTargetDefault
  const inserted = await client.query<MergeableVariantRow>(
    `INSERT INTO phone_variants (
       phone_id,
       label,
       ram_gb,
       storage_gb,
       is_default,
       is_active
     )
     VALUES ($1, $2, $3, $4, $5, true)
     ON CONFLICT (phone_id, label)
     DO UPDATE SET
       is_active = true,
       ram_gb = COALESCE(phone_variants.ram_gb, EXCLUDED.ram_gb),
       storage_gb = COALESCE(phone_variants.storage_gb, EXCLUDED.storage_gb),
       updated_at = NOW()
     RETURNING id, phone_id, label, ram_gb, storage_gb, is_default, is_active`,
    [
      targetPhoneId,
      sourceVariant.label,
      sourceVariant.ram_gb,
      sourceVariant.storage_gb,
      desiredDefault,
    ]
  )

  return normalizeMergeableVariantRow(inserted.rows[0])
}

const buildAlertSignature = (
  alert: Pick<MergeableAlertRow, 'user_id' | 'target_price' | 'store'> & {
    variant_id: number | null
  }
) =>
  [
    alert.user_id ?? 'anon',
    String(alert.variant_id ?? -1),
    String(alert.target_price),
    alert.store ?? 'any',
  ].join('|')

export const phoneMergeService = {
  mergePhones: async (
    sourcePhoneId: number,
    targetPhoneId: number
  ): Promise<PhoneMergeResult> => {
    if (!Number.isFinite(sourcePhoneId) || sourcePhoneId <= 0) {
      throw new AppError('Invalid source phone id.', 400)
    }

    if (!Number.isFinite(targetPhoneId) || targetPhoneId <= 0) {
      throw new AppError('Invalid target phone id.', 400)
    }

    if (sourcePhoneId === targetPhoneId) {
      throw new AppError('Choose a different target phone to merge into.', 400)
    }

    const client = await pool.connect()

    try {
      await client.query('BEGIN')

      const phonesResult = await client.query<MergeablePhoneRow>(
        `SELECT
           id,
           brand_id,
           name,
           slug,
           is_active,
           is_featured,
           showcase_priority,
           exclude_from_price_attention,
           price_attention_note,
           manual_image_url,
           manual_image_note,
           image_url,
           image_status,
           image_source,
           image_source_url,
           source_id,
           ram_gb,
           storage_gb
         FROM phones
         WHERE id = ANY($1::bigint[])
         FOR UPDATE`,
        [[sourcePhoneId, targetPhoneId]]
      )

      const phones = phonesResult.rows.map(normalizeMergeablePhoneRow)
      const sourcePhone = phones.find((phone) => phone.id === sourcePhoneId)
      const targetPhone = phones.find((phone) => phone.id === targetPhoneId)

      if (!sourcePhone || !targetPhone) {
        throw new AppError('Both source and target phones must exist before merging.', 404)
      }

      if (sourcePhone.brand_id !== targetPhone.brand_id) {
        throw new AppError('For safety, phone merge currently only supports phones within the same brand.', 400)
      }

      if (!targetPhone.is_active) {
        throw new AppError('Merge target must stay active. Pick the canonical active phone as the target.', 400)
      }

      const summary: PhoneMergeResult = {
        source_phone: {
          id: sourcePhone.id,
          name: sourcePhone.name,
          slug: sourcePhone.slug,
        },
        target_phone: {
          id: targetPhone.id,
          name: targetPhone.name,
          slug: targetPhone.slug,
        },
        copied_fields: [],
        moved: {
          variants_created: 0,
          aliases_added: 0,
          tags_added: 0,
          saved_phones_moved: 0,
          saved_phones_duplicates: 0,
          reviews_moved: 0,
          reviews_removed: 0,
          prices_moved: 0,
          prices_merged: 0,
          alerts_moved: 0,
          alerts_deactivated: 0,
        },
      }

      let targetVariants = await ensurePhoneVariants(client, targetPhone)
      const sourceVariants = await ensurePhoneVariants(client, sourcePhone)
      const variantMap = new Map<number, number>()
      let targetHasDefault = targetVariants.some((variant) => variant.is_default)

      for (const sourceVariant of sourceVariants) {
        const existingTargetVariantCount = targetVariants.length
        let targetVariant = await getTargetVariantForSource(
          client,
          targetPhone.id,
          sourceVariant,
          targetVariants,
          targetHasDefault
        )

        if (!targetVariants.some((variant) => variant.id === targetVariant.id)) {
          targetVariants = [...targetVariants, targetVariant]
          if (targetVariants.length > existingTargetVariantCount) {
            summary.moved.variants_created += 1
          }
        } else {
          targetVariants = targetVariants.map((variant) =>
            variant.id === targetVariant.id ? { ...variant, ...targetVariant } : variant
          )
        }

        if (sourceVariant.is_default && !targetHasDefault) {
          await setDefaultVariant(client, targetPhone.id, targetVariant.id)
          targetHasDefault = true
          targetVariants = targetVariants.map((variant) => ({
            ...variant,
            is_default: variant.id === targetVariant.id,
          }))
          targetVariant = {
            ...targetVariant,
            is_default: true,
          }
        }

        variantMap.set(sourceVariant.id, targetVariant.id)
      }

      summary.moved.aliases_added = await movePhoneSearchAliases(
        client,
        sourcePhone.id,
        targetPhone.id
      )

      const targetDefaultVariantId =
        targetVariants.find((variant) => variant.is_default)?.id ??
        targetVariants[0]?.id ??
        null

      const targetUpdates: Record<string, unknown> = {}

      if (!targetPhone.is_featured && sourcePhone.is_featured) {
        targetUpdates.is_featured = true
        summary.copied_fields.push('featured flag')
      }

      if (sourcePhone.showcase_priority > targetPhone.showcase_priority) {
        targetUpdates.showcase_priority = sourcePhone.showcase_priority
        summary.copied_fields.push('showcase priority')
      }

      if (!targetPhone.source_id && sourcePhone.source_id) {
        targetUpdates.source_id = sourcePhone.source_id
        summary.copied_fields.push('source id')
      }

      if (!targetPhone.exclude_from_price_attention && sourcePhone.exclude_from_price_attention) {
        targetUpdates.exclude_from_price_attention = true
        summary.copied_fields.push('price attention exclusion')
      }

      if (!targetPhone.price_attention_note && sourcePhone.price_attention_note) {
        targetUpdates.price_attention_note = sourcePhone.price_attention_note
        summary.copied_fields.push('price attention note')
      }

      if (!targetPhone.manual_image_url && sourcePhone.manual_image_url) {
        targetUpdates.manual_image_url = sourcePhone.manual_image_url
        if (!targetPhone.manual_image_note && sourcePhone.manual_image_note) {
          targetUpdates.manual_image_note = sourcePhone.manual_image_note
        }
        summary.copied_fields.push('manual image override')
      } else if (
        (!targetPhone.image_status || targetPhone.image_status === 'fallback' || !targetPhone.image_url) &&
        sourcePhone.image_status === 'resolved' &&
        sourcePhone.image_url
      ) {
        targetUpdates.image_url = sourcePhone.image_url
        targetUpdates.image_status = sourcePhone.image_status
        targetUpdates.image_source = sourcePhone.image_source
        targetUpdates.image_source_url = sourcePhone.image_source_url
        summary.copied_fields.push('resolved live image')
      }

      if (Object.keys(targetUpdates).length > 0) {
        const keys = Object.keys(targetUpdates)
        const values = Object.values(targetUpdates)
        const setClause = keys.map((key, index) => `${key} = $${index + 1}`).join(', ')
        await client.query(
          `UPDATE phones
           SET ${setClause},
               updated_at = NOW()
           WHERE id = $${keys.length + 1}`,
          [...values, targetPhone.id]
        )
      }

      const insertedTags = await client.query<{ id: number }>(
        `INSERT INTO phone_tags (phone_id, tag)
         SELECT $2, source_tags.tag
         FROM (
           SELECT DISTINCT tag
           FROM phone_tags
           WHERE phone_id = $1
         ) AS source_tags
         WHERE NOT EXISTS (
           SELECT 1
           FROM phone_tags existing_tags
           WHERE existing_tags.phone_id = $2
             AND existing_tags.tag = source_tags.tag
         )
         RETURNING id`,
        [sourcePhone.id, targetPhone.id]
      )
      summary.moved.tags_added = insertedTags.rowCount ?? 0
      await client.query(`DELETE FROM phone_tags WHERE phone_id = $1`, [sourcePhone.id])

      const sourceSavedCountResult = await client.query<{ count: string }>(
        `SELECT COUNT(*)::text AS count
         FROM saved_phones
         WHERE phone_id = $1`,
        [sourcePhone.id]
      )
      const movedSaved = await client.query<{ user_id: string }>(
        `INSERT INTO saved_phones (user_id, phone_id)
         SELECT DISTINCT user_id, $2::bigint
         FROM saved_phones
         WHERE phone_id = $1::bigint
         ON CONFLICT (user_id, phone_id) DO NOTHING
         RETURNING user_id`,
        [sourcePhone.id, targetPhone.id]
      )
      summary.moved.saved_phones_moved = movedSaved.rowCount ?? 0
      summary.moved.saved_phones_duplicates =
        parseInt(sourceSavedCountResult.rows[0]?.count ?? '0', 10) - summary.moved.saved_phones_moved
      await client.query(`DELETE FROM saved_phones WHERE phone_id = $1`, [sourcePhone.id])

      const targetReviewUsers = await client.query<{ user_id: string | null }>(
        `SELECT user_id
         FROM reviews
         WHERE phone_id = $1`,
        [targetPhone.id]
      )
      const targetReviewUserIds = new Set(
        targetReviewUsers.rows
          .map((row) => row.user_id)
          .filter((value): value is string => Boolean(value))
      )

      const sourceReviews = await client.query<MergeableReviewRow>(
        `SELECT id, user_id
         FROM reviews
         WHERE phone_id = $1
         ORDER BY id ASC`,
        [sourcePhone.id]
      )

      for (const review of sourceReviews.rows) {
        if (review.user_id && targetReviewUserIds.has(review.user_id)) {
          await client.query(`DELETE FROM reviews WHERE id = $1`, [review.id])
          summary.moved.reviews_removed += 1
          continue
        }

        await client.query(
          `UPDATE reviews
           SET phone_id = $2::bigint
           WHERE id = $1`,
          [review.id, targetPhone.id]
        )
        summary.moved.reviews_moved += 1

        if (review.user_id) {
          targetReviewUserIds.add(review.user_id)
        }
      }

      const existingTargetPriceRows = await client.query<{ variant_id: number; store: string }>(
        `SELECT variant_id, store
         FROM prices
         WHERE phone_id = $1`,
        [targetPhone.id]
      )
      const existingTargetPriceCombos = new Set(
        existingTargetPriceRows.rows.map((row) => `${row.variant_id != null ? Number(row.variant_id) : null}|${row.store}`)
      )

      const sourcePricesResult = await client.query<MergeablePriceRow>(
        `SELECT
           id,
           variant_id,
           store,
           price_ngn,
           url,
           in_stock,
           scraped_at,
           is_valid,
           invalid_reason
         FROM prices
         WHERE phone_id = $1
         ORDER BY store ASC, id ASC`,
        [sourcePhone.id]
      )
      const sourcePrices = sourcePricesResult.rows.map(normalizeMergeablePriceRow)

      for (const price of sourcePrices) {
        const mappedVariantId =
          (price.variant_id != null ? variantMap.get(price.variant_id) : undefined) ??
          targetDefaultVariantId

        if (mappedVariantId == null) {
          throw new AppError(`Could not map a target variant for ${sourcePhone.name}.`, 500)
        }

        const comboKey = `${mappedVariantId}|${price.store}`
        if (existingTargetPriceCombos.has(comboKey)) {
          summary.moved.prices_merged += 1
        } else {
          summary.moved.prices_moved += 1
        }

        await client.query(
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
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
           ON CONFLICT (phone_id, variant_id, store)
           DO UPDATE SET
             price_ngn = CASE
               WHEN EXCLUDED.scraped_at >= prices.scraped_at THEN EXCLUDED.price_ngn
               ELSE prices.price_ngn
             END,
             url = CASE
               WHEN EXCLUDED.scraped_at >= prices.scraped_at THEN EXCLUDED.url
               ELSE prices.url
             END,
             in_stock = CASE
               WHEN EXCLUDED.scraped_at >= prices.scraped_at THEN EXCLUDED.in_stock
               ELSE prices.in_stock
             END,
             scraped_at = GREATEST(prices.scraped_at, EXCLUDED.scraped_at),
             is_valid = CASE
               WHEN EXCLUDED.scraped_at >= prices.scraped_at THEN EXCLUDED.is_valid
               ELSE prices.is_valid
             END,
             invalid_reason = CASE
               WHEN EXCLUDED.scraped_at >= prices.scraped_at THEN EXCLUDED.invalid_reason
               ELSE prices.invalid_reason
             END`,
          [
            targetPhone.id,
            Number(mappedVariantId),
            price.store,
            price.price_ngn,
            price.url,
            price.in_stock,
            price.scraped_at,
            price.is_valid,
            price.invalid_reason,
          ]
        )

        existingTargetPriceCombos.add(comboKey)
      }

      await client.query(`DELETE FROM prices WHERE phone_id = $1`, [sourcePhone.id])

      const targetAlertRows = await client.query<MergeableAlertRow>(
        `SELECT
           id,
           user_id,
           variant_id,
           target_price,
           store,
           is_active,
           triggered_at
         FROM price_alerts
         WHERE phone_id = $1
           AND is_active = true
           AND triggered_at IS NULL
           AND user_id IS NOT NULL`,
        [targetPhone.id]
      )
      const targetAlertSignatures = new Set(
        targetAlertRows.rows.map((alert) => buildAlertSignature(alert))
      )

      const sourceAlertsResult = await client.query<MergeableAlertRow>(
        `SELECT
           id,
           user_id,
           variant_id,
           target_price,
           store,
           is_active,
           triggered_at
         FROM price_alerts
         WHERE phone_id = $1
         ORDER BY id ASC`,
        [sourcePhone.id]
      )
      const sourceAlerts = sourceAlertsResult.rows.map(normalizeMergeableAlertRow)

      for (const alert of sourceAlerts) {
        const mappedVariantId =
          alert.variant_id != null ? (variantMap.get(alert.variant_id) ?? null) : null
        const nextSignature = buildAlertSignature({
          ...alert,
          variant_id: mappedVariantId,
        })
        const collidesWithActiveOwnedAlert =
          Boolean(alert.user_id) &&
          alert.is_active === true &&
          alert.triggered_at == null &&
          targetAlertSignatures.has(nextSignature)

        if (collidesWithActiveOwnedAlert) {
          await client.query(
            `UPDATE price_alerts
             SET phone_id = $2::bigint,
                 variant_id = $3::bigint,
                 is_active = false
             WHERE id = $1`,
            [alert.id, targetPhone.id, mappedVariantId]
          )
          summary.moved.alerts_deactivated += 1
          continue
        }

        await client.query(
          `UPDATE price_alerts
           SET phone_id = $2::bigint,
               variant_id = $3::bigint
           WHERE id = $1`,
          [alert.id, targetPhone.id, mappedVariantId]
        )
        summary.moved.alerts_moved += 1

        if (alert.user_id && alert.is_active && alert.triggered_at == null) {
          targetAlertSignatures.add(nextSignature)
        }
      }

      const mergedSourceSlug = sourcePhone.slug.includes('-merged-')
        ? sourcePhone.slug
        : `${sourcePhone.slug}-merged-${sourcePhone.id}`
      const mergedSourceName = /\[merged\]/i.test(sourcePhone.name)
        ? sourcePhone.name
        : `${sourcePhone.name} [merged]`
      const mergedSourceNote = [
        sourcePhone.price_attention_note,
        formatMergeMarker(targetPhone),
      ]
        .filter(Boolean)
        .join(' | ')

      await client.query(
        `UPDATE phones
         SET
           name = $2,
           slug = $3,
           is_active = false,
           is_featured = false,
           showcase_priority = 0,
           exclude_from_price_attention = true,
           price_attention_note = $4,
           updated_at = NOW()
         WHERE id = $1`,
        [sourcePhone.id, mergedSourceName, mergedSourceSlug, mergedSourceNote]
      )

      await client.query('COMMIT')
      return summary
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }
  },
}

// decide-api/src/routes/admin.ts

import { Response, Router } from 'express'
import { runPriceSync, runPriceSyncForPhones } from '../jobs/priceSync'
import { runMarketplaceSync } from '../jobs/marketplaceSync'
import { scrapingService }    from '../services/scrapingService'
import { phoneQueries }       from '../db/queries/phoneQueries'
import pool                   from '../config/db'
import { auditEventQueries } from '../db/queries/auditEventQueries'
import { requireMobileAuth } from '../middleware/requireMobileAuth'
import { requireAdminRole } from '../middleware/requireAdminRole'
import { defaultLimiter } from '../middleware/rateLimiter'
import {
  deleteReviewByAdmin,
  setReviewStatus,
  unflagReviewByAdmin,
} from '../controllers/reviewController'
import {
  runSlugAudit,
  fixSlugAuditIssues
} from '../services/phoneSlugAuditService'
import { phoneImageScrapingService } from '../services/phoneImageScrapingService'
import { catalogHealthService } from '../services/catalogHealthService'
import { catalogRemediationService } from '../services/catalogRemediationService'
import { phoneMergeService } from '../services/phoneMergeService'
import { marketplaceScrapingService } from '../services/marketplaceScrapingService'
import { marketplaceOfferQueries } from '../db/queries/marketplaceOfferQueries'
import { analyticsService } from '../services/analyticsService'
import {
  replacePhoneSearchAliases,
  sanitizePhoneSearchAliases,
} from '../services/phoneSearchAliasService'
import { env } from '../config/env'
import { AppError } from '../utils/AppError'

export const adminRoutes = Router()

const TRACKED_PRICE_STORES = ['jumia', 'slot'] as const
const TRACKED_PRICE_STORE_SET = new Set<string>(TRACKED_PRICE_STORES)
let priceSyncRunning = false
let marketplaceCatalogSyncRunning = false

const sendManualScrapingDisabled = (res: Response): void => {
  res.status(403).json({
    success: false,
    status: 'disabled',
    message:
      'Manual scraping is disabled in this environment. Run it from localhost or set MANUAL_SCRAPING_ENABLED=true intentionally.',
  })
}

const manualScrapingEnabled = (): boolean => env.MANUAL_SCRAPING_ENABLED === 'true'

const normalizeAdminPhoneText = (value: unknown): string =>
  String(value ?? '')
    .trim()
    .replace(/\s+/g, ' ')

const sendActivePhoneNameConflict = (
  res: Response,
  conflict: {
    id: number
    name: string
    slug: string | null
    brand_name: string
  },
  attemptedName: string
) => {
  res.status(409).json({
    success: false,
    message: `Active ${conflict.brand_name} phone "${conflict.name}" already exists${conflict.slug ? ` as ${conflict.slug}` : ''}. Edit or merge that row instead of creating another live duplicate for "${attemptedName}".`,
    data: {
      conflict_type: 'active_name',
      existing_phone: {
        id: conflict.id,
        name: conflict.name,
        slug: conflict.slug,
        brand_name: conflict.brand_name,
      },
    },
  })
}

const sendPhoneSlugConflict = (
  res: Response,
  conflict: {
    id: number
    name: string
    slug: string | null
    brand_name: string
    is_active: boolean
  },
  attemptedSlug: string
) => {
  res.status(409).json({
    success: false,
    message: `Slug "${attemptedSlug}" is already used by ${conflict.name}${conflict.slug ? ` (${conflict.slug})` : ''}. Keep slugs unique and edit the existing row if that is the same phone.`,
    data: {
      conflict_type: 'slug',
      existing_phone: {
        id: conflict.id,
        name: conflict.name,
        slug: conflict.slug,
        brand_name: conflict.brand_name,
        is_active: conflict.is_active,
      },
    },
  })
}

const updatePhoneFields = async (
  client: Pick<typeof pool, 'query'>,
  id: number,
  fields: Record<string, unknown>
): Promise<boolean> => {
  const keys = Object.keys(fields)
  if (keys.length === 0) return false

  const values = Object.values(fields)
  const setClause = keys.map((key, index) => `${key} = $${index + 1}`).join(', ')
  const result = await client.query(
    `UPDATE phones
     SET ${setClause},
         updated_at = NOW()
     WHERE id = $${keys.length + 1}`,
    [...values, id]
  )

  return (result.rowCount ?? 0) > 0
}

adminRoutes.use(defaultLimiter, requireMobileAuth, requireAdminRole)

// ── Stats ──────────────────────────────────────────────────────────────────

adminRoutes.get('/stats', async (_req, res) => {
  try {
    const [users, reviews, phones, prices, flagged, noImage, alerts, analytics] = await Promise.all([
      pool.query<{ count: string }>('SELECT COUNT(*) FROM users'),
      pool.query<{ count: string }>('SELECT COUNT(*) FROM reviews'),
      pool.query<{ count: string }>('SELECT COUNT(*) FROM phones WHERE is_active = true'),
      pool.query<{ count: string }>('SELECT COUNT(DISTINCT phone_id) FROM prices WHERE is_valid = true'),
      pool.query<{ count: string }>('SELECT COUNT(*) FROM reviews WHERE is_flagged = true'),
      pool.query<{ count: string }>(`
        SELECT COUNT(*)
        FROM phones
        WHERE is_active = true
          AND (
            COALESCE(NULLIF(BTRIM(manual_image_url), ''), NULLIF(BTRIM(image_url), '')) IS NULL
            OR COALESCE(NULLIF(BTRIM(manual_image_url), ''), NULLIF(BTRIM(image_url), '')) LIKE '%placeholder%'
          )
      `),
      pool.query<{ count: string }>('SELECT COUNT(*) FROM price_alerts WHERE is_active = true'),
      analyticsService.getOverviewSafe(),
    ])
    res.json({
      success: true,
      data: {
        total_users:        parseInt(users.rows[0].count,   10),
        total_reviews:      parseInt(reviews.rows[0].count, 10),
        total_phones:       parseInt(phones.rows[0].count,  10),
        phones_with_prices: parseInt(prices.rows[0].count,  10),
        flagged_reviews:    parseInt(flagged.rows[0].count, 10),
        phones_no_image:    parseInt(noImage.rows[0].count, 10),
        active_alerts:      parseInt(alerts.rows[0].count,  10),
        analytics,
      },
    })
  } catch {
    res.status(500).json({ success: false, message: 'Failed to fetch stats' })
  }
})

// ── Reviews ────────────────────────────────────────────────────────────────

adminRoutes.get('/reviews', async (req, res) => {
  try {
    const { filter } = req.query
    let query = `
      SELECT r.*, u.display_name AS user_display_name, p.name AS phone_name, p.slug AS phone_slug
      FROM reviews r
      JOIN users  u ON u.id = r.user_id
      JOIN phones p ON p.id = r.phone_id
    `
    if (filter === 'flagged') query += ` WHERE r.is_flagged = true`
    query += ` ORDER BY r.created_at DESC`
    const result = await pool.query(query)
    res.json({ success: true, data: result.rows })
  } catch {
    res.status(500).json({ success: false, message: 'Failed to fetch reviews' })
  }
})

adminRoutes.patch('/reviews/:id/status', setReviewStatus)
adminRoutes.post('/reviews/:id/unflag', unflagReviewByAdmin)

adminRoutes.delete('/reviews/:id', deleteReviewByAdmin)

// ── Users ──────────────────────────────────────────────────────────────────

adminRoutes.get('/users', async (_req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, email, display_name, provider, role, is_banned, created_at
       FROM users ORDER BY created_at DESC`
    )
    res.json({ success: true, data: result.rows })
  } catch {
    res.status(500).json({ success: false, message: 'Failed to fetch users' })
  }
})

// PATCH /api/v1/admin/users/:id/ban  { banned: true|false }
adminRoutes.patch('/users/:id/ban', async (req, res) => {
  try {
    const id     = String(req.params.id)
    const banned = Boolean(req.body.banned)
    await pool.query(`UPDATE users SET is_banned = $1 WHERE id = $2`, [banned, id])
    res.json({ success: true, message: banned ? 'User banned.' : 'User unbanned.' })
  } catch {
    res.status(500).json({ success: false, message: 'Failed to update user' })
  }
})

// ── Phones ─────────────────────────────────────────────────────────────────

adminRoutes.get('/phones/list', async (_req, res) => {
  try {
    const phones = await phoneQueries.getAllForAdmin()
    res.json({ success: true, data: phones })
  } catch {
    res.status(500).json({ success: false, message: 'Failed to fetch phones' })
  }
})

adminRoutes.get('/phones/no-image', async (_req, res) => {
  try {
    const audit = await phoneImageScrapingService.auditImages()
    res.json({
      success: true,
      data: audit.rows.filter((row) => row.health_status === 'fallback' || row.health_status === 'missing'),
    })
  } catch {
    res.status(500).json({ success: false, message: 'Failed to fetch phones' })
  }
})

adminRoutes.get('/phones/image-audit', async (_req, res) => {
  try {
    const audit = await phoneImageScrapingService.auditImages()
    res.json({ success: true, data: audit.rows, summary: audit.summary })
  } catch {
    res.status(500).json({ success: false, message: 'Failed to audit phone images' })
  }
})

adminRoutes.get('/phones/catalog-health', async (_req, res) => {
  try {
    const health = await catalogHealthService.getCatalogHealth()
    res.json({ success: true, data: health })
  } catch {
    res.status(500).json({ success: false, message: 'Failed to load catalog health' })
  }
})

adminRoutes.post('/phones/catalog-health/actions/normalize-showcase', async (_req, res) => {
  try {
    const result = await catalogRemediationService.normalizeFeaturedShowcase()
    res.json({ success: true, data: result, message: result.message })
  } catch {
    res.status(500).json({ success: false, message: 'Failed to normalize featured showcase order' })
  }
})

adminRoutes.post('/phones/catalog-health/actions/restore-missing-canonical-seed-phones', async (req, res) => {
  try {
    const limit = Math.min(
      Math.max(parseInt(String(req.body?.limit ?? '24'), 10) || 24, 1),
      100
    )
    const seedSlugs = Array.isArray(req.body?.seed_slugs)
      ? req.body.seed_slugs
          .map((value: unknown) => String(value).trim().toLowerCase())
          .filter((value: string) => value.length > 0)
      : []

    const result = await catalogRemediationService.restoreMissingCanonicalSeedPhones({
      limit,
      seedSlugs,
    })
    res.json({ success: true, data: result, message: result.message })
  } catch {
    res.status(500).json({
      success: false,
      message: 'Failed to restore canonical seed phones into the live catalog',
    })
  }
})

adminRoutes.post('/phones/catalog-health/actions/repair-canonical-slugs', async (req, res) => {
  try {
    const limit = Math.min(
      Math.max(parseInt(String(req.body?.limit ?? '24'), 10) || 24, 1),
      100
    )
    const phoneIds = Array.isArray(req.body?.phone_ids)
      ? req.body.phone_ids
          .map((value: unknown) => parseInt(String(value), 10))
          .filter((value: number) => Number.isFinite(value) && value > 0)
      : []

    const result = await catalogRemediationService.repairCanonicalSlugs({
      limit,
      phoneIds,
    })
    res.json({ success: true, data: result, message: result.message })
  } catch {
    res.status(500).json({
      success: false,
      message: 'Failed to repair canonical slug mismatches',
    })
  }
})

adminRoutes.post('/phones/catalog-health/actions/backfill-variants', async (req, res) => {
  try {
    const limit = Math.min(
      Math.max(parseInt(String(req.body?.limit ?? '24'), 10) || 24, 1),
      100
    )
    const phoneIds = Array.isArray(req.body?.phone_ids)
      ? req.body.phone_ids
          .map((value: unknown) => parseInt(String(value), 10))
          .filter((value: number) => Number.isFinite(value) && value > 0)
      : []

    const result = await catalogRemediationService.backfillMissingVariants({
      limit,
      phoneIds,
    })
    res.json({ success: true, data: result, message: result.message })
  } catch {
    res.status(500).json({ success: false, message: 'Failed to backfill missing variants' })
  }
})

adminRoutes.post('/phones/catalog-health/actions/repair-unbound-current-prices', async (req, res) => {
  try {
    const limit = Math.min(
      Math.max(parseInt(String(req.body?.limit ?? '24'), 10) || 24, 1),
      100
    )
    const phoneIds = Array.isArray(req.body?.phone_ids)
      ? req.body.phone_ids
          .map((value: unknown) => parseInt(String(value), 10))
          .filter((value: number) => Number.isFinite(value) && value > 0)
      : []

    const result = await catalogRemediationService.repairUnboundCurrentPrices({
      limit,
      phoneIds,
    })
    res.json({ success: true, data: result, message: result.message })
  } catch {
    res.status(500).json({
      success: false,
      message: 'Failed to repair unbound current tracked-store prices',
    })
  }
})

adminRoutes.post('/phones/catalog-health/actions/resync-seed-authority', async (req, res) => {
  try {
    const limit = Math.min(
      Math.max(parseInt(String(req.body?.limit ?? '24'), 10) || 24, 1),
      100
    )
    const phoneIds = Array.isArray(req.body?.phone_ids)
      ? req.body.phone_ids
          .map((value: unknown) => parseInt(String(value), 10))
          .filter((value: number) => Number.isFinite(value) && value > 0)
      : []

    const result = await catalogRemediationService.resyncSeedAuthority({
      limit,
      phoneIds,
    })
    res.json({ success: true, data: result, message: result.message })
  } catch {
    res.status(500).json({
      success: false,
      message: 'Failed to resync canonical seed authority',
    })
  }
})

adminRoutes.post('/phones/catalog-health/actions/localize-remote-images', async (req, res) => {
  try {
    const limit = Math.min(
      Math.max(parseInt(String(req.body?.limit ?? '24'), 10) || 24, 1),
      100
    )
    const result = await catalogRemediationService.localizeRemoteImages(limit)
    res.json({ success: true, data: result, message: result.message })
  } catch {
    res.status(500).json({ success: false, message: 'Failed to localize remote-only images' })
  }
})

adminRoutes.post('/phones/catalog-health/actions/repair-missing-local-images', async (req, res) => {
  try {
    const limit = Math.min(
      Math.max(parseInt(String(req.body?.limit ?? '24'), 10) || 24, 1),
      100
    )
    const result = await catalogRemediationService.repairMissingLocalImages(limit)
    res.json({ success: true, data: result, message: result.message })
  } catch {
    res.status(500).json({ success: false, message: 'Failed to repair missing local images' })
  }
})

adminRoutes.post('/phones/catalog-health/actions/refresh-price-attention', async (req, res) => {
  try {
    const limit = Math.min(
      Math.max(parseInt(String(req.body?.limit ?? '12'), 10) || 12, 1),
      50
    )
    const result = await catalogRemediationService.refreshPriceAttention(limit)
    res.json({ success: true, data: result, message: result.message })
  } catch {
    res.status(500).json({ success: false, message: 'Failed to refresh price attention set' })
  }
})

adminRoutes.post('/phones/catalog-health/actions/delete-legacy-prices', async (req, res) => {
  try {
    const limit = Math.min(
      Math.max(parseInt(String(req.body?.limit ?? '24'), 10) || 24, 1),
      100
    )
    const result = await catalogRemediationService.deleteLegacyPrices(limit)
    res.json({ success: true, data: result, message: result.message })
  } catch {
    res.status(500).json({ success: false, message: 'Failed to delete legacy price rows' })
  }
})

adminRoutes.post('/phones/catalog-health/actions/repopulate-fallback-images', async (req, res) => {
  try {
    const limit = Math.min(
      Math.max(parseInt(String(req.body?.limit ?? '12'), 10) || 12, 1),
      50
    )
    const result = await catalogRemediationService.repopulateFallbackImages(limit)
    res.json({ success: true, data: result, message: result.message })
  } catch {
    res.status(500).json({ success: false, message: 'Failed to repopulate fallback images' })
  }
})

// PATCH /api/v1/admin/phones/:id/featured  { is_featured: true|false }
adminRoutes.patch('/phones/:id/featured', async (req, res) => {
  try {
    const id          = parseInt(String(req.params.id), 10)
    const is_featured = Boolean(req.body.is_featured)
    await phoneQueries.setFeatured(id, is_featured)
    res.json({ success: true, message: is_featured ? 'Phone featured.' : 'Phone unfeatured.' })
  } catch {
    res.status(500).json({ success: false, message: 'Failed to update phone' })
  }
})

// PATCH /api/v1/admin/phones/:id  — edit any phone fields
adminRoutes.patch('/phones/:id', async (req, res) => {
  const client = await pool.connect()

  try {
    const id = parseInt(String(req.params.id), 10)
    // Whitelist editable fields to prevent arbitrary column updates
    const EDITABLE = [
      'name', 'slug', 'os_type', 'released_year', 'display_size_inches',
      'display_type', 'refresh_rate_hz', 'ram_gb', 'storage_gb', 'battery_mah',
      'main_camera_mp', 'selfie_camera_mp', 'chipset', 'has_5g', 'has_nfc',
      'charging_speed_w', 'has_wireless_charging', 'weight_grams', 'has_ip_rating',
      'ip_rating', 'build_material', 'score_battery', 'score_camera',
      'score_performance', 'score_build', 'score_value', 'gray_market_risk',
      'gray_market_note', 'local_support_quality', 'local_support_note',
      'is_active', 'is_featured', 'showcase_priority',
      'exclude_from_price_attention', 'price_attention_note',
      'manual_image_url', 'manual_image_note',
    ]
    const fields: Record<string, unknown> = {}
    for (const key of EDITABLE) {
      if (key in req.body) fields[key] = req.body[key]
    }

    const searchAliases =
      'search_aliases' in req.body
        ? sanitizePhoneSearchAliases(req.body.search_aliases)
        : null

    if ('showcase_priority' in fields) {
      const parsed = Number(fields.showcase_priority)
      if (!Number.isFinite(parsed) || parsed < 0) {
        res.status(400).json({ success: false, message: 'showcase_priority must be a non-negative number.' })
        return
      }
      fields.showcase_priority = Math.round(parsed)
    }

    if ('exclude_from_price_attention' in fields) {
      fields.exclude_from_price_attention = Boolean(fields.exclude_from_price_attention)
    }

    for (const nullableTextKey of [
      'gray_market_note',
      'local_support_note',
      'price_attention_note',
      'manual_image_note',
    ]) {
      if (!(nullableTextKey in fields)) continue
      const raw = String(fields[nullableTextKey] ?? '').trim()
      fields[nullableTextKey] = raw.length > 0 ? raw : null
    }

      if ('manual_image_url' in fields) {
        const raw = String(fields.manual_image_url ?? '').trim()

      if (raw.length === 0) {
        fields.manual_image_url = null
      } else {
        const isRootRelative = raw.startsWith('/')
        const isHttpUrl = /^https?:\/\//i.test(raw)

        if (!isRootRelative && !isHttpUrl) {
          res.status(400).json({
            success: false,
            message:
              'manual_image_url must be a root-relative public path like /images/... or a full https URL.',
          })
          return
        }

        fields.manual_image_url = raw
        }
      }

      await client.query('BEGIN')

      const phoneResult = await client.query<{
        id: number
        brand_id: number
        name: string
        slug: string
        is_active: boolean
      }>(
        `SELECT id, brand_id, name, slug, is_active
         FROM phones
         WHERE id = $1
         FOR UPDATE`,
        [id]
      )

      const currentPhone = phoneResult.rows[0]

      if (!currentPhone) {
        await client.query('ROLLBACK')
        res.status(404).json({ success: false, message: 'Phone not found.' })
        return
      }

      if ('name' in fields) {
        const normalizedName = normalizeAdminPhoneText(fields.name)
        if (!normalizedName) {
          await client.query('ROLLBACK')
          res.status(400).json({ success: false, message: 'name cannot be empty.' })
          return
        }
        fields.name = normalizedName
      }

      if ('slug' in fields) {
        const normalizedSlug = normalizeAdminPhoneText(fields.slug).toLowerCase()
        if (!normalizedSlug) {
          await client.query('ROLLBACK')
          res.status(400).json({ success: false, message: 'slug cannot be empty.' })
          return
        }
        fields.slug = normalizedSlug
      }

      const nextName =
        typeof fields.name === 'string' ? fields.name : normalizeAdminPhoneText(currentPhone.name)
      const nextSlug =
        typeof fields.slug === 'string' ? fields.slug : normalizeAdminPhoneText(currentPhone.slug).toLowerCase()
      const nextIsActive =
        'is_active' in fields ? Boolean(fields.is_active) : Boolean(currentPhone.is_active)

      if (nextSlug) {
        const slugConflict = await phoneQueries.findAdminPhoneBySlugExact(nextSlug, {
          excludeId: id,
        })

        if (slugConflict) {
          await client.query('ROLLBACK')
          sendPhoneSlugConflict(res, slugConflict, nextSlug)
          return
        }
      }

      if (nextIsActive) {
        const nameConflict = await phoneQueries.findActiveAdminPhoneByBrandName({
          brandId: Number(currentPhone.brand_id),
          name: nextName,
          excludeId: id,
        })

        if (nameConflict) {
          await client.query('ROLLBACK')
          sendActivePhoneNameConflict(res, nameConflict, nextName)
          return
        }
      }

      await updatePhoneFields(client, id, fields)

      if (searchAliases) {
        await replacePhoneSearchAliases(client, id, searchAliases)
    }

    await client.query('COMMIT')
    res.json({ success: true, message: 'Phone updated.' })
    } catch (error) {
      await client.query('ROLLBACK')

      if (error instanceof AppError) {
        res.status(error.statusCode).json({ success: false, message: error.message })
        return
      }

      const pgError = error as { code?: string; constraint?: string }
      if (pgError?.code === '23505') {
        if (pgError.constraint === 'idx_phones_active_brand_name_unique') {
          res.status(409).json({
            success: false,
            message:
              'Another active phone with that brand and name already exists. Merge into the canonical row instead of keeping two live copies.',
          })
          return
        }

        if (pgError.constraint === 'phones_slug_key') {
          res.status(409).json({
            success: false,
            message: 'Another phone already uses that slug.',
          })
          return
        }
      }

      res.status(500).json({ success: false, message: 'Failed to update phone' })
    } finally {
      client.release()
    }
})

// ── Alerts ─────────────────────────────────────────────────────────────────

adminRoutes.post('/phones/:id/merge', async (req, res) => {
  try {
    const sourcePhoneId = parseInt(String(req.params.id), 10)
    const targetPhoneId = parseInt(String(req.body?.target_phone_id), 10)

    if (!Number.isFinite(sourcePhoneId) || sourcePhoneId <= 0) {
      res.status(400).json({ success: false, message: 'Invalid source phone id.' })
      return
    }

    if (!Number.isFinite(targetPhoneId) || targetPhoneId <= 0) {
      res.status(400).json({ success: false, message: 'Provide a valid target_phone_id.' })
      return
    }

    const result = await phoneMergeService.mergePhones(sourcePhoneId, targetPhoneId)
    res.json({
      success: true,
      message: `Merged ${result.source_phone.name} into ${result.target_phone.name}.`,
      data: result,
    })
  } catch (error) {
    if (error instanceof AppError) {
      res.status(error.statusCode).json({ success: false, message: error.message })
      return
    }

    console.error('[admin] phone merge failed:', error)
    res.status(500).json({ success: false, message: 'Failed to merge phones' })
  }
})

adminRoutes.post('/phones/:id/manual-image-upload', async (req, res) => {
  try {
    const phoneId = parseInt(String(req.params.id), 10)

    if (!Number.isFinite(phoneId) || phoneId <= 0) {
      res.status(400).json({ success: false, message: 'Invalid phone id.' })
      return
    }

    const contentBase64 = String(req.body?.content_base64 ?? '')
      .trim()
      .replace(/^data:[^;]+;base64,/i, '')
    const mimeType = String(req.body?.mime_type ?? '').trim().toLowerCase()
    const originalName = String(req.body?.original_name ?? '').trim() || null
    const providedNote = String(req.body?.note ?? '').trim()

    if (!contentBase64) {
      res.status(400).json({ success: false, message: 'Image content is required.' })
      return
    }

    const buffer = Buffer.from(contentBase64, 'base64')
    if (!buffer.length) {
      res.status(400).json({ success: false, message: 'Uploaded image is empty.' })
      return
    }

    const maxUploadBytes = 6 * 1024 * 1024
    if (buffer.length > maxUploadBytes) {
      res.status(400).json({
        success: false,
        message: 'Uploaded image is too large. Keep it under 6MB.',
      })
      return
    }

    const defaultNote = `Manual image uploaded on ${new Intl.DateTimeFormat('en-NG', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(new Date())}`

    const result = await phoneImageScrapingService.uploadManualImageByPhoneId({
      phone_id: phoneId,
      buffer,
      mimeType,
      originalName,
      note: providedNote || defaultNote,
    })

    res.json({
      success: true,
      message: 'Manual image uploaded and linked successfully.',
      data: {
        public_path: result.publicPath,
        note: result.note,
      },
    })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to upload manual image.'
    const statusCode = message.startsWith('No phone found') ? 404 : 400

    res.status(statusCode).json({ success: false, message })
  }
})

adminRoutes.get('/alerts', async (_req, res) => {
  try {
    const result = await pool.query(
      `SELECT pa.*, p.name AS phone_name, p.slug AS phone_slug
       FROM price_alerts pa
       JOIN phones p ON p.id = pa.phone_id
       WHERE pa.is_active = true
       ORDER BY pa.created_at DESC`
    )
    res.json({ success: true, data: result.rows })
  } catch {
    res.status(500).json({ success: false, message: 'Failed to fetch alerts' })
  }
})

// ── Price Sync ─────────────────────────────────────────────────────────────

adminRoutes.get('/audit-events', async (req, res) => {
  try {
    const page = Math.max(parseInt(String(req.query.page ?? '1'), 10) || 1, 1)
    const limit = Math.min(
      Math.max(parseInt(String(req.query.limit ?? '25'), 10) || 25, 1),
      100
    )
    const q = String(req.query.q ?? '').trim() || undefined
    const requestedLevel = String(req.query.level ?? '').trim().toLowerCase()
    const level =
      requestedLevel === 'info' || requestedLevel === 'warn' || requestedLevel === 'error'
        ? requestedLevel
        : undefined

    const result = await auditEventQueries.list({
      page,
      limit,
      q,
      level,
    })

    res.json({
      success: true,
      data: {
        events: result.rows,
        summary: result.summary,
        pagination: {
          page,
          limit,
          total: result.total,
          total_pages: Math.max(Math.ceil(result.total / limit), 1),
        },
        filters: {
          q: q ?? '',
          level: level ?? '',
        },
      },
    })
  } catch {
    res.status(500).json({ success: false, message: 'Failed to fetch audit events' })
  }
})

adminRoutes.get('/audit-events/security-overview', async (req, res) => {
  try {
    const windowHours = Math.min(
      Math.max(parseInt(String(req.query.window_hours ?? '24'), 10) || 24, 1),
      168
    )

    const overview = await auditEventQueries.getSecurityOverview(windowHours)

    res.json({
      success: true,
      data: overview,
    })
  } catch {
    res
      .status(500)
      .json({ success: false, message: 'Failed to fetch security overview' })
  }
})

adminRoutes.post('/sync-prices', async (_req, res) => {
  if (!manualScrapingEnabled()) {
    sendManualScrapingDisabled(res)
    return
  }

  if (priceSyncRunning) {
    console.warn('[admin] Ignored full price sync trigger because one is already running.')
    res.status(409).json({
      success: false,
      status: 'running',
      message: 'A full price sync is already running. Watch the API terminal for progress.',
    })
    return
  }

  priceSyncRunning = true
  console.log('[admin] Manual price sync triggered')

  void runPriceSync()
    .then(() => {
      console.log('[admin] Manual price sync finished.')
    })
    .catch((err) => {
      console.error('[admin] Manual sync error:', err)
    })
    .finally(() => {
      priceSyncRunning = false
    })

  res.json({
    success: true,
    status: 'started',
    message: 'Price sync started. Watch server logs.',
  })
})

adminRoutes.post('/sync-marketplace/jiji', async (_req, res) => {
  if (!manualScrapingEnabled()) {
    sendManualScrapingDisabled(res)
    return
  }

  console.log('[admin] Manual Jiji marketplace sync triggered')
  runMarketplaceSync().catch((err) =>
    console.error('[admin] Manual Jiji marketplace sync error:', err)
  )
  res.json({
    success: true,
    message: 'Jiji marketplace sync started. Watch server logs.',
  })
})

adminRoutes.post('/test-scraper', async (req, res) => {
  if (!manualScrapingEnabled()) {
    sendManualScrapingDisabled(res)
    return
  }

  const { phone_name } = req.body as { phone_name?: string }
  if (!phone_name) {
    res.status(400).json({ success: false, message: 'phone_name required in body' })
    return
  }
  const [jumia, slot] = await Promise.allSettled([
    scrapingService.fetchPriceByName(phone_name, 'jumia'),
    scrapingService.fetchPriceByName(phone_name, 'slot'),
  ])
  res.json({
    phone_name,
    jumia: jumia.status === 'fulfilled' ? jumia.value : { error: String(jumia.reason) },
    slot:  slot.status  === 'fulfilled' ? slot.value  : { error: String(slot.reason)  },
  })
})

// POST /api/v1/admin/test-and-save
// Runs the variant-aware sync path for a single phone on demand, then
// returns the latest saved current prices for admin review.
adminRoutes.post('/test-and-save', async (req, res) => {
  if (!manualScrapingEnabled()) {
    sendManualScrapingDisabled(res)
    return
  }

  const { phone_name } = req.body as { phone_name?: string }
  if (!phone_name) {
    res.status(400).json({ success: false, message: 'phone_name required in body' })
    return
  }

  // Find the phone in DB by name (case-insensitive)
  const phoneResult = await pool.query<{ id: number; name: string }>(
    `SELECT id, name FROM phones WHERE name ILIKE $1 AND is_active = true LIMIT 1`,
    [phone_name]
  )

  const phone = phoneResult.rows[0]
  if (!phone) {
    res.status(404).json({ success: false, message: `No active phone found matching "${phone_name}". Check the name exactly as it appears in your catalogue.` })
    return
  }

  const summary = await runPriceSyncForPhones([{ id: phone.id, name: phone.name }])
  const phoneSummary = summary.items[0]

  const pricesResult = await pool.query<{
    store: string
    price_ngn: number
    url: string | null
    variant_id: number | null
    variant_label: string | null
  }>(
    `SELECT DISTINCT ON (pr.store, COALESCE(pr.variant_id, -1))
       pr.store,
       pr.price_ngn,
       pr.url,
       pr.variant_id,
       pv.label AS variant_label
     FROM prices pr
     LEFT JOIN phone_variants pv ON pv.id = pr.variant_id
     WHERE pr.phone_id = $1
       AND pr.price_ngn > 0
       AND pr.is_valid = true
       AND pr.store IN ('jumia', 'slot')
     ORDER BY
       pr.store,
       COALESCE(pr.variant_id, -1),
       pr.scraped_at DESC,
       pr.price_ngn ASC`,
    [phone.id]
  )

  const saved = pricesResult.rows.map((row) => ({
    store: row.store,
    price_ngn: row.price_ngn,
    url: row.url ?? null,
    variant_id: row.variant_id,
    variant_label: row.variant_label ?? null,
  }))

  const savedStores = new Set(saved.map((row) => row.store))
  const errors: { store: string; error: string }[] = []

  for (const storeName of ['jumia', 'slot'] as const) {
    if (savedStores.has(storeName)) {
      continue
    }

    const genericReason =
      phoneSummary?.errors && phoneSummary.errors > 0
        ? 'Sync error while checking this store'
        : 'No valid price found'

    errors.push({ store: storeName, error: genericReason })
  }

  res.json({
    success: true,
    phone_id: phone.id,
    phone_name: phone.name,
    saved,
    errors,
    message: saved.length > 0
      ? `Saved ${saved.length} current price${saved.length !== 1 ? 's' : ''} for ${phone.name}. Frontend will reflect this immediately.`
      : `No prices saved — scraper found no valid results.`,
    sync_summary: phoneSummary ?? null,
  })
})

// ── Price Management ───────────────────────────────────────────────────────

adminRoutes.post('/test-marketplace-scraper', async (req, res) => {
  if (!manualScrapingEnabled()) {
    sendManualScrapingDisabled(res)
    return
  }

  const { phone_name } = req.body as { phone_name?: string }
  if (!phone_name) {
    res.status(400).json({ success: false, message: 'phone_name required in body' })
    return
  }

  const result = await marketplaceScrapingService.testJijiOffersByName(phone_name)
  if (!result.phone) {
    res.status(404).json({
      success: false,
      message: `No active phone found matching "${phone_name}". Jiji marketplace test needs a catalogue phone so it can keep signals tied to the right model.`,
      source: result.source,
      offers: [],
    })
    return
  }

  res.json({
    success: true,
    source: result.source,
    phone: result.phone,
    found: result.offers.length,
    offers: result.offers,
    message: result.offers.length > 0
      ? `Found ${result.offers.length} Jiji marketplace signal${result.offers.length !== 1 ? 's' : ''}. These are not trusted retail prices.`
      : 'No strong Jiji marketplace signals found.',
  })
})

adminRoutes.post('/marketplace-offers/sync', async (req, res) => {
  if (!manualScrapingEnabled()) {
    sendManualScrapingDisabled(res)
    return
  }

  const { phone_id, phone_name } = req.body as {
    phone_id?: number | string
    phone_name?: string
  }

  const numericPhoneId = Number(phone_id)
  const hasPhoneId = Number.isInteger(numericPhoneId) && numericPhoneId > 0

  const result = hasPhoneId
    ? await marketplaceScrapingService.syncJijiOffersForPhone(numericPhoneId)
    : await marketplaceScrapingService.syncJijiOffersByName(String(phone_name ?? '').trim())

  if (!result) {
    res.status(404).json({
      success: false,
      message: 'No active phone found. Provide phone_id or phone_name.',
    })
    return
  }

  res.json({
    success: true,
    ...result,
    message: result.saved.length > 0
      ? `Saved ${result.saved.length} active Jiji marketplace signal${result.saved.length !== 1 ? 's' : ''} for ${result.phone_name}.`
      : `No active Jiji marketplace signals saved for ${result.phone_name}.`,
  })
})

adminRoutes.post('/marketplace-offers/sync-all', async (_req, res) => {
  if (!manualScrapingEnabled()) {
    sendManualScrapingDisabled(res)
    return
  }

  if (marketplaceCatalogSyncRunning) {
    console.warn(
      '[marketplaceSync] Ignored full Jiji marketplace sync trigger because one is already running.'
    )
    res.status(409).json({
      success: false,
      status: 'running',
      message:
        'A full Jiji marketplace sync is already running. Watch the API terminal for progress.',
    })
    return
  }

  marketplaceCatalogSyncRunning = true
  console.log('[marketplaceSync] Admin started full Jiji marketplace sync.')

  void runMarketplaceSync()
    .then(() => {
      console.log('[marketplaceSync] Admin full Jiji marketplace sync finished.')
    })
    .catch((error) => {
      console.error('[marketplaceSync] Admin full Jiji marketplace sync failed:', error)
    })
    .finally(() => {
      marketplaceCatalogSyncRunning = false
    })

  res.json({
    success: true,
    status: 'started',
    message:
      'Full Jiji marketplace sync started. Leave the API server running and watch the API terminal for per-phone progress.',
  })
})

adminRoutes.get('/marketplace-offers/candidates', async (req, res) => {
  try {
    const scope =
      String(req.query.scope ?? 'missing_trusted_prices') === 'all'
        ? 'all'
        : 'missing_trusted_prices'
    const limit = Math.max(
      1,
      Math.min(parseInt(String(req.query.limit ?? '40'), 10) || 40, 100)
    )
    const brandSlug = String(req.query.brand_slug ?? '').trim().toLowerCase() || undefined
    const search = String(req.query.search ?? '').trim() || undefined

    const candidates = await phoneQueries.getMarketplaceOfferCandidates({
      scope,
      limit,
      brandSlug,
      search,
    })

    res.json({
      success: true,
      scope,
      count: candidates.length,
      data: candidates,
      message:
        scope === 'missing_trusted_prices'
          ? `Loaded ${candidates.length} phone${candidates.length === 1 ? '' : 's'} with no trusted Jumia/Slot prices. Never-tried phones are prioritized ahead of older retries.`
          : `Loaded ${candidates.length} phone${candidates.length === 1 ? '' : 's'} from the active catalogue.`,
    })
  } catch {
    res.status(500).json({
      success: false,
      message: 'Failed to load Jiji marketplace candidate queue.',
    })
  }
})

adminRoutes.post('/marketplace-offers/sync-batch', async (req, res) => {
  try {
    const parsedPhoneIds: number[] = Array.isArray(req.body?.phone_ids)
      ? req.body.phone_ids
          .map((value: unknown) => parseInt(String(value), 10))
          .filter((value: number): value is number => Number.isFinite(value) && value > 0)
      : []

    const phoneIds = Array.isArray(req.body?.phone_ids)
      ? Array.from(
          new Set<number>(parsedPhoneIds)
        )
      : []

    if (phoneIds.length === 0) {
      res.status(400).json({
        success: false,
        message: 'Provide at least one valid phone_id in phone_ids.',
      })
      return
    }

    const results: Array<{
      phone_id: number
      phone_name: string | null
      status: 'synced' | 'not_found' | 'error'
      saved_count: number
      message: string
    }> = []

    for (const phoneId of phoneIds) {
      try {
        const result = await marketplaceScrapingService.syncJijiOffersForPhone(phoneId)

        if (!result) {
          results.push({
            phone_id: phoneId,
            phone_name: null,
            status: 'not_found',
            saved_count: 0,
            message: 'No active phone found for this id.',
          })
          continue
        }

        results.push({
          phone_id: result.phone_id,
          phone_name: result.phone_name,
          status: 'synced',
          saved_count: result.saved.length,
          message:
            result.saved.length > 0
              ? `Saved ${result.saved.length} active Jiji signal${result.saved.length === 1 ? '' : 's'}.`
              : 'No active Jiji signals saved for this phone.',
        })
      } catch (error) {
        results.push({
          phone_id: phoneId,
          phone_name: null,
          status: 'error',
          saved_count: 0,
          message:
            error instanceof Error
              ? error.message
              : 'Failed to sync Jiji marketplace signals for this phone.',
        })
      }
    }

    const savedTotal = results.reduce((sum, row) => sum + row.saved_count, 0)

    res.json({
      success: true,
      requested: phoneIds.length,
      processed: results.length,
      saved_total: savedTotal,
      results,
      message: `Processed ${results.length} phone${results.length === 1 ? '' : 's'} and saved ${savedTotal} active Jiji signal${savedTotal === 1 ? '' : 's'}.`,
    })
  } catch {
    res.status(500).json({
      success: false,
      message: 'Failed to sync Jiji marketplace candidate queue.',
    })
  }
})

adminRoutes.get('/marketplace-offers', async (req, res) => {
  const phoneName = String(req.query.phone_name ?? '').trim()
  const phoneId = Number(req.query.phone_id)

  let resolvedPhoneId: number | null = Number.isInteger(phoneId) && phoneId > 0 ? phoneId : null
  let resolvedPhoneName: string | null = null

  if (!resolvedPhoneId && phoneName) {
    const phoneResult = await pool.query<{ id: number; name: string }>(
      `SELECT id, name
       FROM phones
       WHERE name ILIKE $1
         AND is_active = true
       ORDER BY CASE WHEN LOWER(name) = LOWER($2) THEN 0 ELSE 1 END, id ASC
       LIMIT 1`,
      [phoneName, phoneName]
    )

    const phone = phoneResult.rows[0]
    if (phone) {
      resolvedPhoneId = Number(phone.id)
      resolvedPhoneName = phone.name
    }
  }

  if (!resolvedPhoneId) {
    res.status(400).json({
      success: false,
      message: 'phone_id or phone_name is required.',
    })
    return
  }

  const offers = await marketplaceOfferQueries.findActiveByPhoneId(resolvedPhoneId)
  res.json({
    success: true,
    phone_id: resolvedPhoneId,
    phone_name: resolvedPhoneName,
    source: 'jiji',
    count: offers.length,
    offers,
  })
})

// GET /api/v1/admin/prices?phone_name=<name>
// Returns current prices for a phone — for the admin price management panel
adminRoutes.get('/prices', async (req, res) => {
  const phone_name = String(req.query.phone_name ?? '').trim()
  if (!phone_name) {
    res.status(400).json({ success: false, message: 'phone_name is required.' })
    return
  }

  try {
    const phoneResult = await pool.query<{ id: number; name: string }>(
      `SELECT id, name FROM phones WHERE name ILIKE $1 AND is_active = true LIMIT 1`,
      [phone_name]
    )
    const phone = phoneResult.rows[0]
    if (!phone) {
      res.status(404).json({ success: false, message: `No phone found matching "${phone_name}".` })
      return
    }

    const pricesResult = await pool.query<{
      id: string
      store: string
      price_ngn: number
      url: string | null
      in_stock: boolean
      is_valid: boolean
      scraped_at: string
      variant_id: number | null
      variant_label: string | null
      variant_ram_gb: number | null
      variant_storage_gb: number | null
    }>(
      `SELECT
         pr.id,
         pr.store,
         pr.price_ngn,
         pr.url,
         pr.in_stock,
         pr.is_valid,
         pr.scraped_at,
         pr.variant_id,
         pv.label AS variant_label,
         pv.ram_gb AS variant_ram_gb,
         pv.storage_gb AS variant_storage_gb
       FROM prices pr
       LEFT JOIN phone_variants pv ON pv.id = pr.variant_id
       WHERE pr.phone_id = $1
       ORDER BY pr.store ASC, pv.is_default DESC, pv.storage_gb NULLS LAST, pv.ram_gb NULLS LAST, pr.scraped_at DESC`,
      [phone.id]
    )

    const prices = pricesResult.rows.map((row) => ({
      ...row,
      is_tracked_store: TRACKED_PRICE_STORE_SET.has(String(row.store).toLowerCase()),
    }))

    const tracked_prices = prices.filter((row) => row.is_tracked_store)
    const legacy_prices = prices.filter((row) => !row.is_tracked_store)

    res.json({
      success: true,
      data: {
        phone,
        prices,
        tracked_prices,
        legacy_prices,
        summary: {
          total_rows: prices.length,
          tracked_rows: tracked_prices.length,
          legacy_rows: legacy_prices.length,
          tracked_stores: [...new Set(tracked_prices.map((row) => row.store))],
          legacy_stores: [...new Set(legacy_prices.map((row) => row.store))],
        },
      },
    })
  } catch {
    res.status(500).json({ success: false, message: 'Failed to fetch prices.' })
  }
})

// DELETE /api/v1/admin/prices/phone/:phone_id/legacy
// Delete all non-tracked legacy prices for a specific phone
adminRoutes.delete('/prices/phone/:phone_id/legacy', async (req, res) => {
  try {
    const phone_id = parseInt(String(req.params.phone_id), 10)

    if (!Number.isFinite(phone_id) || phone_id <= 0) {
      res.status(400).json({ success: false, message: 'Invalid phone id.' })
      return
    }

    const result = await pool.query(
      `DELETE FROM prices
       WHERE phone_id = $1
         AND NOT (LOWER(store) = ANY($2::text[]))`,
      [phone_id, TRACKED_PRICE_STORES]
    )

    res.json({
      success: true,
      message: `Deleted ${result.rowCount ?? 0} legacy price row${result.rowCount === 1 ? '' : 's'} for this phone.`,
    })
  } catch {
    res.status(500).json({ success: false, message: 'Failed to delete legacy prices.' })
  }
})

// DELETE /api/v1/admin/prices/:id — delete a single price row by its ID
adminRoutes.delete('/prices/:id', async (req, res) => {
  try {
    const id = String(req.params.id)
    await pool.query(`DELETE FROM prices WHERE id = $1`, [id])
    res.json({ success: true, message: 'Price deleted.' })
  } catch {
    res.status(500).json({ success: false, message: 'Failed to delete price.' })
  }
})

// DELETE /api/v1/admin/prices/phone/:phone_id/store/:store
// Delete all prices for a specific phone + store combination
adminRoutes.delete('/prices/phone/:phone_id/store/:store', async (req, res) => {
  try {
    const phone_id = parseInt(String(req.params.phone_id), 10)
    const store    = String(req.params.store)
    await pool.query(
      `DELETE FROM prices WHERE phone_id = $1 AND store = $2`,
      [phone_id, store]
    )
    res.json({ success: true, message: `All ${store} prices deleted for this phone.` })
  } catch {
    res.status(500).json({ success: false, message: 'Failed to delete prices.' })
  }
})

// ── Image Management ───────────────────────────────────────────────────────

// POST /api/v1/admin/repopulate-images
// Resets all phone images to placeholder and triggers background repopulation
adminRoutes.post('/repopulate-images', async (_req, res) => {
  try {
    // Reset all image columns in DB
    await pool.query(`
      UPDATE phones
      SET image_url        = '/images/phones/placeholder.png',
          image_status     = 'fallback',
          image_source     = 'fallback',
          image_source_url = NULL
      WHERE is_active = true
    `)

    // Trigger image population in background
    const phones = await pool.query<{ id: number; name: string; slug: string }>(
      `SELECT id, name, slug FROM phones WHERE is_active = true ORDER BY id ASC`
    )

    // Fire and forget — runs in background
    ;(async () => {
      for (const phone of phones.rows) {
        try {
          await phoneImageScrapingService.fetchAndSaveLocalImageByPhoneId(phone.id)
          await new Promise((r) => setTimeout(r, 1500))
        } catch (err) {
          console.error(`[admin] Image repopulation failed for ${phone.name}:`, err)
        }
      }
      console.log('[admin] Image repopulation complete')
    })()

    res.json({
      success: true,
      message: `Image reset for ${phones.rows.length} phones. Repopulation running in background — check server logs for progress.`,
    })
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to start image repopulation.' })
  }
})

// POST /api/v1/admin/repopulate-image/:id
// Repopulates image for a single phone by ID
adminRoutes.post('/repopulate-image/:id', async (req, res) => {
  try {
    const phone_id = parseInt(String(req.params.id), 10)

    // Reset image to placeholder first
    await pool.query(
      `UPDATE phones
       SET image_url        = '/images/phones/placeholder.png',
           image_status     = 'fallback',
           image_source     = 'fallback',
           image_source_url = NULL
       WHERE id = $1`,
      [phone_id]
    )

    // Fetch and save new image in background
    ;(async () => {
      try {
        const result = await phoneImageScrapingService.fetchAndSaveLocalImageByPhoneId(phone_id)
        console.log(`[admin] Image repopulated for phone ${phone_id}: ${result.source} → ${result.localPath}`)
      } catch (err) {
        console.error(`[admin] Image repopulation failed for phone ${phone_id}:`, err)
      }
    })()

    res.json({ success: true, message: `Image repopulation started for phone ${phone_id}. Refresh the page in a few seconds.` })
  } catch {
    res.status(500).json({ success: false, message: 'Failed to start image repopulation.' })
  }
})

// POST /api/v1/admin/localize-image/:id
// Downloads an existing external image into local public storage without re-scraping
adminRoutes.post('/localize-image/:id', async (req, res) => {
  try {
    const phone_id = parseInt(String(req.params.id), 10)

    const localPath = await phoneImageScrapingService.localizeExistingExternalImage(phone_id)

    if (!localPath) {
      res.status(400).json({
        success: false,
        message: 'This phone does not have a localizable external image.',
      })
      return
    }

    res.json({
      success: true,
      message: `Image localized successfully for phone ${phone_id}.`,
      local_path: localPath,
    })
  } catch {
    res.status(500).json({ success: false, message: 'Failed to localize phone image.' })
  }
})

adminRoutes.post('/repair-missing-local-image/:id', async (req, res) => {
  try {
    const phone_id = parseInt(String(req.params.id), 10)
    const result = await phoneImageScrapingService.repairMissingLocalImageByPhoneId(phone_id)

    res.json({
      success: true,
      message: result.detail,
      data: {
        status: result.status,
        local_path: result.localPath,
      },
    })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to repair missing local image.'
    const statusCode = message.startsWith('No phone found') ? 404 : 500
    res.status(statusCode).json({ success: false, message })
  }
})

// ── Phone Management ───────────────────────────────────────────────────────

// POST /api/v1/admin/phones — add a new phone
adminRoutes.post('/phones', async (req, res) => {
  try {
    const {
      brand_id, name, slug, os_type, released_year,
      display_size_inches, display_type, refresh_rate_hz,
      ram_gb, storage_gb, battery_mah, main_camera_mp,
      selfie_camera_mp, chipset, has_5g = false, has_nfc = false,
      charging_speed_w, has_wireless_charging = false,
      weight_grams, has_ip_rating = false, ip_rating,
      build_material, score_battery = 5, score_camera = 5,
      score_performance = 5, score_build = 5, score_value = 5,
      gray_market_risk = 'low', gray_market_note,
      local_support_quality = 'fair', local_support_note,
      is_featured = false,
      showcase_priority = 0,
    } = req.body

    const normalizedBrandId = Number(brand_id)
    const normalizedName = normalizeAdminPhoneText(name)
    const normalizedSlug = normalizeAdminPhoneText(slug).toLowerCase()
    const normalizedOsType = normalizeAdminPhoneText(os_type).toLowerCase()

    if (!normalizedBrandId || !normalizedName || !normalizedSlug || !normalizedOsType) {
      res.status(400).json({ success: false, message: 'brand_id, name, slug, and os_type are required.' })
      return
    }

    const slugConflict = await phoneQueries.findAdminPhoneBySlugExact(normalizedSlug)
    if (slugConflict) {
      sendPhoneSlugConflict(res, slugConflict, normalizedSlug)
      return
    }

    const nameConflict = await phoneQueries.findActiveAdminPhoneByBrandName({
      brandId: normalizedBrandId,
      name: normalizedName,
    })
    if (nameConflict) {
      sendActivePhoneNameConflict(res, nameConflict, normalizedName)
      return
    }

    const result = await pool.query(
      `INSERT INTO phones (
         brand_id, name, slug, os_type, released_year,
         display_size_inches, display_type, refresh_rate_hz,
         ram_gb, storage_gb, battery_mah, main_camera_mp,
         selfie_camera_mp, chipset, has_5g, has_nfc,
         charging_speed_w, has_wireless_charging,
         weight_grams, has_ip_rating, ip_rating, build_material,
         score_battery, score_camera, score_performance, score_build, score_value,
         gray_market_risk, gray_market_note,
         local_support_quality, local_support_note,
         is_featured, showcase_priority, is_active,
         image_url, image_status, image_source
       ) VALUES (
         $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,
         $17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29,$30,$31,$32,$33,true,
         '/images/phones/placeholder.png','fallback','fallback'
       ) RETURNING id, name, slug`,
      [
        normalizedBrandId, normalizedName, normalizedSlug, normalizedOsType, released_year ?? null,
        display_size_inches ?? null, display_type ?? null, refresh_rate_hz ?? null,
        ram_gb ?? null, storage_gb ?? null, battery_mah ?? null, main_camera_mp ?? null,
        selfie_camera_mp ?? null, chipset ?? null, has_5g, has_nfc,
        charging_speed_w ?? null, has_wireless_charging,
        weight_grams ?? null, has_ip_rating, ip_rating ?? null, build_material ?? null,
        score_battery, score_camera, score_performance, score_build, score_value,
        gray_market_risk, gray_market_note ?? null,
        local_support_quality, local_support_note ?? null,
        is_featured, Math.max(0, Math.round(Number(showcase_priority) || 0)),
      ]
    )

    res.status(201).json({ success: true, data: result.rows[0], message: 'Phone added successfully.' })
  } catch (err: any) {
    if (err.code === '23505') {
      if (err.constraint === 'idx_phones_active_brand_name_unique') {
        res.status(409).json({
          success: false,
          message:
            'An active phone with that brand and name already exists. Use the existing row or merge instead of adding another live duplicate.',
        })
      } else {
        res.status(409).json({ success: false, message: 'A phone with this slug already exists.' })
      }
    } else {
      res.status(500).json({ success: false, message: 'Failed to add phone.' })
    }
  }
})

// ── Phone Tags ─────────────────────────────────────────────────────────────

// GET /api/v1/admin/phones/:id/tags
adminRoutes.get('/phones/:id/tags', async (req, res) => {
  try {
    const phone_id = parseInt(String(req.params.id), 10)
    const result   = await pool.query(
      `SELECT tag FROM phone_tags WHERE phone_id = $1 ORDER BY tag ASC`,
      [phone_id]
    )
    res.json({ success: true, data: result.rows.map((r: { tag: string }) => r.tag) })
  } catch {
    res.status(500).json({ success: false, message: 'Failed to fetch tags.' })
  }
})

// POST /api/v1/admin/phones/:id/tags  { tag: string }
adminRoutes.post('/phones/:id/tags', async (req, res) => {
  try {
    const phone_id = parseInt(String(req.params.id), 10)
    const tag      = String(req.body.tag ?? '').trim().toLowerCase()
    if (!tag) {
      res.status(400).json({ success: false, message: 'tag is required.' })
      return
    }
    await pool.query(
      `INSERT INTO phone_tags (phone_id, tag) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
      [phone_id, tag]
    )
    res.json({ success: true, message: `Tag "${tag}" added.` })
  } catch {
    res.status(500).json({ success: false, message: 'Failed to add tag.' })
  }
})

// DELETE /api/v1/admin/phones/:id/tags/:tag
adminRoutes.delete('/phones/:id/tags/:tag', async (req, res) => {
  try {
    const phone_id = parseInt(String(req.params.id), 10)
    const tag      = String(req.params.tag)
    await pool.query(
      `DELETE FROM phone_tags WHERE phone_id = $1 AND tag = $2`,
      [phone_id, tag]
    )
    res.json({ success: true, message: `Tag "${tag}" removed.` })
  } catch {
    res.status(500).json({ success: false, message: 'Failed to remove tag.' })
  }
})

// ── Brand Management ───────────────────────────────────────────────────────

// GET /api/v1/admin/brands
adminRoutes.get('/brands', async (_req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, name, slug, os_type, logo_url, is_active FROM brands ORDER BY name ASC`
    )
    res.json({ success: true, data: result.rows })
  } catch {
    res.status(500).json({ success: false, message: 'Failed to fetch brands.' })
  }
})

// POST /api/v1/admin/brands — add a new brand
adminRoutes.post('/brands', async (req, res) => {
  try {
    const { name, slug, os_type, logo_url } = req.body
    if (!name || !slug || !os_type) {
      res.status(400).json({ success: false, message: 'name, slug, and os_type are required.' })
      return
    }
    const result = await pool.query(
      `INSERT INTO brands (name, slug, os_type, logo_url, is_active)
       VALUES ($1, $2, $3, $4, true) RETURNING id, name, slug`,
      [name, slug, os_type, logo_url ?? null]
    )
    res.status(201).json({ success: true, data: result.rows[0], message: 'Brand added.' })
  } catch (err: any) {
    if (err.code === '23505') {
      res.status(409).json({ success: false, message: 'A brand with this slug already exists.' })
    } else {
      res.status(500).json({ success: false, message: 'Failed to add brand.' })
    }
  }
})

// PATCH /api/v1/admin/brands/:id/toggle — toggle active/inactive
adminRoutes.patch('/brands/:id/toggle', async (req, res) => {
  try {
    const id = parseInt(String(req.params.id), 10)
    const result = await pool.query(
      `UPDATE brands SET is_active = NOT is_active WHERE id = $1 RETURNING is_active`,
      [id]
    )
    const is_active = result.rows[0]?.is_active
    res.json({ success: true, message: is_active ? 'Brand activated.' : 'Brand deactivated.' })
  } catch {
    res.status(500).json({ success: false, message: 'Failed to toggle brand.' })
  }
})

// ── Slug Audit (Service-driven) ───────────────────────────────────────────

// GET /api/v1/admin/slug-audit
adminRoutes.get('/slug-audit', async (_req, res) => {
  try {
    const result = await runSlugAudit()

    res.json({
      success: true,
      data: result.issues,
      summary: result.summary,
      total: result.total,
    })
  } catch (err) {
    console.error('[admin] slug audit failed:', err)
    res.status(500).json({ success: false, message: 'Failed to run slug audit.' })
  }
})

// POST /api/v1/admin/slug-audit/fix
// Optional body: { dry_run?: boolean }
adminRoutes.post('/slug-audit/fix', async (req, res) => {
  try {
    const dry_run = Boolean(req.body?.dry_run)
    const result = await fixSlugAuditIssues({ dryRun: dry_run })

    res.json({
      success: true,
      updated: result.updated,
      skipped: result.skipped,
      summary: result.summary,
      dry_run: result.dryRun,
      message: result.dryRun
        ? `Dry run complete. Would update ${result.updated.length}, would skip ${result.skipped.length}.`
        : `Updated ${result.updated.length}, skipped ${result.skipped.length}.`,
    })
  } catch (err) {
    console.error('[admin] slug fix failed:', err)
    res.status(500).json({ success: false, message: 'Fix failed.' })
  }
})

// ── Scoped Sync & Image Repopulation ──────────────────────────────────────

// POST /api/v1/admin/sync-prices/scoped
// Body: { os_type?: 'android'|'ios', brand_slug?: string }
adminRoutes.post('/sync-prices/scoped', async (req, res) => {
  try {
    if (!manualScrapingEnabled()) {
      sendManualScrapingDisabled(res)
      return
    }

    const { os_type, brand_slug } = req.body as { os_type?: string; brand_slug?: string }

    if (!os_type && !brand_slug) {
      res.status(400).json({ success: false, message: 'Provide os_type or brand_slug.' })
      return
    }

    // Build filter
    const conditions: string[] = ['p.is_active = true']
    const values: string[] = []
    let paramIndex = 1

    if (os_type) {
      conditions.push(`p.os_type = $${paramIndex++}`)
      values.push(os_type)
    }
    if (brand_slug) {
      conditions.push(`b.slug = $${paramIndex++}`)
      values.push(brand_slug)
    }

    const result = await pool.query<{ id: number; name: string }>(
      `SELECT p.id, p.name FROM phones p
       JOIN brands b ON b.id = p.brand_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY p.name ASC`,
      values
    )

    const phones = result.rows
    if (phones.length === 0) {
      res.json({ success: true, message: 'No phones found matching the filter.' })
      return
    }

    const label = brand_slug ?? os_type
    console.log(`[admin] Scoped price sync started for ${label} — ${phones.length} phones`)

    // Fire and forget
    ;(async () => {
      const { runPriceSyncForPhones } = await import('../jobs/priceSync')
      await runPriceSyncForPhones(phones)
      console.log(`[admin] Scoped price sync complete for ${label}`)
    })()

    res.json({
      success: true,
      message: `Price sync started for ${phones.length} ${label} phone${phones.length !== 1 ? 's' : ''}. Watch server logs.`,
    })
  } catch {
    res.status(500).json({ success: false, message: 'Failed to start scoped sync.' })
  }
})

// POST /api/v1/admin/repopulate-images/scoped
// Body: { os_type?: 'android'|'ios', brand_slug?: string }
adminRoutes.post('/repopulate-images/scoped', async (req, res) => {
  try {
    const { os_type, brand_slug } = req.body as { os_type?: string; brand_slug?: string }

    if (!os_type && !brand_slug) {
      res.status(400).json({ success: false, message: 'Provide os_type or brand_slug.' })
      return
    }

    const conditions: string[] = ['p.is_active = true']
    const values: string[] = []
    let paramIndex = 1

    if (os_type) {
      conditions.push(`p.os_type = $${paramIndex++}`)
      values.push(os_type)
    }
    if (brand_slug) {
      conditions.push(`b.slug = $${paramIndex++}`)
      values.push(brand_slug)
    }

    const result = await pool.query<{ id: number; name: string; slug: string }>(
      `SELECT p.id, p.name, p.slug FROM phones p
       JOIN brands b ON b.id = p.brand_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY p.name ASC`,
      values
    )

    const phones = result.rows
    if (phones.length === 0) {
      res.json({ success: true, message: 'No phones found matching the filter.' })
      return
    }

    const label = brand_slug ?? os_type

    // Reset images for filtered phones
    await pool.query(
      `UPDATE phones SET
         image_url        = '/images/phones/placeholder.png',
         image_status     = 'fallback',
         image_source     = 'fallback',
         image_source_url = NULL
       WHERE id = ANY($1::int[])`,
      [phones.map((p) => p.id)]
    )

    console.log(`[admin] Scoped image repopulation started for ${label} — ${phones.length} phones`)

    ;(async () => {
      for (const phone of phones) {
        try {
          await phoneImageScrapingService.fetchAndSaveLocalImageByPhoneId(phone.id)
          await new Promise((r) => setTimeout(r, 1500))
        } catch (err) {
          console.error(`[admin] Image repopulation failed for ${phone.name}:`, err)
        }
      }
      console.log(`[admin] Scoped image repopulation complete for ${label}`)
    })()

    res.json({
      success: true,
      message: `Image repopulation started for ${phones.length} ${label} phone${phones.length !== 1 ? 's' : ''}. Running in background.`,
    })
  } catch {
    res.status(500).json({ success: false, message: 'Failed to start scoped repopulation.' })
  }
})

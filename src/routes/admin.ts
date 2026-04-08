// decide-api/src/routes/admin.ts

import { Router } from 'express'
import { runPriceSync }       from '../jobs/priceSync'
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

export const adminRoutes = Router()

adminRoutes.use(defaultLimiter, requireMobileAuth, requireAdminRole)

// ── Stats ──────────────────────────────────────────────────────────────────

adminRoutes.get('/stats', async (_req, res) => {
  try {
    const [users, reviews, phones, prices, flagged, noImage, alerts] = await Promise.all([
      pool.query<{ count: string }>('SELECT COUNT(*) FROM users'),
      pool.query<{ count: string }>('SELECT COUNT(*) FROM reviews'),
      pool.query<{ count: string }>('SELECT COUNT(*) FROM phones WHERE is_active = true'),
      pool.query<{ count: string }>('SELECT COUNT(DISTINCT phone_id) FROM prices WHERE is_valid = true'),
      pool.query<{ count: string }>('SELECT COUNT(*) FROM reviews WHERE is_flagged = true'),
      pool.query<{ count: string }>(`SELECT COUNT(*) FROM phones WHERE is_active = true AND (image_url IS NULL OR image_url LIKE '%placeholder%')`),
      pool.query<{ count: string }>('SELECT COUNT(*) FROM price_alerts WHERE is_active = true'),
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
    const result = await pool.query(
      `SELECT id, name, slug, image_url, image_status FROM phones
       WHERE is_active = true AND (image_url IS NULL OR image_url LIKE '%placeholder%')
       ORDER BY name ASC`
    )
    res.json({ success: true, data: result.rows })
  } catch {
    res.status(500).json({ success: false, message: 'Failed to fetch phones' })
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
      'is_active', 'is_featured',
    ]
    const fields: Record<string, unknown> = {}
    for (const key of EDITABLE) {
      if (key in req.body) fields[key] = req.body[key]
    }
    await phoneQueries.updatePhone(id, fields)
    res.json({ success: true, message: 'Phone updated.' })
  } catch {
    res.status(500).json({ success: false, message: 'Failed to update phone' })
  }
})

// ── Alerts ─────────────────────────────────────────────────────────────────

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
  console.log('[admin] Manual price sync triggered')
  runPriceSync().catch((err) => console.error('[admin] Manual sync error:', err))
  res.json({ success: true, message: 'Price sync started. Watch server logs.' })
})

adminRoutes.post('/test-scraper', async (req, res) => {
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
// Runs the scraper for a phone name, looks it up in the DB, and writes
// valid results directly to the prices table — same logic as priceSync
// but for a single phone on demand.
adminRoutes.post('/test-and-save', async (req, res) => {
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

  // Run scraper against both stores
  const [jumiaResult, slotResult] = await Promise.allSettled([
    scrapingService.fetchPriceByName(phone.name, 'jumia'),
    scrapingService.fetchPriceByName(phone.name, 'slot'),
  ])

  const saved: { store: string; price_ngn: number; url: string | null }[] = []
  const errors: { store: string; error: string }[] = []

  for (const [storeName, result] of [
    ['jumia', jumiaResult],
    ['slot',  slotResult],
  ] as const) {
    if (result.status === 'rejected') {
      errors.push({ store: storeName, error: String(result.reason) })
      continue
    }

    const scraped = result.value
    if (!scraped || !scraped.price_ngn) {
      errors.push({ store: storeName, error: 'No valid price found' })
      continue
    }

    // Upsert into prices table — same pattern as priceSync
    await pool.query(
      `INSERT INTO prices (phone_id, store, price_ngn, url, in_stock, is_valid, scraped_at)
       VALUES ($1, $2, $3, $4, true, true, NOW())
       ON CONFLICT (phone_id, store)
       DO UPDATE SET
         price_ngn  = EXCLUDED.price_ngn,
         url        = EXCLUDED.url,
         in_stock   = true,
         is_valid   = true,
         scraped_at = NOW()`,
      [phone.id, storeName, scraped.price_ngn, scraped.url ?? null]
    )

    saved.push({ store: storeName, price_ngn: scraped.price_ngn, url: scraped.url ?? null })
  }

  res.json({
    success:    true,
    phone_id:   phone.id,
    phone_name: phone.name,
    saved,
    errors,
    message: saved.length > 0
      ? `Saved ${saved.length} price${saved.length !== 1 ? 's' : ''} for ${phone.name}. Frontend will reflect this immediately.`
      : `No prices saved — scraper found no valid results.`,
  })
})

// ── Price Management ───────────────────────────────────────────────────────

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

    const pricesResult = await pool.query(
      `SELECT id, store, price_ngn, url, in_stock, is_valid, scraped_at
       FROM prices
       WHERE phone_id = $1
       ORDER BY store ASC, scraped_at DESC`,
      [phone.id]
    )

    res.json({ success: true, data: { phone, prices: pricesResult.rows } })
  } catch {
    res.status(500).json({ success: false, message: 'Failed to fetch prices.' })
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
    const { phoneImageScrapingService } = await import('../services/phoneImageScrapingService')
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
    const { phoneImageScrapingService } = await import('../services/phoneImageScrapingService')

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
    } = req.body

    if (!brand_id || !name || !slug || !os_type) {
      res.status(400).json({ success: false, message: 'brand_id, name, slug, and os_type are required.' })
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
         is_featured, is_active,
         image_url, image_status, image_source
       ) VALUES (
         $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,
         $17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29,$30,$31,$32,true,
         '/images/phones/placeholder.png','fallback','fallback'
       ) RETURNING id, name, slug`,
      [
        brand_id, name, slug, os_type, released_year ?? null,
        display_size_inches ?? null, display_type ?? null, refresh_rate_hz ?? null,
        ram_gb ?? null, storage_gb ?? null, battery_mah ?? null, main_camera_mp ?? null,
        selfie_camera_mp ?? null, chipset ?? null, has_5g, has_nfc,
        charging_speed_w ?? null, has_wireless_charging,
        weight_grams ?? null, has_ip_rating, ip_rating ?? null, build_material ?? null,
        score_battery, score_camera, score_performance, score_build, score_value,
        gray_market_risk, gray_market_note ?? null,
        local_support_quality, local_support_note ?? null,
        is_featured,
      ]
    )

    res.status(201).json({ success: true, data: result.rows[0], message: 'Phone added successfully.' })
  } catch (err: any) {
    if (err.code === '23505') {
      res.status(409).json({ success: false, message: 'A phone with this slug already exists.' })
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
      const { phoneImageScrapingService } = await import('../services/phoneImageScrapingService')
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

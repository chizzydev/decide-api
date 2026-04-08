// decide-api/src/jobs/priceSync.ts

import pool from '../config/db'
import { scrapingService } from '../services/scrapingService'

const STORES: Array<'jumia' | 'slot'> = ['jumia', 'slot']

// ── DB helpers ─────────────────────────────────────────────────────────────

const getAllPhoneIds = async (): Promise<number[]> => {
  const result = await pool.query<{ id: number }>('SELECT id FROM phones ORDER BY id')
  return result.rows.map((row) => row.id)
}

const upsertPrice = async (
  phone_id: number,
  store: 'jumia' | 'slot',
  price_ngn: number,
  url: string | null,
  in_stock: boolean
): Promise<void> => {
  await pool.query(
    `INSERT INTO prices (
       phone_id,
       store,
       price_ngn,
       url,
       in_stock,
       scraped_at,
       is_valid,
       invalid_reason
     )
     VALUES ($1, $2, $3, $4, $5, NOW(), true, NULL)
     ON CONFLICT (phone_id, store)
     DO UPDATE SET
       price_ngn      = EXCLUDED.price_ngn,
       url            = EXCLUDED.url,
       in_stock       = EXCLUDED.in_stock,
       scraped_at     = NOW(),
       is_valid       = true,
       invalid_reason = NULL`,
    [phone_id, store, price_ngn, url, in_stock]
  )
}

const invalidatePrice = async (
  phone_id: number,
  store: 'jumia' | 'slot',
  reason: string
): Promise<void> => {
  await pool.query(
    `UPDATE prices
     SET is_valid = false,
         invalid_reason = $3,
         scraped_at = NOW()
     WHERE phone_id = $1
       AND store = $2`,
    [phone_id, store, reason]
  )
}

const hasExistingPriceRow = async (
  phone_id: number,
  store: 'jumia' | 'slot'
): Promise<boolean> => {
  const result = await pool.query<{ exists: boolean }>(
    `SELECT EXISTS (
       SELECT 1
       FROM prices
       WHERE phone_id = $1
         AND store = $2
     ) AS exists`,
    [phone_id, store]
  )
  return Boolean(result.rows[0]?.exists)
}

const getPreviousValidPrice = async (
  phone_id: number,
  store: 'jumia' | 'slot'
): Promise<{ price_ngn: number; url: string | null } | null> => {
  const result = await pool.query<{ price_ngn: number; url: string | null }>(
    `SELECT price_ngn, url
     FROM prices
     WHERE phone_id = $1
       AND store = $2
       AND is_valid = true
     LIMIT 1`,
    [phone_id, store]
  )

  return result.rows[0] ?? null
}

const getOtherStoreValidPrice = async (
  phone_id: number,
  store: 'jumia' | 'slot'
): Promise<number | null> => {
  const otherStore = store === 'jumia' ? 'slot' : 'jumia'

  const result = await pool.query<{ price_ngn: number }>(
    `SELECT price_ngn
     FROM prices
     WHERE phone_id = $1
       AND store = $2
       AND is_valid = true
     LIMIT 1`,
    [phone_id, otherStore]
  )

  return result.rows[0]?.price_ngn ?? null
}

// ── Price sanity check ─────────────────────────────────────────────────────

const MAX_PHONE_PRICE = 5_000_000
const MIN_REASONABLE_PREVIOUS_RATIO = 0.55
const MAX_REASONABLE_PREVIOUS_RATIO = 2.2
const MIN_REASONABLE_CROSS_STORE_RATIO = 0.55
const MAX_REASONABLE_CROSS_STORE_RATIO = 1.8

const isSanePrice = (price: number): boolean =>
  Number.isFinite(price) && price > 0 && price <= MAX_PHONE_PRICE

const hasTrustedSourceUrl = (url: string | null): boolean =>
  typeof url === 'string' && url.trim().length > 0

const violatesPreviousPriceGuard = (
  nextPrice: number,
  previousPrice: number | null
): boolean => {
  if (!previousPrice || previousPrice <= 0) return false

  const ratio = nextPrice / previousPrice
  return (
    ratio < MIN_REASONABLE_PREVIOUS_RATIO ||
    ratio > MAX_REASONABLE_PREVIOUS_RATIO
  )
}

const violatesCrossStoreGuard = (
  nextPrice: number,
  otherStorePrice: number | null
): boolean => {
  if (!otherStorePrice || otherStorePrice <= 0) return false

  const ratio = nextPrice / otherStorePrice
  return (
    ratio < MIN_REASONABLE_CROSS_STORE_RATIO ||
    ratio > MAX_REASONABLE_CROSS_STORE_RATIO
  )
}

// ── Core sync logic ────────────────────────────────────────────────────────

const syncOne = async (
  phone_id: number,
  store: 'jumia' | 'slot'
): Promise<'success' | 'invalidated' | 'not_found' | 'error'> => {
  try {
    const result = await scrapingService.fetchPrice(phone_id, store)

    if (!result) {
      const exists = await hasExistingPriceRow(phone_id, store)
      if (exists) {
        await invalidatePrice(phone_id, store, 'not_found')
        console.log(`[priceSync] 🚫 phone ${phone_id} on ${store}: marked invalid (no valid listing found)`)
        return 'invalidated'
      }
      console.log(`[priceSync] ⚪ phone ${phone_id} on ${store}: no valid listing found`)
      return 'not_found'
    }

    if (!isSanePrice(result.price_ngn)) {
      console.warn(`[priceSync] Blocked suspicious price for phone ${phone_id} on ${store}: ₦${result.price_ngn}`)
      const exists = await hasExistingPriceRow(phone_id, store)
      if (exists) {
        await invalidatePrice(phone_id, store, 'suspicious_price')
        return 'invalidated'
      }
      return 'error'
    }

    if (!hasTrustedSourceUrl(result.url)) {
      console.warn(`[priceSync] Blocked price for phone ${phone_id} on ${store}: missing source URL`)
      const exists = await hasExistingPriceRow(phone_id, store)
      if (exists) {
        await invalidatePrice(phone_id, store, 'missing_source_url')
        return 'invalidated'
      }
      return 'error'
    }

    const previous = await getPreviousValidPrice(phone_id, store)
    const otherStorePrice = await getOtherStoreValidPrice(phone_id, store)

    if (violatesPreviousPriceGuard(result.price_ngn, previous?.price_ngn ?? null)) {
      console.warn(
        `[priceSync] Blocked large same-store price jump for phone ${phone_id} on ${store}: previous ₦${previous?.price_ngn?.toLocaleString()} -> new ₦${result.price_ngn.toLocaleString()}`
      )
      const exists = await hasExistingPriceRow(phone_id, store)
      if (exists) {
        await invalidatePrice(phone_id, store, 'price_jump_mismatch')
        return 'invalidated'
      }
      return 'error'
    }

    if (violatesCrossStoreGuard(result.price_ngn, otherStorePrice)) {
      console.warn(
        `[priceSync] Blocked suspicious cross-store mismatch for phone ${phone_id} on ${store}: other store ₦${otherStorePrice?.toLocaleString()} vs new ₦${result.price_ngn.toLocaleString()}`
      )
      const exists = await hasExistingPriceRow(phone_id, store)
      if (exists) {
        await invalidatePrice(phone_id, store, 'cross_store_mismatch')
        return 'invalidated'
      }
      return 'error'
    }

    await upsertPrice(phone_id, store, result.price_ngn, result.url, result.in_stock)
    console.log(`[priceSync] ✅ phone ${phone_id} on ${store}: ₦${result.price_ngn.toLocaleString()}`)
    return 'success'
  } catch (err) {
    console.error(`[priceSync] ❌ phone ${phone_id} on ${store}:`, (err as Error).message)
    return 'error'
  }
}

// ── Main export ────────────────────────────────────────────────────────────

export const runPriceSync = async (): Promise<void> => {
  const phoneIds = await getAllPhoneIds()

  if (phoneIds.length === 0) {
    console.log('[priceSync] No phones to sync.')
    return
  }

  console.log(`[priceSync] Syncing ${phoneIds.length} phones across ${STORES.length} stores.`)

  let success = 0
  let invalidated = 0
  let notFound = 0
  let errors = 0

  for (const phone_id of phoneIds) {
    for (const store of STORES) {
      const status = await syncOne(phone_id, store)
      if (status === 'success') success++
      else if (status === 'invalidated') invalidated++
      else if (status === 'not_found') notFound++
      else errors++

      await new Promise((resolve) => setTimeout(resolve, 1000))
    }
  }

  console.log(`[priceSync] Done. ✅ ${success} saved  🚫 ${invalidated} invalidated  ⚪ ${notFound} not found  ❌ ${errors} errors`)
}

// ── Scoped sync — subset of phones ────────────────────────────────────────
// Used by the admin dashboard for brand/OS-scoped syncs.

export const runPriceSyncForPhones = async (
  phones: Array<{ id: number; name: string }>
): Promise<void> => {
  if (phones.length === 0) return

  console.log(`[priceSync] Scoped sync: ${phones.length} phones across ${STORES.length} stores.`)

  let success = 0
  let invalidated = 0
  let notFound = 0
  let errors = 0

  for (const phone of phones) {
    for (const store of STORES) {
      const status = await syncOne(phone.id, store)
      if (status === 'success') success++
      else if (status === 'invalidated') invalidated++
      else if (status === 'not_found') notFound++
      else errors++

      await new Promise((resolve) => setTimeout(resolve, 1000))
    }
  }

  console.log(`[priceSync] Scoped done. ✅ ${success} saved  🚫 ${invalidated} invalidated  ⚪ ${notFound} not found  ❌ ${errors} errors`)
}
// decide-api/src/jobs/priceSync.ts

import pool from '../config/db'
import {
  scrapingService,
  type ScrapedPrice,
  type StoreHtmlFetcher,
} from '../services/scrapingService'

const STORES: Array<'jumia' | 'slot'> = ['jumia', 'slot']

interface ActiveVariantRow {
  id: number
  label: string
  ram_gb: number | null
  storage_gb: number | null
  is_default: boolean
}

// ── DB helpers ─────────────────────────────────────────────────────────────

const getAllPhoneIds = async (): Promise<number[]> => {
  const result = await pool.query<{ id: number }>('SELECT id FROM phones ORDER BY id')
  return result.rows.map((row) => row.id)
}

const getDefaultVariantId = async (phone_id: number): Promise<number | null> => {
  const result = await pool.query<{ id: number }>(
    `SELECT id
     FROM phone_variants
     WHERE phone_id = $1
       AND is_default = true
       AND is_active = true
     LIMIT 1`,
    [phone_id]
  )

  return result.rows[0]?.id ?? null
}

const listActiveVariants = async (phone_id: number): Promise<ActiveVariantRow[]> => {
  const result = await pool.query<ActiveVariantRow>(
    `SELECT id, label, ram_gb, storage_gb, is_default
     FROM phone_variants
     WHERE phone_id = $1
       AND is_active = true
     ORDER BY is_default DESC, storage_gb NULLS LAST, ram_gb NULLS LAST, id ASC`,
    [phone_id]
  )

  return result.rows
}

const formatVariantLabel = (
  storage_gb: number | null,
  ram_gb: number | null
): string | null => {
  if (storage_gb && ram_gb) return `${storage_gb}GB / ${ram_gb}GB RAM`
  if (storage_gb) return `${storage_gb}GB`
  if (ram_gb) return `${ram_gb}GB RAM`
  return null
}

const normalizeVariantLabel = (label: string | null | undefined): string =>
  (label ?? '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase()

const upgradeVariantRow = async (
  variantId: number,
  nextLabel: string,
  ram_gb: number | null,
  storage_gb: number | null
): Promise<number> => {
  const result = await pool.query<{ id: number }>(
    `UPDATE phone_variants
     SET label = $2,
         ram_gb = $3,
         storage_gb = $4,
         is_active = true,
         updated_at = NOW()
     WHERE id = $1
     RETURNING id`,
    [variantId, nextLabel, ram_gb, storage_gb]
  )

  return result.rows[0]?.id ?? variantId
}

const createOrReactivateVariant = async (
  phone_id: number,
  label: string,
  ram_gb: number | null,
  storage_gb: number | null
): Promise<number | null> => {
  const result = await pool.query<{ id: number }>(
    `INSERT INTO phone_variants (
       phone_id,
       label,
       ram_gb,
       storage_gb,
       is_default,
       is_active
     )
     VALUES ($1, $2, $3, $4, false, true)
     ON CONFLICT (phone_id, label)
     DO UPDATE SET
       ram_gb = COALESCE(EXCLUDED.ram_gb, phone_variants.ram_gb),
       storage_gb = COALESCE(EXCLUDED.storage_gb, phone_variants.storage_gb),
       is_active = true,
       updated_at = NOW()
     RETURNING id`,
    [phone_id, label, ram_gb, storage_gb]
  )

  return result.rows[0]?.id ?? null
}

const ensureVariantIdForPrice = async (
  phone_id: number,
  defaultVariantId: number,
  scraped: {
    variant_id?: number | null
    variant_label?: string | null
    variant_ram_gb?: number | null
    variant_storage_gb?: number | null
  }
): Promise<number> => {
  if (scraped.variant_id) {
    return scraped.variant_id
  }

  const storage_gb = scraped.variant_storage_gb ?? null
  const ram_gb = scraped.variant_ram_gb ?? null
  const canonicalLabel = formatVariantLabel(storage_gb, ram_gb)
  const fallbackLabel = normalizeVariantLabel(scraped.variant_label)
  const hasVariantSignal = storage_gb != null || ram_gb != null || fallbackLabel.length > 0

  if (!hasVariantSignal) {
    return defaultVariantId
  }

  const variants = await listActiveVariants(phone_id)

  if (storage_gb != null && ram_gb != null) {
    const exactSpecMatch = variants.find(
      (variant) => variant.storage_gb === storage_gb && variant.ram_gb === ram_gb
    )

    if (exactSpecMatch) {
      return exactSpecMatch.id
    }
  }

  if (storage_gb != null && ram_gb != null && canonicalLabel) {
    const partialCandidates = variants.filter(
      (variant) =>
        (variant.storage_gb === storage_gb && variant.ram_gb == null) ||
        (variant.ram_gb === ram_gb && variant.storage_gb == null)
    )

    if (partialCandidates.length === 1) {
      const competingExactLabel = variants.find(
        (variant) =>
          variant.id !== partialCandidates[0].id &&
          normalizeVariantLabel(variant.label) === normalizeVariantLabel(canonicalLabel)
      )

      if (competingExactLabel) {
        return competingExactLabel.id
      }

      return upgradeVariantRow(
        partialCandidates[0].id,
        canonicalLabel,
        ram_gb,
        storage_gb
      )
    }
  }

  if (storage_gb != null && ram_gb == null) {
    const storageMatches = variants.filter((variant) => variant.storage_gb === storage_gb)
    if (storageMatches.length === 1) {
      return storageMatches[0].id
    }
  }

  if (ram_gb != null && storage_gb == null) {
    const ramMatches = variants.filter((variant) => variant.ram_gb === ram_gb)
    if (ramMatches.length === 1) {
      return ramMatches[0].id
    }
  }

  const labelToPersist = canonicalLabel ?? (fallbackLabel.length > 0 ? scraped.variant_label!.trim() : null)
  if (!labelToPersist) {
    return defaultVariantId
  }

  const labelMatch = variants.find(
    (variant) => normalizeVariantLabel(variant.label) === normalizeVariantLabel(labelToPersist)
  )

  if (labelMatch) {
    if (
      canonicalLabel &&
      (labelMatch.storage_gb !== storage_gb || labelMatch.ram_gb !== ram_gb) &&
      (storage_gb != null || ram_gb != null)
    ) {
      return upgradeVariantRow(labelMatch.id, canonicalLabel, ram_gb, storage_gb)
    }

    return labelMatch.id
  }

  const createdVariantId = await createOrReactivateVariant(
    phone_id,
    labelToPersist,
    ram_gb,
    storage_gb
  )

  if (createdVariantId) {
    console.log(
      `[priceSync] discovered new tracked variant for phone ${phone_id}: ${labelToPersist}`
    )
    return createdVariantId
  }

  return defaultVariantId
}

const upsertPrice = async (
  phone_id: number,
  variant_id: number,
  store: 'jumia' | 'slot',
  price_ngn: number,
  url: string | null,
  in_stock: boolean
): Promise<void> => {
  const latest = await pool.query<{
    id: number
    price_ngn: number
    url: string | null
    in_stock: boolean
    is_valid: boolean
  }>(
    `SELECT id, price_ngn, url, in_stock, is_valid
     FROM prices
     WHERE phone_id = $1
       AND variant_id = $2
       AND store = $3
     ORDER BY scraped_at DESC, id DESC
     LIMIT 1`,
    [phone_id, variant_id, store]
  )

  const latestRow = latest.rows[0]
  const sameSnapshot =
    latestRow &&
    latestRow.is_valid === true &&
    Number(latestRow.price_ngn) === price_ngn &&
    (latestRow.url ?? null) === (url ?? null) &&
    Boolean(latestRow.in_stock) === in_stock

  if (sameSnapshot) {
    await pool.query(
      `UPDATE prices
       SET scraped_at = NOW(),
           is_valid = true,
           invalid_reason = NULL
       WHERE id = $1`,
      [latestRow.id]
    )
    return
  }

  await pool.query(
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
     VALUES ($1, $2, $3, $4, $5, $6, NOW(), true, NULL)`,
    [phone_id, variant_id, store, price_ngn, url, in_stock]
  )
}

const invalidatePrice = async (
  phone_id: number,
  variant_id: number,
  store: 'jumia' | 'slot',
  reason: string
): Promise<void> => {
  await pool.query(
    `UPDATE prices
     SET is_valid = false,
        invalid_reason = $4,
        scraped_at = NOW()
     WHERE phone_id = $1
       AND variant_id = $2
       AND store = $3`,
    [phone_id, variant_id, store, reason]
  )
}

const invalidateSiblingVariantPrices = async (
  phone_id: number,
  variant_id: number,
  store: 'jumia' | 'slot',
  reason: string
): Promise<void> => {
  await pool.query(
    `UPDATE prices
     SET is_valid = false,
         invalid_reason = $4,
         scraped_at = NOW()
     WHERE phone_id = $1
       AND variant_id <> $2
       AND store = $3
       AND is_valid = true`,
    [phone_id, variant_id, store, reason]
  )
}

const hasExistingPriceRow = async (
  phone_id: number,
  variant_id: number,
  store: 'jumia' | 'slot'
): Promise<boolean> => {
  const result = await pool.query<{ exists: boolean }>(
    `SELECT EXISTS (
       SELECT 1
       FROM prices
       WHERE phone_id = $1
         AND variant_id = $2
         AND store = $3
     ) AS exists`,
    [phone_id, variant_id, store]
  )
  return Boolean(result.rows[0]?.exists)
}

const getPreviousValidPrice = async (
  phone_id: number,
  variant_id: number,
  store: 'jumia' | 'slot'
): Promise<{ price_ngn: number; url: string | null } | null> => {
  const result = await pool.query<{ price_ngn: number; url: string | null }>(
    `SELECT price_ngn, url
     FROM prices
     WHERE phone_id = $1
       AND variant_id = $2
       AND store = $3
       AND is_valid = true
     ORDER BY scraped_at DESC, id DESC
     LIMIT 1`,
    [phone_id, variant_id, store]
  )

  return result.rows[0] ?? null
}

const getOtherStoreValidPrice = async (
  phone_id: number,
  variant_id: number,
  store: 'jumia' | 'slot'
): Promise<number | null> => {
  const otherStore = store === 'jumia' ? 'slot' : 'jumia'

  const result = await pool.query<{ price_ngn: number }>(
    `SELECT price_ngn
     FROM prices
     WHERE phone_id = $1
       AND variant_id = $2
       AND store = $3
       AND is_valid = true
     ORDER BY scraped_at DESC, id DESC
     LIMIT 1`,
    [phone_id, variant_id, otherStore]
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
    const defaultVariantId = await getDefaultVariantId(phone_id)

    if (!defaultVariantId) {
      console.warn(`[priceSync] Missing default variant for phone ${phone_id}`)
      return 'error'
    }

    const result = await scrapingService.fetchPrice(phone_id, store)

    if (!result) {
      const exists = await hasExistingPriceRow(phone_id, defaultVariantId, store)
      if (exists) {
        await invalidatePrice(phone_id, defaultVariantId, store, 'not_found')
        console.log(`[priceSync] 🚫 phone ${phone_id} on ${store}: marked invalid (no valid listing found)`)
        return 'invalidated'
      }
      console.log(`[priceSync] ⚪ phone ${phone_id} on ${store}: no valid listing found`)
      return 'not_found'
    }

    const variant_id = await ensureVariantIdForPrice(phone_id, defaultVariantId, result)

    if (!isSanePrice(result.price_ngn)) {
      console.warn(`[priceSync] Blocked suspicious price for phone ${phone_id} on ${store}: ₦${result.price_ngn}`)
      const exists = await hasExistingPriceRow(phone_id, variant_id, store)
      if (exists) {
        await invalidatePrice(phone_id, variant_id, store, 'suspicious_price')
        return 'invalidated'
      }
      return 'error'
    }

    if (!hasTrustedSourceUrl(result.url)) {
      console.warn(`[priceSync] Blocked price for phone ${phone_id} on ${store}: missing source URL`)
      const exists = await hasExistingPriceRow(phone_id, variant_id, store)
      if (exists) {
        await invalidatePrice(phone_id, variant_id, store, 'missing_source_url')
        return 'invalidated'
      }
      return 'error'
    }

    const previous = await getPreviousValidPrice(phone_id, variant_id, store)
    const otherStorePrice = await getOtherStoreValidPrice(phone_id, variant_id, store)

    if (violatesPreviousPriceGuard(result.price_ngn, previous?.price_ngn ?? null)) {
      console.warn(
        `[priceSync] Blocked large same-store price jump for phone ${phone_id} on ${store}: previous ₦${previous?.price_ngn?.toLocaleString()} -> new ₦${result.price_ngn.toLocaleString()}`
      )
      const exists = await hasExistingPriceRow(phone_id, variant_id, store)
      if (exists) {
        await invalidatePrice(phone_id, variant_id, store, 'price_jump_mismatch')
        return 'invalidated'
      }
      return 'error'
    }

    if (violatesCrossStoreGuard(result.price_ngn, otherStorePrice)) {
      console.warn(
        `[priceSync] Blocked suspicious cross-store mismatch for phone ${phone_id} on ${store}: other store ₦${otherStorePrice?.toLocaleString()} vs new ₦${result.price_ngn.toLocaleString()}`
      )
      const exists = await hasExistingPriceRow(phone_id, variant_id, store)
      if (exists) {
        await invalidatePrice(phone_id, variant_id, store, 'cross_store_mismatch')
        return 'invalidated'
      }
      return 'error'
    }

    await upsertPrice(phone_id, variant_id, store, result.price_ngn, result.url, result.in_stock)
    await invalidateSiblingVariantPrices(phone_id, variant_id, store, 'variant_superseded')
    console.log(`[priceSync] ✅ phone ${phone_id} on ${store}: ₦${result.price_ngn.toLocaleString()}`)
    return 'success'
  } catch (err) {
    console.error(`[priceSync] ❌ phone ${phone_id} on ${store}:`, (err as Error).message)
    return 'error'
  }
}

// ── Main export ────────────────────────────────────────────────────────────

export const runPriceSync = async (): Promise<void> => {
  console.log('[priceSync] Loading active phone queue for full sync.')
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

export interface ScopedPriceSyncSummary {
  processedPhones: number
  success: number
  invalidated: number
  notFound: number
  errors: number
  items: ScopedPriceSyncItem[]
}

export interface ScopedPriceSyncItem {
  phoneId: number
  phoneName: string
  status: 'updated' | 'skipped' | 'failed'
  success: number
  invalidated: number
  notFound: number
  errors: number
}

export interface BrowserJumiaPriceSyncSummary {
  processedPhones: number
  success: number
  skipped: number
  errors: number
  items: BrowserJumiaPriceSyncItem[]
}

export interface BrowserJumiaPriceSyncItem {
  phoneId: number
  phoneName: string
  status: 'updated' | 'skipped' | 'failed'
  price_ngn?: number
  reason?: string
}

export const runPriceSyncForPhones = async (
  phones: Array<{ id: number; name: string }>
): Promise<ScopedPriceSyncSummary> => {
  if (phones.length === 0) {
    return {
      processedPhones: 0,
      success: 0,
      invalidated: 0,
      notFound: 0,
      errors: 0,
      items: [],
    }
  }

  console.log(`[priceSync] Scoped sync: ${phones.length} phones across ${STORES.length} stores.`)

  let success = 0
  let invalidated = 0
  let notFound = 0
  let errors = 0
  const items: ScopedPriceSyncItem[] = []

  for (const phone of phones) {
    let phoneSuccess = 0
    let phoneInvalidated = 0
    let phoneNotFound = 0
    let phoneErrors = 0

    for (const store of STORES) {
      const status = await syncOne(phone.id, store)
      if (status === 'success') {
        success++
        phoneSuccess++
      } else if (status === 'invalidated') {
        invalidated++
        phoneInvalidated++
      } else if (status === 'not_found') {
        notFound++
        phoneNotFound++
      } else {
        errors++
        phoneErrors++
      }

      await new Promise((resolve) => setTimeout(resolve, 1000))
    }

    items.push({
      phoneId: phone.id,
      phoneName: phone.name,
      status:
        phoneSuccess > 0 || phoneInvalidated > 0
          ? 'updated'
          : phoneErrors > 0
          ? 'failed'
          : 'skipped',
      success: phoneSuccess,
      invalidated: phoneInvalidated,
      notFound: phoneNotFound,
      errors: phoneErrors,
    })
  }

  console.log(
    `[priceSync] Scoped done. ${success} saved, ${invalidated} invalidated, ${notFound} not found, ${errors} errors`
  )

  return {
    processedPhones: phones.length,
    success,
    invalidated,
    notFound,
    errors,
    items,
  }
}

const saveBrowserJumiaPrice = async (
  phone_id: number,
  result: ScrapedPrice
): Promise<{ status: 'updated' | 'skipped' | 'failed'; reason?: string }> => {
  const defaultVariantId = await getDefaultVariantId(phone_id)

  if (!defaultVariantId) {
    return { status: 'failed', reason: 'missing default variant' }
  }

  const variant_id = await ensureVariantIdForPrice(phone_id, defaultVariantId, result)

  if (!isSanePrice(result.price_ngn)) {
    return { status: 'failed', reason: `suspicious price ${result.price_ngn}` }
  }

  if (!hasTrustedSourceUrl(result.url)) {
    return { status: 'failed', reason: 'missing source URL' }
  }

  const previous = await getPreviousValidPrice(phone_id, variant_id, 'jumia')
  const otherStorePrice = await getOtherStoreValidPrice(phone_id, variant_id, 'jumia')

  if (violatesPreviousPriceGuard(result.price_ngn, previous?.price_ngn ?? null)) {
    return {
      status: 'failed',
      reason: `large same-store movement from ${previous?.price_ngn ?? 'none'} to ${result.price_ngn}`,
    }
  }

  if (violatesCrossStoreGuard(result.price_ngn, otherStorePrice)) {
    return {
      status: 'failed',
      reason: `cross-store mismatch against ${otherStorePrice ?? 'none'}`,
    }
  }

  await upsertPrice(phone_id, variant_id, 'jumia', result.price_ngn, result.url, result.in_stock)
  await invalidateSiblingVariantPrices(phone_id, variant_id, 'jumia', 'variant_superseded')

  return { status: 'updated' }
}

export const runBrowserJumiaPriceSyncForPhones = async (
  phones: Array<{ id: number; name: string }>,
  htmlFetcher: StoreHtmlFetcher,
  delayMs = 2500
): Promise<BrowserJumiaPriceSyncSummary> => {
  let success = 0
  let skipped = 0
  let errors = 0
  const items: BrowserJumiaPriceSyncItem[] = []

  for (const phone of phones) {
    try {
      const result = await scrapingService.fetchJumiaPriceWithHtmlFetcher(phone.id, htmlFetcher)

      if (!result) {
        skipped += 1
        items.push({
          phoneId: phone.id,
          phoneName: phone.name,
          status: 'skipped',
          reason: 'no strong Jumia listing found',
        })
      } else {
        const saveResult = await saveBrowserJumiaPrice(phone.id, result)

        if (saveResult.status === 'updated') {
          success += 1
          items.push({
            phoneId: phone.id,
            phoneName: phone.name,
            status: 'updated',
            price_ngn: result.price_ngn,
          })
          console.log(
            `[jumia-browser-price-sync] ${phone.name}: saved ₦${result.price_ngn.toLocaleString()}`
          )
        } else {
          errors += 1
          items.push({
            phoneId: phone.id,
            phoneName: phone.name,
            status: 'failed',
            price_ngn: result.price_ngn,
            reason: saveResult.reason,
          })
          console.warn(
            `[jumia-browser-price-sync] ${phone.name}: ${saveResult.reason ?? 'failed'}`
          )
        }
      }
    } catch (error) {
      errors += 1
      items.push({
        phoneId: phone.id,
        phoneName: phone.name,
        status: 'failed',
        reason: error instanceof Error ? error.message : 'unknown error',
      })
      console.warn(
        `[jumia-browser-price-sync] ${phone.name}: ${
          error instanceof Error ? error.message : 'unknown error'
        }`
      )
    }

    await new Promise((resolve) => setTimeout(resolve, delayMs))
  }

  return {
    processedPhones: phones.length,
    success,
    skipped,
    errors,
    items,
  }
}


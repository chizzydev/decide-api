// decide-api/src/scripts/populatePhoneImages.ts

import 'dotenv/config'

import pool from '../config/db'
import { phoneImageScrapingService } from '../services/phoneImageScrapingService'

type PhoneRow = {
  id:           number
  name:         string
  slug:         string
  image_url:    string | null
  image_status: string | null
  image_source: string | null
}

const BATCH_DELAY_MS = 1500

const sleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms))

const isLocalImagePath = (value: string | null): boolean =>
  typeof value === 'string' && value.startsWith('/images/phones/')

const isPlaceholder = (value: string | null): boolean =>
  typeof value === 'string' && value.includes('placeholder')

// A phone should be skipped only if:
// - It has a local image path (not placeholder)
// - It is marked resolved
// - It came from a trusted non-store source (manual)
const shouldSkip = (phone: PhoneRow): boolean =>
  !!phone.image_url &&
  isLocalImagePath(phone.image_url) &&
  !isPlaceholder(phone.image_url) &&
  phone.image_status === 'resolved' &&
  phone.image_source === 'manual'

async function getPhonesToProcess(): Promise<PhoneRow[]> {
  const { rows } = await pool.query<PhoneRow>(`
    SELECT
      id,
      name,
      slug,
      image_url,
      image_status,
      image_source
    FROM phones
    WHERE
      -- No image at all
      image_url IS NULL
      -- Explicitly marked as needing work
      OR image_status IN ('pending', 'not_found', 'fallback')
      -- Has placeholder path
      OR image_url LIKE '%placeholder%'
      -- External URL not yet localized
      OR (image_url LIKE 'http%' AND image_url NOT LIKE '/images/phones/%')
    ORDER BY id ASC
  `)
  return rows
}

async function run() {
  console.log('🖼️  Starting phone image population...\n')

  const phones = await getPhonesToProcess()
  console.log(`🔎 ${phones.length} phones queued\n`)

  let resolved   = 0
  let fallback   = 0
  let skipped    = 0
  let failed     = 0

  for (const phone of phones) {
    console.log(`Searching: ${phone.name}`)

    try {
      if (shouldSkip(phone)) {
        console.log('⏭️  Already resolved from trusted source — skipping\n')
        skipped++
        continue
      }

      // External URL already exists — try to download and localize it directly
      if (
        phone.image_url &&
        phone.image_url.startsWith('http') &&
        !isLocalImagePath(phone.image_url)
      ) {
        const localized =
          await phoneImageScrapingService.localizeExistingExternalImage(phone.id)

        if (localized && !isPlaceholder(localized)) {
          console.log(`✅ Localized existing image: ${localized}\n`)
          resolved++
        } else {
          console.log('⚠️  Existing external image failed — will scrape fresh\n')
          // Fall through to fresh scrape below
          const result =
            await phoneImageScrapingService.fetchAndSaveLocalImageByPhoneId(phone.id)

          if (result.localPath && !isPlaceholder(result.localPath)) {
            console.log(`✅ Saved from ${result.source}: ${result.localPath}\n`)
            resolved++
          } else {
            console.log('⚠️  No valid image found. Fallback assigned\n')
            fallback++
          }
        }

        await sleep(BATCH_DELAY_MS)
        continue
      }

      // Fresh scrape
      const result =
        await phoneImageScrapingService.fetchAndSaveLocalImageByPhoneId(phone.id)

      if (result.localPath && !isPlaceholder(result.localPath)) {
        console.log(`✅ Saved from ${result.source}: ${result.localPath}\n`)
        resolved++
      } else {
        console.log('⚠️  No valid image found. Fallback assigned\n')
        fallback++
      }
    } catch (error) {
      console.error(`❌ Failed for ${phone.name}:`, (error as Error).message, '\n')
      failed++
    }

    await sleep(BATCH_DELAY_MS)
  }

  console.log('🎉 Done!')
  console.log(`✅ Resolved:  ${resolved}`)
  console.log(`⏭️  Skipped:   ${skipped}`)
  console.log(`🛟 Fallback:  ${fallback}`)
  console.log(`❌ Failed:    ${failed}`)

  await pool.end()
  process.exit(0)
}

run().catch(async (err) => {
  console.error('Script failed:', err)
  try { await pool.end() } catch {}
  process.exit(1)
})
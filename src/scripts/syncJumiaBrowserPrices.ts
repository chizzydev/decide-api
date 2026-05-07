import 'dotenv/config'
import puppeteer, { Browser, Page } from 'puppeteer'
import pool from '../config/db'
import { runBrowserJumiaPriceSyncForPhones } from '../jobs/priceSync'
import { type StoreHtmlFetcher } from '../services/scrapingService'

type CliOptions = {
  limit: number | null
  phoneId: number | null
  phoneSlug: string | null
  brandSlug: string | null
  headed: boolean
  delayMs: number
}

const parseArgs = (): CliOptions => {
  const options: CliOptions = {
    limit: 10,
    phoneId: null,
    phoneSlug: null,
    brandSlug: null,
    headed: true,
    delayMs: 2500,
  }

  for (const arg of process.argv.slice(2)) {
    const [key, value = ''] = arg.replace(/^--/, '').split('=')

    if (key === 'limit') {
      options.limit = value === 'all' ? null : Math.max(1, Math.min(Number(value) || 10, 200))
    }
    if (key === 'phone-id') options.phoneId = Number(value) || null
    if (key === 'phone-slug' || key === 'slug') options.phoneSlug = value.trim() || null
    if (key === 'brand' || key === 'brand-slug') options.brandSlug = value.trim() || null
    if (key === 'headless') options.headed = false
    if (key === 'delay-ms') options.delayMs = Math.max(1000, Number(value) || 2500)
  }

  return options
}

const wait = (milliseconds: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, milliseconds))

const isLikelyChallengeHtml = (html: string): boolean => {
  const normalized = html.toLowerCase()

  return (
    normalized.includes('captcha') ||
    normalized.includes('are you human') ||
    normalized.includes('just a moment') ||
    normalized.includes('access denied') ||
    normalized.includes('unusual traffic') ||
    normalized.includes('verify you are human')
  )
}

const waitForChallengeToClear = async (page: Page): Promise<void> => {
  const startedAt = Date.now()

  while (Date.now() - startedAt < 120_000) {
    const html = await page.content()
    if (!isLikelyChallengeHtml(html)) return
    await wait(3000)
  }
}

const createBrowserHtmlFetcher = async (browser: Browser): Promise<StoreHtmlFetcher> => {
  const page = await browser.newPage()
  await page.setViewport({ width: 1365, height: 900 })
  await page.setUserAgent(
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36'
  )
  await page.setExtraHTTPHeaders({
    'Accept-Language': 'en-NG,en;q=0.9',
  })

  return async (url: string) => {
    console.log(`[jumia-browser-price-sync] Opening ${url}`)

    await page.goto(url, {
      waitUntil: 'networkidle2',
      timeout: 90_000,
    })

    let html = await page.content()

    if (isLikelyChallengeHtml(html)) {
      console.log(
        '[jumia-browser-price-sync] Jumia showed a challenge. Complete it in the browser window if prompted; waiting up to 2 minutes.'
      )
      await waitForChallengeToClear(page)
      html = await page.content()
    }

    return {
      html,
      finalUrl: page.url(),
    }
  }
}

const getTargetPhones = async (
  options: CliOptions
): Promise<Array<{ id: number; name: string }>> => {
  if (options.phoneId) {
    const result = await pool.query<{ id: number; name: string }>(
      `SELECT id, name
       FROM phones
       WHERE id = $1
         AND is_active = true
       LIMIT 1`,
      [options.phoneId]
    )

    return result.rows
  }

  if (options.phoneSlug) {
    const result = await pool.query<{ id: number; name: string }>(
      `SELECT id, name
       FROM phones
       WHERE slug = $1
         AND is_active = true
       LIMIT 1`,
      [options.phoneSlug]
    )

    return result.rows
  }

  if (options.brandSlug && options.limit === null) {
    const result = await pool.query<{ id: number; name: string }>(
      `SELECT p.id, p.name
       FROM phones p
       JOIN brands b ON b.id = p.brand_id
       WHERE p.is_active = true
         AND b.is_active = true
         AND b.slug = $1
       ORDER BY p.name ASC, p.id ASC`,
      [options.brandSlug]
    )

    return result.rows
  }

  if (options.limit === null) {
    throw new Error('Use --limit=all together with --brand=<slug> so the full sync stays controlled.')
  }

  const conditions = ['p.is_active = true', 'b.is_active = true']
  const values: Array<string | number> = []
  let paramIndex = 1

  if (options.brandSlug) {
    conditions.push(`b.slug = $${paramIndex++}`)
    values.push(options.brandSlug)
  }

  values.push(options.limit)

  const result = await pool.query<{ id: number; name: string }>(
    `SELECT p.id, p.name
     FROM phones p
     JOIN brands b ON b.id = p.brand_id
     LEFT JOIN LATERAL (
       SELECT MAX(pr.scraped_at) AS last_jumia_price_at
       FROM prices pr
       WHERE pr.phone_id = p.id
         AND pr.store = 'jumia'
         AND pr.is_valid = true
     ) AS latest_jumia ON TRUE
     WHERE ${conditions.join(' AND ')}
     ORDER BY
       latest_jumia.last_jumia_price_at ASC NULLS FIRST,
       p.id ASC
     LIMIT $${paramIndex}`,
    values
  )

  return result.rows
}

const main = async () => {
  const options = parseArgs()
  const browser = await puppeteer.launch({
    headless: !options.headed,
    defaultViewport: null,
    args: ['--disable-blink-features=AutomationControlled'],
  })

  try {
    const htmlFetcher = await createBrowserHtmlFetcher(browser)
    const targets = await getTargetPhones(options)

    console.log(
      `[jumia-browser-price-sync] Syncing ${targets.length} phone${targets.length === 1 ? '' : 's'}${options.phoneSlug ? ` for ${options.phoneSlug}` : options.brandSlug ? ` for ${options.brandSlug}` : ''} with local browser ingestion.`
    )

    const summary = await runBrowserJumiaPriceSyncForPhones(
      targets,
      htmlFetcher,
      options.delayMs
    )

    console.log(
      `[jumia-browser-price-sync] Done. ${summary.success} saved, ${summary.skipped} skipped, ${summary.errors} failed.`
    )
  } finally {
    await browser.close()
    await pool.end()
  }
}

main().catch(async (error) => {
  console.error('[jumia-browser-price-sync] Failed:', error)
  await pool.end()
  process.exit(1)
})

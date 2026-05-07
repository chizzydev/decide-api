import 'dotenv/config'
import puppeteer, { Browser, Page } from 'puppeteer'
import pool from '../config/db'
import { phoneQueries } from '../db/queries/phoneQueries'
import { marketplaceScrapingService } from '../services/marketplaceScrapingService'
import { isJijiBlockedHtml } from '../utils/jijiBlockDetection'

type CliOptions = {
  limit: number | null
  phoneId: number | null
  phoneSlug: string | null
  phoneName: string | null
  brandSlug: string | null
  headed: boolean
  scope: 'missing_trusted_prices' | 'all'
  delayMs: number
}

const parseArgs = (): CliOptions => {
  const options: CliOptions = {
    limit: 10,
    phoneId: null,
    phoneSlug: null,
    phoneName: null,
    brandSlug: null,
    headed: true,
    scope: 'missing_trusted_prices',
    delayMs: 2500,
  }

  for (const arg of process.argv.slice(2)) {
    const [key, value = ''] = arg.replace(/^--/, '').split('=')

    if (key === 'limit') {
      options.limit = value === 'all' ? null : Math.max(1, Math.min(Number(value) || 10, 200))
    }
    if (key === 'phone-id') options.phoneId = Number(value) || null
    if (key === 'phone-slug' || key === 'slug') options.phoneSlug = value.trim() || null
    if (key === 'phone-name') options.phoneName = value.trim() || null
    if (key === 'brand' || key === 'brand-slug') options.brandSlug = value.trim() || null
    if (key === 'headless') options.headed = false
    if (key === 'scope' && value === 'all') options.scope = 'all'
    if (key === 'delay-ms') options.delayMs = Math.max(1000, Number(value) || 2500)
  }

  return options
}

const wait = (milliseconds: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, milliseconds))

const createBrowserHtmlFetcher = async (browser: Browser): Promise<(searchTerm: string) => Promise<string>> => {
  const page = await browser.newPage()
  await page.setViewport({ width: 1365, height: 900 })
  await page.setUserAgent(
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36'
  )
  await page.setExtraHTTPHeaders({
    'Accept-Language': 'en-NG,en;q=0.9',
  })

  return async (searchTerm: string): Promise<string> => {
    const url = `https://jiji.ng/search?query=${encodeURIComponent(searchTerm)}`
    console.log(`[jiji-browser-sync] Opening ${url}`)

    await page.goto(url, {
      waitUntil: 'networkidle2',
      timeout: 90_000,
    })

    let html = await page.content()

    if (isJijiBlockedHtml(html)) {
      console.log(
        '[jiji-browser-sync] Jiji showed a challenge. Complete it in the browser window if prompted; waiting up to 2 minutes.'
      )

      await waitForChallengeToClear(page)
      html = await page.content()
    }

    return html
  }
}

const waitForChallengeToClear = async (page: Page): Promise<void> => {
  const startedAt = Date.now()

  while (Date.now() - startedAt < 120_000) {
    const html = await page.content()
    if (!isJijiBlockedHtml(html)) return
    await wait(3000)
  }
}

const getTargetPhones = async (options: CliOptions): Promise<Array<{ id: number; name: string }>> => {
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

  if (options.phoneName) {
    const result = await marketplaceScrapingService.syncJijiOffersByName(options.phoneName)
    return result ? [{ id: result.phone_id, name: result.phone_name }] : []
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

  const candidates = await phoneQueries.getMarketplaceOfferCandidates({
    scope: options.scope,
    limit: options.limit,
    brandSlug: options.brandSlug ?? undefined,
  })

  return candidates.map((candidate) => ({
    id: candidate.id,
    name: candidate.name,
  }))
}

const main = async () => {
  const options = parseArgs()

  if (options.phoneName) {
    console.log(
      '[jiji-browser-sync] Use --phone-id for one-phone browser sync. --phone-name is only supported by the regular server scraper.'
    )
    process.exitCode = 1
    return
  }

  const browser = await puppeteer.launch({
    headless: !options.headed,
    defaultViewport: null,
    args: ['--disable-blink-features=AutomationControlled'],
  })

  try {
    const htmlFetcher = await createBrowserHtmlFetcher(browser)
    const targets = await getTargetPhones(options)

    console.log(
      `[jiji-browser-sync] Syncing ${targets.length} phone${targets.length === 1 ? '' : 's'}${options.phoneSlug ? ` for ${options.phoneSlug}` : options.brandSlug ? ` for ${options.brandSlug}` : ''} with local browser ingestion.`
    )

    let savedTotal = 0

    for (const phone of targets) {
      try {
        const result = await marketplaceScrapingService.syncJijiOffersForPhoneWithHtmlFetcher(
          phone.id,
          htmlFetcher
        )

        savedTotal += result.saved.length
        console.log(
          `[jiji-browser-sync] ${result.phone_name}: saved ${result.saved.length}/${result.found}`
        )
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'Unknown browser Jiji sync error'
        console.warn(`[jiji-browser-sync] ${phone.name}: ${message}`)
      }

      await wait(options.delayMs)
    }

    console.log(`[jiji-browser-sync] Done. Saved ${savedTotal} active Jiji signal(s).`)
  } finally {
    await browser.close()
    await pool.end()
  }
}

main().catch(async (error) => {
  console.error('[jiji-browser-sync] Failed:', error)
  await pool.end()
  process.exit(1)
})

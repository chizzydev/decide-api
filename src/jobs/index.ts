// decide-api/src/jobs/index.ts
// Registers and starts all cron jobs.
// Called once from src/index.ts after the server starts.
// All job schedules are defined here so they are visible in one place.

import cron from 'node-cron'
import { runPriceSync }    from './priceSync'
import { runMarketplaceSync } from './marketplaceSync'
import { runAlertChecker } from './alertChecker'
import { runDataSync }     from './dataSync'
import { env } from '../config/env'

// Validates a cron expression before scheduling.
// Prevents a typo in a schedule string from silently failing.
const schedule = (
  expression: string,
  name: string,
  task: () => Promise<void>
): void => {
  if (!cron.validate(expression)) {
    console.error(`[jobs] Invalid cron expression for "${name}": ${expression}`)
    process.exit(1)
  }

  cron.schedule(expression, async () => {
    console.log(`[jobs] Starting: ${name}`)

    try {
      await task()
      console.log(`[jobs] Completed: ${name}`)
    } catch (err) {
      // Log the failure but do not crash the server.
      // A failed cron job should never bring down the API.
      console.error(`[jobs] Failed: ${name}`, err)
    }
  })

  console.log(`[jobs] Scheduled: ${name} — ${expression}`)
}

export const startJobs = (): void => {
  const scheduledScrapingEnabled = env.SCHEDULED_SCRAPING_ENABLED === 'true'

  // Price sync — runs every 6 hours
  // 0 */6 * * * = at minute 0 of every 6th hour
  if (scheduledScrapingEnabled) {
    schedule('0 */6 * * *', 'priceSync', runPriceSync)
  } else {
    console.log('[jobs] Skipped: priceSync — scheduled scraping is disabled')
  }

  // Marketplace sync runs after trusted stores, but stays a separate lane.
  // Jiji is not trusted retail truth, yet it should update as a normal market feed.
  if (scheduledScrapingEnabled) {
    schedule('15 */6 * * *', 'marketplaceSync', runMarketplaceSync)
  } else {
    console.log('[jobs] Skipped: marketplaceSync — scheduled scraping is disabled')
  }

  // Alert checker — runs 30 minutes after every price sync
  // This gap ensures trusted and marketplace prices are updated before alerts are checked
  // 30 */6 * * * = at minute 30 of every 6th hour
  schedule('30 */6 * * *', 'alertChecker', runAlertChecker)

  // Spec sync — runs once weekly on Sunday at 02:00
  // Fetches fresh phone specs from GSMArena API and upserts phones table
  // 0 2 * * 0 = at 02:00 on Sunday
  schedule('0 2 * * 0', 'dataSync', runDataSync)

  console.log('[jobs] All jobs scheduled successfully')
}

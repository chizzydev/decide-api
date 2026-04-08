// decide-api/src/jobs/dataSync.ts

import { phoneDataService } from '../services/phoneDataService.test'
import { logger } from '../utils/logger'

export const runDataSync = async (): Promise<void> => {
  logger.info('[dataSync] Starting weekly spec sync...')

  const startTime = Date.now()

  const result = await phoneDataService.syncAllPhones()

  const duration = ((Date.now() - startTime) / 1000).toFixed(1)

  logger.info(
    `[dataSync] Spec sync complete in ${duration}s. ` +
    `Updated: ${result.updated}, ` +
    `Added: ${result.added}, ` +
    `Failed: ${result.failed}`
  )
}
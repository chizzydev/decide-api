// decide-api/src/jobs/alertChecker.ts
// Runs 30 minutes after every priceSync cycle.
// Delegates entirely to alertService.checkAndFireAlerts —
// the job file is only responsible for running the task
// and logging the outcome at the scheduler level.

import { alertService } from '../services/alertService'

export const runAlertChecker = async (): Promise<void> => {
  console.log('[alertChecker] Checking active alerts against current prices.')

  await alertService.checkAndFireAlerts()

  console.log('[alertChecker] Alert check cycle complete.')
}
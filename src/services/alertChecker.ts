// decide-api/src/services/alertChecker.ts

import { alertService } from './alertService'

export const alertChecker = {

  run: async (): Promise<void> => {
    console.log('[alertChecker] Running alert check...')
    try {
      await alertService.checkAndFireAlerts()
    } catch (err) {
      console.error('[alertChecker] Unexpected error during alert check:', err)
    }
  },

}
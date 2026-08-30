import type { ErrorRequestHandler } from 'express'
import * as Sentry from '@sentry/node'
import { getDatabasePoolSnapshot } from '../config/db'
import { isDatabaseTimeout } from '../utils/databaseErrors'

// Runs before Sentry's handler so the original error includes pool diagnostics.
export const databaseErrorContext: ErrorRequestHandler = (error, req, _res, next) => {
  if (error instanceof Error && isDatabaseTimeout(error)) {
    const snapshot = getDatabasePoolSnapshot()
    Sentry.setContext('database_pool', snapshot)
    console.error('[database] Request timed out', {
      method: req.method,
      route: req.route?.path ?? 'unmatched',
      reason: error.message,
      ...snapshot,
    })
  }
  next(error)
}

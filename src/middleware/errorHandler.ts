// decide-api/src/middleware/errorHandler.ts
// Global error handler — the last middleware registered in index.ts.
// Catches every error thrown anywhere in the app and returns
// a clean JSON response. Never exposes stack traces in production.

import { Request, Response, NextFunction } from 'express'
import { env } from '../config/env'
import { isDatabaseTimeout } from '../utils/databaseErrors'

interface AppError extends Error {
  statusCode?: number
}

export const errorHandler = (
  err: AppError,
  _req: Request,
  res: Response,
  _next: NextFunction
): void => {
  const databaseTimeout = isDatabaseTimeout(err)
  const statusCode = databaseTimeout ? 503 : err.statusCode ?? 500

  // Public routes may already have set cache headers before a failure.
  res.setHeader('Cache-Control', 'no-store')
  if (databaseTimeout) res.setHeader('Retry-After', '5')

  const message =
    databaseTimeout
      ? 'The service is temporarily busy. Please try again shortly.'
      : env.NODE_ENV === 'production' && statusCode === 500
      ? 'Something went wrong. Please try again.'
      : err.message

  res.status(statusCode).json({
    success: false,
    message,
    data: null,
  })

  // Log the full error internally regardless of environment
  if (statusCode === 500) {
    console.error(`[ERROR] ${err.message}`)
    console.error(err.stack)
  }
}

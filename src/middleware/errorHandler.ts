// decide-api/src/middleware/errorHandler.ts
// Global error handler — the last middleware registered in index.ts.
// Catches every error thrown anywhere in the app and returns
// a clean JSON response. Never exposes stack traces in production.

import { Request, Response, NextFunction } from 'express'
import { env } from '../config/env'

interface AppError extends Error {
  statusCode?: number
}

export const errorHandler = (
  err: AppError,
  _req: Request,
  res: Response,
  _next: NextFunction
): void => {
  const statusCode = err.statusCode ?? 500

  const message =
    env.NODE_ENV === 'production' && statusCode === 500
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
import * as Sentry from '@sentry/node'
import type { Express } from 'express'
import { env } from './env'

let sentryInitialized = false

export const initSentry = (): void => {
  if (sentryInitialized || !env.SENTRY_DSN || env.SENTRY_ENABLED === 'false') {
    return
  }

  Sentry.init({
    dsn: env.SENTRY_DSN,
    environment: env.NODE_ENV,
    tracesSampleRate: env.SENTRY_TRACES_SAMPLE_RATE,
  })
  sentryInitialized = true
}

export const setupSentryExpressErrorHandler = (app: Express): void => {
  if (!env.SENTRY_DSN || env.SENTRY_ENABLED === 'false') return

  Sentry.setupExpressErrorHandler(app)
}

initSentry()

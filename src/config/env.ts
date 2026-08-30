// decide-api/src/config/env.ts

import { z } from 'zod'

const optionalNonEmptyString = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.string().min(1).optional()
)

const optionalPositiveIntWithDefault = (defaultValue: number) =>
  z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    z.coerce.number().int().positive().default(defaultValue)
  )

const defaultDatabasePoolMax = process.env.NODE_ENV === 'production' ? 5 : 10

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.string().transform((val) => parseInt(val, 10)).pipe(z.number().min(1)),

  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  DATABASE_CONNECT_TIMEOUT_MS: z.coerce.number().int().positive().default(10000),
  DATABASE_CONNECT_RETRIES: z.coerce.number().int().positive().default(5),
  DATABASE_CONNECT_RETRY_DELAY_MS: z.coerce.number().int().positive().default(3000),
  DATABASE_POOL_MAX: optionalPositiveIntWithDefault(defaultDatabasePoolMax),
  DATABASE_PUBLIC_READ_TIMEOUT_MS: optionalPositiveIntWithDefault(8000),
  SCHEDULED_SCRAPING_ENABLED: z.enum(['true', 'false']).default('false'),
  MANUAL_SCRAPING_ENABLED: z
    .enum(['true', 'false'])
    .default(process.env.NODE_ENV === 'production' ? 'false' : 'true'),

  FRONTEND_URL: z.string().min(1, 'FRONTEND_URL is required'),
  PUBLIC_FRONTEND_URL: optionalNonEmptyString.pipe(z.string().url().optional()),
  API_PUBLIC_URL: optionalNonEmptyString.pipe(z.string().url().optional()),
  PASSWORD_RESET_URL_BASE: optionalNonEmptyString,

  SENTRY_DSN: optionalNonEmptyString,
  SENTRY_ENABLED: z
    .enum(['true', 'false'])
    .default(process.env.NODE_ENV === 'production' ? 'true' : 'false'),
  SENTRY_TRACES_SAMPLE_RATE: z.coerce.number().min(0).max(1).default(0.05),

  KORA_SECRET_KEY: optionalNonEmptyString,
  KORA_WEBHOOK_SECRET: optionalNonEmptyString,
  KORA_BASE_URL: z.string().url().default('https://api.korapay.com/merchant/api/v1'),
  KORA_ALERT_PREMIUM_AMOUNT_NGN: optionalPositiveIntWithDefault(500),
  KORA_ALERT_PREMIUM_DURATION_DAYS: optionalPositiveIntWithDefault(30),

  RESEND_API_KEY: z.string().min(1, 'RESEND_API_KEY is required'),
  EMAIL_FROM: z.string().min(1, 'EMAIL_FROM is required'),
  SUPPORT_INBOUND_WEBHOOK_KEY: optionalNonEmptyString,
  SUPPORT_INBOX_FORWARD_TO: optionalNonEmptyString.pipe(z.string().email().optional()),
  SUPPORT_INBOX_ALLOWED_TO: optionalNonEmptyString,

  GOOGLE_CLIENT_ID: optionalNonEmptyString,
  GOOGLE_CLIENT_IDS: optionalNonEmptyString,
  GOOGLE_REAUTH_MAX_AGE_MINUTES: z.coerce.number().int().positive().default(10),

  // Phone data source
  //GSMARENA_API_KEY: z.string().min(1, 'GSMARENA_API_KEY is required'),

  MOBILE_ACCESS_TOKEN_SECRET: optionalNonEmptyString.pipe(z.string().min(32).optional()),
  MOBILE_REFRESH_TOKEN_SECRET: optionalNonEmptyString.pipe(z.string().min(32).optional()),
  MOBILE_ACCESS_TOKEN_TTL_MINUTES: z.coerce.number().int().positive().default(15),
  MOBILE_REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(30),
})

const result = envSchema.safeParse(process.env)

if (!result.success) {
  console.error('❌ Invalid environment variables:\n')
  result.error.issues.forEach((issue) => {
    console.error(`  ${issue.path.join('.')}: ${issue.message}`)
  })
  console.error('\nFix the above variables in your .env file and restart.\n')
  process.exit(1)
}

const mobileAccessTokenSecret =
  result.data.MOBILE_ACCESS_TOKEN_SECRET ??
  (result.data.NODE_ENV === 'production'
    ? undefined
    : 'decide-mobile-access-dev-secret-change-before-production')

const mobileRefreshTokenSecret =
  result.data.MOBILE_REFRESH_TOKEN_SECRET ??
  (result.data.NODE_ENV === 'production'
    ? undefined
    : 'decide-mobile-refresh-dev-secret-change-before-production')

const stripTrailingSlash = (value: string): string => value.replace(/\/+$/, '')

const isVercelAppUrl = (value: string): boolean => {
  try {
    return new URL(value).hostname.toLowerCase().endsWith('.vercel.app')
  } catch {
    return false
  }
}

const publicFrontendUrl =
  result.data.PUBLIC_FRONTEND_URL ??
  (result.data.NODE_ENV === 'production' && isVercelAppUrl(result.data.FRONTEND_URL)
    ? 'https://www.decide.com.ng'
    : result.data.FRONTEND_URL)

const rawPasswordResetUrlBase = result.data.PASSWORD_RESET_URL_BASE?.trim()
const passwordResetUrlBase =
  rawPasswordResetUrlBase &&
  !(result.data.NODE_ENV === 'production' && isVercelAppUrl(rawPasswordResetUrlBase))
    ? stripTrailingSlash(rawPasswordResetUrlBase)
    : undefined

if (!mobileAccessTokenSecret || !mobileRefreshTokenSecret) {
  console.error('\nMissing required mobile auth secrets for production.\n')
  console.error('Set MOBILE_ACCESS_TOKEN_SECRET and MOBILE_REFRESH_TOKEN_SECRET in your .env file.\n')
  process.exit(1)
}

export const env = {
  ...result.data,
  FRONTEND_URL: stripTrailingSlash(result.data.FRONTEND_URL),
  PUBLIC_FRONTEND_URL: stripTrailingSlash(publicFrontendUrl),
  PASSWORD_RESET_URL_BASE: passwordResetUrlBase,
  GOOGLE_CLIENT_IDS: result.data.GOOGLE_CLIENT_IDS
    ? result.data.GOOGLE_CLIENT_IDS.split(',')
        .map((value) => value.trim())
        .filter(Boolean)
    : [],
  MOBILE_ACCESS_TOKEN_SECRET: mobileAccessTokenSecret,
  MOBILE_REFRESH_TOKEN_SECRET: mobileRefreshTokenSecret,
  SUPPORT_INBOX_FORWARD_TO:
    result.data.SUPPORT_INBOX_FORWARD_TO ?? 'chizzy.dev250@gmail.com',
  SUPPORT_INBOX_ALLOWED_TO:
    (result.data.SUPPORT_INBOX_ALLOWED_TO ?? 'support@decide.com.ng').trim().toLowerCase(),
}

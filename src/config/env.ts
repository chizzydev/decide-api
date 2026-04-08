// decide-api/src/config/env.ts

import { z } from 'zod'

const envSchema = z.object({
  // Server
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.string().transform((val) => parseInt(val, 10)).pipe(z.number().min(1)),

  // Database
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),

  // CORS
  FRONTEND_URL: z.string().min(1, 'FRONTEND_URL is required'),
  PASSWORD_RESET_URL_BASE: z.string().min(1).optional(),

  // Email
  RESEND_API_KEY: z.string().min(1, 'RESEND_API_KEY is required'),
  EMAIL_FROM: z.string().min(1, 'EMAIL_FROM is required'),

  // Google auth
  GOOGLE_CLIENT_ID: z.string().min(1).optional(),
  GOOGLE_REAUTH_MAX_AGE_MINUTES: z.coerce.number().int().positive().default(10),

  // Phone data source
  //GSMARENA_API_KEY: z.string().min(1, 'GSMARENA_API_KEY is required'),

  // Mobile auth
  MOBILE_ACCESS_TOKEN_SECRET: z.string().min(32).optional(),
  MOBILE_REFRESH_TOKEN_SECRET: z.string().min(32).optional(),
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

if (!mobileAccessTokenSecret || !mobileRefreshTokenSecret) {
  console.error('\nMissing required mobile auth secrets for production.\n')
  console.error('Set MOBILE_ACCESS_TOKEN_SECRET and MOBILE_REFRESH_TOKEN_SECRET in your .env file.\n')
  process.exit(1)
}

export const env = {
  ...result.data,
  MOBILE_ACCESS_TOKEN_SECRET: mobileAccessTokenSecret,
  MOBILE_REFRESH_TOKEN_SECRET: mobileRefreshTokenSecret,
}

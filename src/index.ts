// decide-api/src/index.ts
// Express app entry point.

import 'dotenv/config'
import { setupSentryExpressErrorHandler } from './config/sentry'
import express, { Express, Request, Response } from 'express'
import cors from 'cors'
import helmet from 'helmet'
import { corsOptions } from './config/cors'
import { env } from './config/env'
import { router } from './routes'
import { errorHandler } from './middleware/errorHandler'
import { databaseErrorContext } from './middleware/databaseErrorContext'
import { notFound } from './middleware/notFound'
import { requestLogger } from './middleware/requestLogger'
import { startJobs } from './jobs'

const app: Express = express()

// Railway terminates requests behind a proxy and forwards the real client IP.
// express-rate-limit needs this before any limiter reads req.ip.
app.set('trust proxy', 1)

const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')

const buildResetHandoffHtml = (token: string | null): string => {
  const deepLink = token
    ? `decide://reset-password?token=${encodeURIComponent(token)}`
    : 'decide://reset-password'
  const safeDeepLink = escapeHtml(deepLink)
  const title = token ? 'Opening Decide...' : 'Reset link missing'
  const body = token
    ? 'If your phone does not switch to Decide automatically, use the button below to open the reset screen in the app.'
    : 'This reset link is missing its token. Request a fresh password reset email and try again.'
  const footer = token
    ? 'If the app still does not open, make sure the Decide dev app is installed on this phone, then try the reset email again.'
    : 'Return to Decide and submit a new forgot-password request for this account.'

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Open Decide reset</title>
  ${token ? `<meta http-equiv="refresh" content="0; url=${safeDeepLink}">` : ''}
</head>
<body style="margin:0;padding:24px 16px;background:#F8FAFC;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#0F172A;">
  <div style="max-width:560px;margin:0 auto;">
    <p style="margin:0 0 16px 0;font-size:28px;font-weight:800;letter-spacing:-0.03em;color:#0F172A;">
      deci<span style="color:#14B8A6;">de</span>
    </p>
    <div style="background:#FFFFFF;border:1px solid #E2E8F0;border-radius:24px;padding:32px;">
      <p style="margin:0 0 10px 0;font-size:12px;font-weight:800;letter-spacing:0.14em;text-transform:uppercase;color:#0D9488;">Password Reset</p>
      <h1 style="margin:0 0 14px 0;font-size:28px;font-weight:800;line-height:1.2;letter-spacing:-0.03em;color:#0F172A;">
        ${escapeHtml(title)}
      </h1>
      <p style="margin:0 0 24px 0;font-size:15px;line-height:1.7;color:#334155;">
        ${escapeHtml(body)}
      </p>
      ${
        token
          ? `<a href="${safeDeepLink}" style="display:block;background:#14B8A6;color:#FFFFFF;text-decoration:none;text-align:center;font-size:16px;font-weight:800;padding:16px 24px;border-radius:14px;margin-bottom:16px;">
        Open in Decide
      </a>`
          : ''
      }
      <p style="margin:0;font-size:13px;line-height:1.6;color:#475569;">
        ${escapeHtml(footer)}
      </p>
    </div>
  </div>
</body>
</html>
  `.trim()
}

app.use(helmet())
app.use(cors(corsOptions))
app.use(express.json({ limit: '12mb' }))

if (env.NODE_ENV === 'development') {
  app.use(requestLogger)
}

app.get('/health', (_req: Request, res: Response) => {
  res.status(200).json({ status: 'ok' })
})

app.get('/reset-password', (req: Request, res: Response) => {
  const token = typeof req.query.token === 'string' && req.query.token.trim()
    ? req.query.token.trim()
    : null

  res.setHeader('Cache-Control', 'no-store')
  res.type('html').status(token ? 200 : 400).send(buildResetHandoffHtml(token))
})

app.use('/api/v1', router)

app.use(databaseErrorContext)
setupSentryExpressErrorHandler(app)
app.use(notFound)
app.use(errorHandler)

app.listen(env.PORT, () => {
  console.log(`Server running on port ${env.PORT} in ${env.NODE_ENV} mode`)
  startJobs()
})

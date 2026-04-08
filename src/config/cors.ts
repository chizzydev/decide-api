// decide-api/src/config/cors.ts
// Configures which origins are allowed to make requests to this API.
// Only the Vercel frontend URL and localhost during development are permitted.

import { CorsOptions } from 'cors'
import { env } from './env'

const allowedOrigins: string[] = [
  env.FRONTEND_URL,

  // Allow localhost during development regardless of NODE_ENV.
  // Useful when testing the frontend locally against a remote Railway API.
  'http://localhost:3000',
  'http://localhost:8081',
  'http://localhost:8082',
  ]

export const corsOptions: CorsOptions = {
  origin: (
    requestOrigin: string | undefined,
    callback: (err: Error | null, allow?: boolean) => void
  ) => {
    // Allow requests with no origin — curl, Postman, server-to-server.
    // These will never come from a browser so they are safe to permit.
    if (!requestOrigin) {
      callback(null, true)
      return
    }

    if (allowedOrigins.includes(requestOrigin)) {
      callback(null, true)
      return
    }

    callback(new Error(`CORS: Origin ${requestOrigin} is not allowed`))
  },

  // Allow the frontend to send cookies and auth headers if needed later.
  credentials: true,

  // Only the methods our API actually uses.
  methods: ['GET', 'POST', 'PATCH', 'DELETE'],
  // Headers the frontend is allowed to send.
  allowedHeaders: ['Content-Type', 'Authorization'],
}

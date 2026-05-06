// decide-api/src/config/cors.ts
import { CorsOptions } from 'cors'
import { env } from './env'

const allowedOrigins: string[] = [
  env.FRONTEND_URL,
  'https://decide-web-iota.vercel.app',
  'https://decide.com.ng',
  'https://www.decide.com.ng',
  'http://localhost:3000',
  'http://localhost:8081',
  'http://localhost:8082',
]

const allowedOriginPatterns: RegExp[] = [
  /^https:\/\/decide-web(?:-[a-z0-9-]+)?\.vercel\.app$/i,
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

    if (
      allowedOrigins.includes(requestOrigin) ||
      allowedOriginPatterns.some((pattern) => pattern.test(requestOrigin))
    ) {
      callback(null, true)
      return
    }

    callback(new Error(`CORS: Origin ${requestOrigin} is not allowed`))
  },
  credentials: true,
  methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}

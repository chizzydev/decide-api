import type { QueryConfig } from 'pg'
import { env } from './env'

// pg supports per-query read deadlines, but @types/pg only declares the client option.
export const publicReadConfig = (
  config: QueryConfig
): QueryConfig & { query_timeout: number } => ({
  ...config,
  query_timeout: env.DATABASE_PUBLIC_READ_TIMEOUT_MS,
})

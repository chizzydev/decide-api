// decide-api/src/config/db.ts
import { Pool } from 'pg'
import { env } from './env'

const pool = new Pool({
  connectionString: env.DATABASE_URL,
  max: env.DATABASE_POOL_MAX,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: env.DATABASE_CONNECT_TIMEOUT_MS,
  keepAlive: true,
  keepAliveInitialDelayMillis: 10000,
})

export const getDatabasePoolSnapshot = () => ({
  max: env.DATABASE_POOL_MAX,
  total: pool.totalCount,
  idle: pool.idleCount,
  waiting: pool.waitingCount,
  connect_timeout_ms: env.DATABASE_CONNECT_TIMEOUT_MS,
  public_read_timeout_ms: env.DATABASE_PUBLIC_READ_TIMEOUT_MS,
})

const sleep = (ms: number) =>
  new Promise((resolve) => {
    setTimeout(resolve, ms)
  })

const verifyDatabaseConnection = async () => {
  for (let attempt = 1; attempt <= env.DATABASE_CONNECT_RETRIES; attempt += 1) {
    try {
      const client = await pool.connect()
      client.release()
      console.log('✅ Database connected successfully')
      return
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unknown database connection error'
      const finalAttempt = attempt === env.DATABASE_CONNECT_RETRIES

      console.error(
        `${finalAttempt ? '❌' : '⚠️'} Failed to connect to the database (attempt ${attempt}/${env.DATABASE_CONNECT_RETRIES}): ${message}`
      )

      if (finalAttempt) {
        process.exit(1)
      }

      await sleep(env.DATABASE_CONNECT_RETRY_DELAY_MS)
    }
  }
}

void verifyDatabaseConnection()

pool.on('error', (err) => {
  console.error('Unexpected database pool error:', err.message)
})

export default pool

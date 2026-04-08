// decide-api/src/config/db.ts
// Creates and exports a single PostgreSQL connection pool.
// Every query in the app goes through this pool — never create
// a separate connection anywhere else.

import { Pool } from 'pg'
import { env } from './env'

const pool = new Pool({
  connectionString: env.DATABASE_URL,

  // Maximum number of connections in the pool.
  // 10 is the right default for a single Railway instance.
  // Increase only when you have evidence of connection bottlenecks.
  max: 10,

  // How long (ms) a client can sit idle before being released.
  idleTimeoutMillis: 30000,

  // How long (ms) to wait for a connection before throwing.
  // Fail fast — better than hanging requests.
  connectionTimeoutMillis: 5000,
})

// Verify the database is reachable on startup.
// Logs clearly if not — common issue when DATABASE_URL is wrong
// or Railway hasn't provisioned the DB yet.
pool.connect((err, client, release) => {
  if (err) {
    console.error('❌ Failed to connect to the database:', err.message)
    process.exit(1)
  }

  release()
  console.log('✅ Database connected successfully')
})

// Handle unexpected pool errors.
// Without this, a surprise postgres error would crash the process.
pool.on('error', (err) => {
  console.error('Unexpected database pool error:', err.message)
  process.exit(1)
})

export default pool
import 'dotenv/config'
import pool from '../config/db'
import { runMarketplaceSync } from '../jobs/marketplaceSync'

runMarketplaceSync()
  .then(async () => {
    await pool.end()
  })
  .catch(async (error) => {
    console.error('[marketplaceSync] Fatal Jiji sync error:', error)
    await pool.end()
    process.exit(1)
  })

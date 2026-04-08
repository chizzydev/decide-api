// decide-api/src/scripts/auditPhoneSlugs.ts

import 'dotenv/config'
import pool from '../config/db'
import {
  printSlugAuditReport,
  runSlugAudit,
} from '../services/phoneSlugAuditService'

async function run() {
  const result = await runSlugAudit()
  printSlugAuditReport(result)
}

run().catch(async (err) => {
  console.error('Script failed:', err)

  try {
    await pool.end()
  } catch {}

  process.exit(1)
})
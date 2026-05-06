import 'dotenv/config'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import pool from '../config/db'

type UniqueRuleRow = {
  rule_type: 'constraint' | 'index'
  rule_name: string
  rule_definition: string
}

const migrationPath = path.resolve(
  __dirname,
  '../db/migrations/013_drop_legacy_price_phone_store_uniqueness.sql'
)

const listUniqueRules = async (): Promise<UniqueRuleRow[]> => {
  const { rows } = await pool.query<UniqueRuleRow>(`
    SELECT
      'constraint'::text AS rule_type,
      c.conname AS rule_name,
      pg_get_constraintdef(c.oid) AS rule_definition
    FROM pg_constraint c
    WHERE c.conrelid = 'prices'::regclass
      AND c.contype = 'u'

    UNION ALL

    SELECT
      'index'::text AS rule_type,
      index_class.relname AS rule_name,
      pg_get_indexdef(index_class.oid) AS rule_definition
    FROM pg_index idx
    JOIN pg_class table_class
      ON table_class.oid = idx.indrelid
    JOIN pg_namespace table_ns
      ON table_ns.oid = table_class.relnamespace
    JOIN pg_class index_class
      ON index_class.oid = idx.indexrelid
    LEFT JOIN pg_constraint c
      ON c.conindid = idx.indexrelid
    WHERE table_ns.nspname = 'public'
      AND table_class.relname = 'prices'
      AND idx.indisunique = true
      AND c.oid IS NULL
    ORDER BY rule_type, rule_name
  `)

  return rows
}

const logUniqueRules = (title: string, rows: UniqueRuleRow[]) => {
  console.log(`\n[repair] ${title}`)

  if (rows.length === 0) {
    console.log('[repair]   (none)')
    return
  }

  for (const row of rows) {
    console.log(
      `[repair]   ${row.rule_type}: ${row.rule_name} -> ${row.rule_definition}`
    )
  }
}

const run = async () => {
  const sql = await readFile(migrationPath, 'utf8')
  const client = await pool.connect()

  try {
    const beforeRules = await listUniqueRules()
    logUniqueRules('unique rules before repair', beforeRules)

    await client.query('BEGIN')
    await client.query(sql)
    await client.query('COMMIT')

    const afterRules = await listUniqueRules()
    logUniqueRules('unique rules after repair', afterRules)

    console.log(
      '\n[repair] Legacy phone/store uniqueness repair completed successfully.'
    )
  } catch (error) {
    await client.query('ROLLBACK')
    console.error(
      '\n[repair] Failed to repair price uniqueness:',
      (error as Error).message
    )
    process.exitCode = 1
  } finally {
    client.release()
    await pool.end()
  }
}

run().catch(async (error) => {
  console.error('[repair] Unexpected failure:', (error as Error).message)
  try {
    await pool.end()
  } catch {}
  process.exit(1)
})

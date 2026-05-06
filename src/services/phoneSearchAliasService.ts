import type { Pool, PoolClient } from 'pg'
import { AppError } from '../utils/AppError'
import { normalizeText } from '../utils/phoneNameMatching'

export type PhoneSearchAliasUsage = 'all' | 'price' | 'image'

export interface PhoneSearchAliasInput {
  alias: string
  usage: PhoneSearchAliasUsage
}

export interface PhoneSearchAliasRow extends PhoneSearchAliasInput {
  id: number
  phone_id: number
}

type QueryExecutor = Pick<Pool | PoolClient, 'query'>

const MAX_PHONE_SEARCH_ALIASES = 12
const MAX_PHONE_SEARCH_ALIAS_LENGTH = 120
const USAGE_ORDER: Record<PhoneSearchAliasUsage, number> = {
  all: 0,
  price: 1,
  image: 2,
}

const normalizeAlias = (value: unknown): string =>
  String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()

const pushDerivedTerm = (
  terms: string[],
  seen: Set<string>,
  rawTerm: string
): void => {
  const term = normalizeAlias(rawTerm)
  if (!term) return

  const dedupeKey = normalizeText(term) || term.toLowerCase()
  if (seen.has(dedupeKey)) return

  terms.push(term)
  seen.add(dedupeKey)
}

const normalizeUsage = (value: unknown): PhoneSearchAliasUsage => {
  const usage = String(value ?? 'all').trim().toLowerCase()

  if (usage === 'price' || usage === 'image') {
    return usage
  }

  return 'all'
}

const buildAliasKey = (alias: string, usage: PhoneSearchAliasUsage): string => {
  const normalized = normalizeText(alias)
  return `${usage}|${normalized || alias.toLowerCase()}`
}

const sortAliases = <T extends PhoneSearchAliasInput>(aliases: T[]): T[] =>
  [...aliases].sort((left, right) => {
    if (USAGE_ORDER[left.usage] !== USAGE_ORDER[right.usage]) {
      return USAGE_ORDER[left.usage] - USAGE_ORDER[right.usage]
    }

    return left.alias.localeCompare(right.alias)
  })

export const derivePhoneSearchTerms = (phoneName: string): string[] => {
  const canonicalName = normalizeAlias(phoneName)
  if (!canonicalName) return []

  const terms: string[] = []
  const seen = new Set<string>()
  const normalizedName = normalizeText(canonicalName)

  if (/^pixel\b/.test(normalizedName)) {
    pushDerivedTerm(terms, seen, `Google ${canonicalName}`)
  }

  if (/^google pixel\b/.test(normalizedName)) {
    pushDerivedTerm(terms, seen, canonicalName.replace(/^google\s+/i, ''))
  }

  return terms
}

export const sanitizePhoneSearchAliases = (value: unknown): PhoneSearchAliasInput[] => {
  if (value == null) return []

  if (!Array.isArray(value)) {
    throw new AppError('search_aliases must be an array.', 400)
  }

  const seen = new Set<string>()
  const aliases: PhoneSearchAliasInput[] = []

  for (const item of value) {
    const alias =
      typeof item === 'string'
        ? normalizeAlias(item)
        : normalizeAlias((item as { alias?: unknown } | null)?.alias)

    if (!alias) continue

    if (alias.length > MAX_PHONE_SEARCH_ALIAS_LENGTH) {
      throw new AppError(
        `Search aliases must stay under ${MAX_PHONE_SEARCH_ALIAS_LENGTH} characters.`,
        400
      )
    }

    const usage =
      typeof item === 'string'
        ? 'all'
        : normalizeUsage((item as { usage?: unknown } | null)?.usage)

    const dedupeKey = buildAliasKey(alias, usage)
    if (seen.has(dedupeKey)) continue

    seen.add(dedupeKey)
    aliases.push({ alias, usage })
  }

  if (aliases.length > MAX_PHONE_SEARCH_ALIASES) {
    throw new AppError(
      `Keep search aliases to ${MAX_PHONE_SEARCH_ALIASES} entries or fewer per phone.`,
      400
    )
  }

  return sortAliases(aliases)
}

export const listPhoneSearchAliases = async (
  executor: QueryExecutor,
  phoneId: number
): Promise<PhoneSearchAliasRow[]> => {
  const result = await executor.query<PhoneSearchAliasRow>(
    `SELECT id, phone_id, alias, usage
     FROM phone_search_aliases
     WHERE phone_id = $1
     ORDER BY
       CASE usage
         WHEN 'all' THEN 0
         WHEN 'price' THEN 1
         ELSE 2
       END,
       alias ASC,
       id ASC`,
    [phoneId]
  )

  return result.rows.map((row) => ({
    ...row,
    id: Number(row.id),
    phone_id: Number(row.phone_id),
    usage: normalizeUsage(row.usage),
    alias: normalizeAlias(row.alias),
  }))
}

export const replacePhoneSearchAliases = async (
  executor: QueryExecutor,
  phoneId: number,
  aliases: PhoneSearchAliasInput[]
): Promise<void> => {
  await executor.query(`DELETE FROM phone_search_aliases WHERE phone_id = $1`, [phoneId])

  for (const alias of sortAliases(aliases)) {
    await executor.query(
      `INSERT INTO phone_search_aliases (phone_id, alias, usage)
       VALUES ($1, $2, $3)`,
      [phoneId, alias.alias, alias.usage]
    )
  }
}

export const getPhoneSearchTerms = async (
  executor: QueryExecutor,
  phoneId: number,
  phoneName: string,
  usage: Exclude<PhoneSearchAliasUsage, 'all'>
): Promise<string[]> => {
  const aliases = await listPhoneSearchAliases(executor, phoneId)
  const terms = [normalizeAlias(phoneName)]
  const seen = new Set<string>()

  for (const term of terms) {
    if (!term) continue
    seen.add(normalizeText(term) || term.toLowerCase())
  }

  for (const derivedTerm of derivePhoneSearchTerms(phoneName)) {
    pushDerivedTerm(terms, seen, derivedTerm)
  }

  for (const alias of aliases) {
    if (alias.usage !== 'all' && alias.usage !== usage) continue

    pushDerivedTerm(terms, seen, alias.alias)
  }

  return terms
}

export const movePhoneSearchAliases = async (
  executor: QueryExecutor,
  sourcePhoneId: number,
  targetPhoneId: number
): Promise<number> => {
  const inserted = await executor.query<{ alias: string }>(
    `INSERT INTO phone_search_aliases (phone_id, alias, usage)
     SELECT $2, source.alias, source.usage
     FROM phone_search_aliases source
     WHERE source.phone_id = $1
       AND NOT EXISTS (
         SELECT 1
         FROM phone_search_aliases target
         WHERE target.phone_id = $2
           AND target.usage = source.usage
           AND LOWER(target.alias) = LOWER(source.alias)
       )
     RETURNING alias`,
    [sourcePhoneId, targetPhoneId]
  )

  await executor.query(`DELETE FROM phone_search_aliases WHERE phone_id = $1`, [sourcePhoneId])

  return inserted.rowCount ?? 0
}

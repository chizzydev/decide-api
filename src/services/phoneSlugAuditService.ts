// decide-api/src/services/phoneSlugAuditService.ts

import pool from '../config/db'
import { PHONES } from '../db/seed'
import {
  buildCatalogSeedLookupKey,
  buildCatalogSeedLookupMap,
} from './catalogSeedIdentity'

type PhoneRow = {
  id: number
  name: string
  slug: string | null
  is_active: boolean
  brand_slug: string
}

type SeedPhoneReference = {
  brand_slug: string
  name: string
  slug: string
}

export type AuditIssue =
  | 'missing_slug'
  | 'duplicate_slug'
  | 'alias_slug'
  | 'slug_used_by_other_expected_name'
  | 'exact_mismatch'

export type AuditRow = {
  id: number
  name: string
  slug: string | null
  canonicalExpectedSlug: string
  acceptableSlugs: string[]
  issue: AuditIssue
}

export type SlugAuditResult = {
  total: number
  issues: AuditRow[]
  summary: Record<AuditIssue, number>
}

export type SlugFixUpdatedRow =
  | {
      type: 'direct_update'
      id: number
      name: string
      from: string | null
      to: string
      issue: Exclude<AuditIssue, 'alias_slug' | 'duplicate_slug'>
    }
  | {
      type: 'swap'
      first: { id: number; name: string; from: string; to: string }
      second: { id: number; name: string; from: string; to: string }
      issue: 'slug_used_by_other_expected_name'
    }

export type SlugFixSkippedRow = {
  id: number
  name: string
  slug: string | null
  canonicalExpectedSlug: string
  issue: AuditIssue
  reason: string
}

export type SlugFixResult = {
  updated: SlugFixUpdatedRow[]
  skipped: SlugFixSkippedRow[]
  summary: {
    updated: number
    skipped: number
  }
  dryRun: boolean
}

const slugify = (value: string): string => {
  return value
    .toLowerCase()
    .replace(/\+/g, ' plus ')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
}

const CANONICAL_SEED_PHONES = buildCatalogSeedLookupMap<SeedPhoneReference>(
  PHONES.map((phone) => ({
    brand_slug: phone.brand_slug,
    name: phone.name,
    slug: phone.slug,
  }))
)

const normalizePhoneRow = (phone: PhoneRow): PhoneRow => ({
  ...phone,
  id: Number(phone.id),
})

const getSeedPhoneReference = (
  phone: Pick<PhoneRow, 'brand_slug' | 'name'>
): SeedPhoneReference | undefined =>
  CANONICAL_SEED_PHONES.get(buildCatalogSeedLookupKey(phone.brand_slug, phone.name))

const getCanonicalExpectedSlug = (
  phone: Pick<PhoneRow, 'brand_slug' | 'name'>
): string => {
  return getSeedPhoneReference(phone)?.slug ?? slugify(phone.name)
}

const getAcceptableSlugs = (
  phone: Pick<PhoneRow, 'brand_slug' | 'name'>
): string[] => {
  const canonical = getCanonicalExpectedSlug(phone)
  const acceptable = new Set<string>([canonical])

  const brandPrefix = `${phone.brand_slug.toLowerCase()}-`
  if (canonical.startsWith(brandPrefix)) {
    acceptable.add(canonical.slice(brandPrefix.length))
  }

  return [...acceptable].filter((value) => value.length > 0)
}

const getAllPhones = async (): Promise<PhoneRow[]> => {
  const result = await pool.query<PhoneRow>(`
    SELECT
      p.id,
      p.name,
      p.slug,
      p.is_active,
      b.slug AS brand_slug
    FROM phones p
    JOIN brands b ON b.id = p.brand_id
    WHERE p.is_active = true
    ORDER BY p.id ASC
  `)

  return result.rows.map(normalizePhoneRow)
}

const buildExpectedSlugMap = (phones: PhoneRow[]): Map<string, PhoneRow[]> => {
  const map = new Map<string, PhoneRow[]>()

  for (const phone of phones) {
    const acceptableSlugs = getAcceptableSlugs(phone)

    for (const slug of acceptableSlugs) {
      const existing = map.get(slug) ?? []
      existing.push(phone)
      map.set(slug, existing)
    }
  }

  return map
}

const buildActualSlugMap = (phones: PhoneRow[]): Map<string, PhoneRow[]> => {
  const map = new Map<string, PhoneRow[]>()

  for (const phone of phones) {
    if (!phone.slug) continue

    const existing = map.get(phone.slug) ?? []
    existing.push(phone)
    map.set(phone.slug, existing)
  }

  return map
}

const buildSummary = (issues: AuditRow[]): Record<AuditIssue, number> => {
  return issues.reduce<Record<AuditIssue, number>>(
    (acc, row) => {
      acc[row.issue] = (acc[row.issue] ?? 0) + 1
      return acc
    },
    {
      missing_slug: 0,
      duplicate_slug: 0,
      alias_slug: 0,
      slug_used_by_other_expected_name: 0,
      exact_mismatch: 0,
    }
  )
}

const auditPhones = (phones: PhoneRow[]): AuditRow[] => {
  const issues: AuditRow[] = []
  const expectedSlugMap = buildExpectedSlugMap(phones)
  const actualSlugMap = buildActualSlugMap(phones)

  for (const phone of phones) {
    const canonicalExpectedSlug = getCanonicalExpectedSlug(phone)
    const acceptableSlugs = getAcceptableSlugs(phone)

    if (!phone.slug) {
      issues.push({
        id: phone.id,
        name: phone.name,
        slug: phone.slug,
        canonicalExpectedSlug,
        acceptableSlugs,
        issue: 'missing_slug',
      })
      continue
    }

    const sameActualSlugRows = actualSlugMap.get(phone.slug) ?? []
    if (sameActualSlugRows.length > 1) {
      issues.push({
        id: phone.id,
        name: phone.name,
        slug: phone.slug,
        canonicalExpectedSlug,
        acceptableSlugs,
        issue: 'duplicate_slug',
      })
      continue
    }

    if (acceptableSlugs.includes(phone.slug)) {
      if (phone.slug !== canonicalExpectedSlug) {
        issues.push({
          id: phone.id,
          name: phone.name,
          slug: phone.slug,
          canonicalExpectedSlug,
          acceptableSlugs,
          issue: 'alias_slug',
        })
      }

      continue
    }

    const rowsWhoseExpectedSlugMatchesCurrentSlug =
      expectedSlugMap.get(phone.slug) ?? []

    if (rowsWhoseExpectedSlugMatchesCurrentSlug.some((row) => row.id !== phone.id)) {
      issues.push({
        id: phone.id,
        name: phone.name,
        slug: phone.slug,
        canonicalExpectedSlug,
        acceptableSlugs,
        issue: 'slug_used_by_other_expected_name',
      })
    } else {
      issues.push({
        id: phone.id,
        name: phone.name,
        slug: phone.slug,
        canonicalExpectedSlug,
        acceptableSlugs,
        issue: 'exact_mismatch',
      })
    }
  }

  return issues
}

export const printSlugAuditReport = (result: SlugAuditResult): void => {
  if (result.issues.length === 0) {
    console.log('No slug issues found.')
    return
  }

  console.log(`Fetched ${result.total} phones\n`)
  console.log(`Found ${result.issues.length} slug issue(s)\n`)

  for (const row of result.issues) {
    console.log(
      `[${row.issue}] id=${row.id} | name="${row.name}" | slug="${row.slug}" | canonical="${row.canonicalExpectedSlug}" | acceptable="${row.acceptableSlugs.join(', ')}"`
    )
  }

  console.log('\nSummary:')
  for (const [issue, count] of Object.entries(result.summary)) {
    if (count > 0) {
      console.log(`- ${issue}: ${count}`)
    }
  }
}

export const runSlugAudit = async (): Promise<SlugAuditResult> => {
  const phones = await getAllPhones()
  const issues = auditPhones(phones)

  return {
    total: phones.length,
    issues,
    summary: buildSummary(issues),
  }
}

export const fixSlugAuditIssues = async (
  options?: { dryRun?: boolean }
): Promise<SlugFixResult> => {
  const dryRun = options?.dryRun === true
  const client = await pool.connect()

  try {
    await client.query('BEGIN')

    const phonesResult = await client.query<PhoneRow>(`
      SELECT
        p.id,
        p.name,
        p.slug,
        p.is_active,
        b.slug AS brand_slug
      FROM phones p
      JOIN brands b ON b.id = p.brand_id
      WHERE p.is_active = true
      ORDER BY p.id ASC
      FOR UPDATE
    `)

    const phones = phonesResult.rows.map(normalizePhoneRow)
    const issues = auditPhones(phones)

    const updated: SlugFixUpdatedRow[] = []
    const skipped: SlugFixSkippedRow[] = []

    const phoneById = new Map<number, PhoneRow>(phones.map((phone) => [phone.id, phone]))
    const slugOwnerMap = new Map<string, PhoneRow>()

    for (const phone of phones) {
      if (phone.slug) {
        slugOwnerMap.set(phone.slug, phone)
      }
    }

    const updatePhoneSlugInMemory = (phoneId: number, newSlug: string | null) => {
      const phone = phoneById.get(phoneId)
      if (!phone) return

      if (phone.slug) {
        slugOwnerMap.delete(phone.slug)
      }

      phone.slug = newSlug

      if (newSlug) {
        slugOwnerMap.set(newSlug, phone)
      }
    }

    for (const issue of issues) {
      if (issue.issue === 'alias_slug') {
        skipped.push({
          id: issue.id,
          name: issue.name,
          slug: issue.slug,
          canonicalExpectedSlug: issue.canonicalExpectedSlug,
          issue: issue.issue,
          reason: 'Alias slug left unchanged by design.',
        })
        continue
      }

      if (issue.issue === 'duplicate_slug') {
        skipped.push({
          id: issue.id,
          name: issue.name,
          slug: issue.slug,
          canonicalExpectedSlug: issue.canonicalExpectedSlug,
          issue: issue.issue,
          reason: 'Duplicate slug requires manual review.',
        })
        continue
      }

      const currentPhone = phoneById.get(issue.id)
      if (!currentPhone) {
        skipped.push({
          id: issue.id,
          name: issue.name,
          slug: issue.slug,
          canonicalExpectedSlug: issue.canonicalExpectedSlug,
          issue: issue.issue,
          reason: 'Phone row not found during fix pass.',
        })
        continue
      }

      const targetSlug = issue.canonicalExpectedSlug
      const currentSlug = currentPhone.slug
      const targetOwner = slugOwnerMap.get(targetSlug)

      if (!targetOwner) {
        if (!dryRun) {
          await client.query(
            `UPDATE phones
             SET slug = $1,
                 updated_at = NOW()
             WHERE id = $2`,
            [targetSlug, currentPhone.id]
          )
        }

        updated.push({
          type: 'direct_update',
          id: currentPhone.id,
          name: currentPhone.name,
          from: currentSlug,
          to: targetSlug,
          issue: issue.issue,
        })

        updatePhoneSlugInMemory(currentPhone.id, targetSlug)
        continue
      }

      if (targetOwner.id === currentPhone.id) {
        continue
      }

      const targetOwnerCanonical = getCanonicalExpectedSlug(targetOwner)

      if (
        issue.issue === 'slug_used_by_other_expected_name' &&
        currentSlug &&
        targetOwnerCanonical === currentSlug
      ) {
        const tempSlug = `__slug_swap_${targetOwner.id}_${Date.now()}`

        if (!dryRun) {
          await client.query(
            `UPDATE phones
             SET slug = $1,
                 updated_at = NOW()
             WHERE id = $2`,
            [tempSlug, targetOwner.id]
          )

          await client.query(
            `UPDATE phones
             SET slug = $1,
                 updated_at = NOW()
             WHERE id = $2`,
            [targetSlug, currentPhone.id]
          )

          await client.query(
            `UPDATE phones
             SET slug = $1,
                 updated_at = NOW()
             WHERE id = $2`,
            [currentSlug, targetOwner.id]
          )
        }

        updated.push({
          type: 'swap',
          first: {
            id: currentPhone.id,
            name: currentPhone.name,
            from: currentSlug,
            to: targetSlug,
          },
          second: {
            id: targetOwner.id,
            name: targetOwner.name,
            from: targetSlug,
            to: currentSlug,
          },
          issue: 'slug_used_by_other_expected_name',
        })

        updatePhoneSlugInMemory(targetOwner.id, currentSlug)
        updatePhoneSlugInMemory(currentPhone.id, targetSlug)
        continue
      }

      skipped.push({
        id: issue.id,
        name: issue.name,
        slug: issue.slug,
        canonicalExpectedSlug: issue.canonicalExpectedSlug,
        issue: issue.issue,
        reason: `Canonical slug "${targetSlug}" is already owned by "${targetOwner.name}" (id ${targetOwner.id}).`,
      })
    }

    if (dryRun) {
      await client.query('ROLLBACK')
    } else {
      await client.query('COMMIT')
    }

    return {
      updated,
      skipped,
      summary: {
        updated: updated.length,
        skipped: skipped.length,
      },
      dryRun,
    }
  } catch (err) {
    await client.query('ROLLBACK')
    throw err
  } finally {
    client.release()
  }
}

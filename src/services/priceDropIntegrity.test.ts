import { readFileSync } from 'fs'
import { join } from 'path'
import { describe, expect, it } from 'vitest'

const readSource = (relativePath: string): string =>
  readFileSync(join(process.cwd(), relativePath), 'utf8')

describe('price drop integrity', () => {
  it('keeps trusted price drop radar separate from marketplace/Jiji data', () => {
    const source = readSource('src/db/queries/priceQueries.ts')
    const radarQuery = source.slice(source.indexOf('findPriceDropRadar'))

    expect(radarQuery).toContain("pr.store IN ('jumia', 'slot')")
    expect(radarQuery).toContain('pr.in_stock = true')
    expect(source).toContain('MAX_PUBLIC_DROP_PERCENT')
    expect(source).toContain('MAX_DEAL_CURRENT_AGE_HOURS')
    expect(source).toContain('MAX_DEAL_BASELINE_AGE_DAYS')
    expect(radarQuery).toContain('ranked.change_percent <=')
    expect(radarQuery).toContain("scraped_at >= NOW() - INTERVAL")
    expect(radarQuery).toContain("previous_scraped_at >= NOW() - INTERVAL")
    expect(radarQuery).not.toContain('marketplace_offers')
    expect(radarQuery).not.toContain('jiji')
  })

  it('compares watchlist recent drops within the same trusted store and variant', () => {
    const source = readSource('src/db/queries/savedPhoneQueries.ts')

    expect(source).toContain("pr.store IN ('jumia', 'slot')")
    expect(source).toContain('pr.in_stock = true')
    expect(source).toContain('LEAD(pr.price_ngn) OVER')
    expect(source).toContain(
      'PARTITION BY pr.phone_id, pr.store, COALESCE(pr.variant_id, -1)'
    )
    expect(source).not.toContain('marketplace_offers')
  })

  it('keeps editorial recent-drop signals variant-safe and trusted-store only', () => {
    const source = readSource('src/services/editorialService.ts')

    expect(source).toContain("const TRACKED_STORES = ['jumia', 'slot'] as const")
    expect(source).toContain("`${row.store}:${row.variant_id ?? 'base'}`")
    expect(source).toContain('.filter((row) => row.in_stock)')
    expect(source).not.toContain('marketplaceOfferQueries')
  })

  it('keeps Jiji movement in the marketplace intelligence lane', () => {
    const source = readSource('src/services/marketplaceIntelligenceService.ts')

    expect(source).toContain('since last Jiji sync')
    expect(source).toContain('previous_price_ngn')
    expect(source).not.toContain("pr.store IN ('jumia', 'slot')")
  })
})

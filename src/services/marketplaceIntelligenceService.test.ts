import { describe, expect, it } from 'vitest'
import type { MarketplaceOfferLeadRow } from '../db/queries/marketplaceOfferQueries'
import { marketplaceIntelligenceService } from './marketplaceIntelligenceService'

const baseLead = (
  overrides: Partial<MarketplaceOfferLeadRow>
): MarketplaceOfferLeadRow => ({
  id: overrides.id ?? 1,
  phone_id: overrides.phone_id ?? 1,
  variant_id: overrides.variant_id ?? null,
  source: 'jiji',
  listing_title: overrides.listing_title ?? 'OnePlus Nord CE 3 Lite 5G',
  price_ngn: overrides.price_ngn ?? 200000,
  url: overrides.url ?? `https://example.com/${overrides.id ?? 1}`,
  location: overrides.location ?? 'Lagos, Ikeja',
  condition_label: overrides.condition_label ?? 'Brand New',
  seller_type: overrides.seller_type ?? null,
  confidence_score: overrides.confidence_score ?? 70,
  trust_label: overrides.trust_label ?? 'marketplace',
  is_active: overrides.is_active ?? true,
  scraped_at: overrides.scraped_at ?? new Date(),
  previous_price_ngn: overrides.previous_price_ngn ?? null,
  previous_scraped_at: overrides.previous_scraped_at ?? null,
  phone_name: overrides.phone_name ?? 'OnePlus Nord CE 3 Lite 5G',
  phone_slug: overrides.phone_slug ?? 'oneplus-nord-ce-3-lite-5g',
  brand_name: overrides.brand_name ?? 'OnePlus',
  os_type: overrides.os_type ?? 'android',
  image_url: overrides.image_url ?? null,
  variant_label: overrides.variant_label ?? '128GB / 8GB RAM',
  variant_ram_gb: overrides.variant_ram_gb ?? 8,
  variant_storage_gb: overrides.variant_storage_gb ?? 128,
  trusted_price_ngn: overrides.trusted_price_ngn ?? null,
})

describe('marketplaceIntelligenceService', () => {
  it('diversifies the Jiji lead feed before repeating the same phone cluster', () => {
    const scrapedAt = new Date('2026-05-10T12:00:00.000Z')
    const enriched = marketplaceIntelligenceService.enrichOffers([
      baseLead({
        id: 1,
        phone_id: 1,
        brand_name: 'OnePlus',
        price_ngn: 170000,
        scraped_at: scrapedAt,
      }),
      baseLead({
        id: 2,
        phone_id: 1,
        brand_name: 'OnePlus',
        price_ngn: 195000,
        scraped_at: scrapedAt,
      }),
      baseLead({
        id: 3,
        phone_id: 2,
        brand_name: 'OnePlus',
        price_ngn: 200000,
        scraped_at: scrapedAt,
      }),
      baseLead({
        id: 4,
        phone_id: 3,
        brand_name: 'Xiaomi',
        phone_name: 'Redmi Note 13 Pro 5G',
        listing_title: 'Redmi Note 13 Pro 5G 256GB',
        phone_slug: 'redmi-note-13-pro-5g',
        price_ngn: 230000,
        scraped_at: scrapedAt,
      }),
      baseLead({
        id: 5,
        phone_id: 4,
        brand_name: 'Tecno',
        phone_name: 'Tecno Pova 7 Pro 5G',
        listing_title: 'Tecno Pova 7 Pro 5G',
        phone_slug: 'tecno-pova-7-pro-5g',
        price_ngn: 260000,
        scraped_at: scrapedAt,
      }),
    ])

    const diversified = marketplaceIntelligenceService.diversifyLeadFeed(
      enriched,
      4
    )

    expect(diversified).toHaveLength(4)
    expect(diversified.slice(0, 3).map((offer) => offer.brand_name)).toEqual([
      'OnePlus',
      'Xiaomi',
      'Tecno',
    ])
    expect(diversified.filter((offer) => offer.phone_id === 1)).toHaveLength(2)
  })
})

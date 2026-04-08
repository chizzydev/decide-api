import { describe, it, expect } from 'vitest'
import { formatAnalyzePresentation } from './formatAnalyzePresentation'
import { AnalyzeResult } from '../analyzeService'

const mockAnalyzeResult: AnalyzeResult = {
  verdict: {
    phone: {
      phone_id: 1,
      name: 'Redmi Note 13',
      slug: 'redmi-note-13',
      brand_name: 'Xiaomi',
      image_url: '/images/phones/redmi-note-13.jpg',
      os_type: 'android',
      lowest_price_ngn: 285000,
      prices: [
        {
          store: 'jumia',
          price_ngn: 285000,
          url: 'https://example.com/redmi-note-13',
          in_stock: true,
          scraped_at: new Date(),
        },
      ],
      tags: ['Value Pick'],
      gray_market_risk: 'low',
      gray_market_note: null,
      local_support_note: 'Repairs are generally available',
      score_battery: 8,
      score_camera: 8,
      score_performance: 7,
      score_build: 6,
      score_value: 8,
      final_score: 82,
      match_percentage: 84,
      reasons: [
        'Strong battery life for everyday use',
        'Good camera quality for the price',
      ],
      tradeoffs: [
        'Performance is solid but not top-tier for heavy gaming',
      ],
    },
    verdict: {
      label: 'excellent_choice',
      headline: 'Excellent choice',
      subheadline: 'This phone is a strong fit for your budget and needs.',
      colour: 'green',
      emoji: '✅',
    },
    budget_status: 'within_budget',
    price_gap_ngn: 15000,
  },
  alternatives: [
    {
      phone_id: 2,
      name: 'Samsung Galaxy A25',
      slug: 'samsung-galaxy-a25',
      brand_name: 'Samsung',
      image_url: '/images/phones/samsung-galaxy-a25.jpg',
      os_type: 'android',
      lowest_price_ngn: 295000,
      prices: [
        {
          store: 'slot',
          price_ngn: 295000,
          url: 'https://example.com/samsung-galaxy-a25',
          in_stock: true,
          scraped_at: new Date(),
        },
      ],
      tags: ['Alternative'],
      gray_market_risk: 'low',
      gray_market_note: null,
      local_support_note: 'Widely supported locally',
      score_battery: 8,
      score_camera: 7,
      score_performance: 7,
      score_build: 7,
      score_value: 7,
      final_score: 78,
      match_percentage: 79,
      reasons: ['Balanced overall option'],
      tradeoffs: ['Camera is not as strong as the Redmi Note 13'],
    },
  ],
}

describe('formatAnalyzePresentation', () => {
  it('returns a valid fit-analysis presentation', () => {
    const result = formatAnalyzePresentation(mockAnalyzeResult)

    expect(result.mode).toBe('analyze')
    expect(result.title).toContain('excellent choice')
    expect(result.summary).toBeTruthy()
    expect(result.verdict).toBeDefined()
    expect(result.budget).toBeDefined()
    expect(result.primary_phone?.slug).toBe('redmi-note-13')
    expect(result.reasons.length).toBeGreaterThan(0)
    expect(result.tradeoffs.length).toBeGreaterThan(0)
    expect(result.alternatives.length).toBeGreaterThan(0)
    expect(result.actions.length).toBeGreaterThan(0)
  })
})
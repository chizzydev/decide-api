import { describe, it, expect } from 'vitest'
import { formatComparePresentation } from './formatComparePresentation'
import type { CompareResult } from '../compareService'

const mockResult = {
  phone_a: {
    name: 'Samsung Galaxy A34',
    slug: 'samsung-galaxy-a34',
    image_url: null,
    prices: [
      {
        id: 1,
        phone_id: 1,
        store: 'jumia',
        price_ngn: 300000,
        url: 'https://example.com/a34',
        in_stock: true,
        scraped_at: new Date(),
      },
    ],
  },
  phone_b: {
    name: 'Redmi Note 13',
    slug: 'redmi-note-13',
    image_url: null,
    prices: [
      {
        id: 2,
        phone_id: 2,
        store: 'slot',
        price_ngn: 280000,
        url: 'https://example.com/redmi-note-13',
        in_stock: true,
        scraped_at: new Date(),
      },
    ],
  },
  rows: [
    {
      label: 'Camera',
      phone_a_value: 'Good',
      phone_b_value: 'Very Good',
      winner: 'redmi-note-13',
      is_priority_row: true,
    },
  ],
  overall_winner: 'redmi-note-13',
  decision_context: {
    mode: 'clear',
    is_cross_os: false,
    overall_winner: 'redmi-note-13',
    score_a: 10,
    score_b: 15,
    row_score_a: 0,
    row_score_b: 5,
    category_wins_a: [],
    category_wins_b: ['camera and video trust'],
    note: null,
  },
  summary: {
    headline: 'Redmi Note 13 comes out ahead overall',
    subheadline: 'Redmi Note 13 has the cleaner overall case.',
    strengths_a: [],
    strengths_b: ['Camera: Very Good'],
  },
  ownership: {
    phone_a: {} as CompareResult['ownership']['phone_a'],
    phone_b: {} as CompareResult['ownership']['phone_b'],
  },
  focused_variants: {
    phone_a: {
      id: null,
      label: null,
      ram_gb: null,
      storage_gb: null,
      is_default: true,
      prices: [],
    },
    phone_b: {
      id: null,
      label: null,
      ram_gb: null,
      storage_gb: null,
      is_default: true,
      prices: [],
    },
  },
} as unknown as CompareResult

describe('formatComparePresentation', () => {
  it('returns a valid comparison presentation', () => {
    const result = formatComparePresentation(mockResult)

    expect(result.mode).toBe('compare')
    expect(result.title).toContain('comes out on top')
    expect(result.comparison_rows?.length).toBeGreaterThan(0)
    expect(result.actions.length).toBeGreaterThan(0)
  })
})

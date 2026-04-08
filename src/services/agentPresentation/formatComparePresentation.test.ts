import { describe, it, expect } from 'vitest'
import { formatComparePresentation } from './formatComparePresentation'
import { CompareResult } from '../compareService'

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
} as CompareResult

describe('formatComparePresentation', () => {
  it('returns a valid comparison presentation', () => {
    const result = formatComparePresentation(mockResult)

    expect(result.mode).toBe('compare')
    expect(result.title).toContain('comes out on top')
    expect(result.comparison_rows?.length).toBeGreaterThan(0)
    expect(result.actions.length).toBeGreaterThan(0)
  })
})
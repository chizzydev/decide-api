import { describe, expect, it } from 'vitest'
import { recommendSchema } from './recommendValidator'

const validBody = {
  os_type: 'any',
  brand_preference: 'any',
  budget_max: 500000,
  usage_type: 'general',
  priorities: {
    battery: 5,
    camera: 5,
    performance: 5,
    build: 5,
  },
}

describe('recommendSchema', () => {
  it('accepts the full 12-point priority scale used by the scorer', () => {
    const parsed = recommendSchema.parse({
      ...validBody,
      priorities: {
        battery: 12,
        camera: 1,
        performance: 10,
        build: 7,
      },
    })

    expect(parsed.priorities.battery).toBe(12)
  })

  it('keeps richer recommendation context instead of stripping it before scoring', () => {
    const parsed = recommendSchema.parse({
      ...validBody,
      ranking_mode: 'premium',
      target_budget: 450000,
      is_approximate: true,
      requested_brand_name: 'Samsung',
    })

    expect(parsed.ranking_mode).toBe('premium')
    expect(parsed.target_budget).toBe(450000)
    expect(parsed.is_approximate).toBe(true)
    expect(parsed.requested_brand_name).toBe('Samsung')
  })

  it('rejects inverted budget ranges', () => {
    const result = recommendSchema.safeParse({
      ...validBody,
      budget_min: 700000,
      budget_max: 500000,
    })

    expect(result.success).toBe(false)
  })
})

import { describe, expect, it } from 'vitest'
import { mapToRecommendInput } from './agentMapper'
import { AgentIntent } from './agentIntentService'

const recommendIntent = (
  overrides: Partial<Extract<AgentIntent, { mode: 'recommend' }>> = {}
): Extract<AgentIntent, { mode: 'recommend' }> => ({
  mode: 'recommend',
  ranking_mode: 'balanced',
  is_generic: true,
  ...overrides,
})

describe('mapToRecommendInput', () => {
  it('treats no-budget recommendations as open-ended instead of silently forcing 300k', () => {
    const input = mapToRecommendInput(
      recommendIntent({
        brand_preference: 'apple',
        requested_brand_name: 'Apple',
      })
    )

    expect(input.budget_max).toBe(10_000_000)
    expect(input.target_budget).toBeUndefined()
    expect(input.brand_preference).toBe('apple')
  })

  it('keeps explicit ceilings when the user gives a budget', () => {
    const input = mapToRecommendInput(
      recommendIntent({
        brand_preference: 'samsung',
        budget_max: 500000,
      })
    )

    expect(input.budget_max).toBe(500000)
    expect(input.target_budget).toBe(500000)
  })

  it('allows intent keywords to raise scorer priorities to the full 12-point scale', () => {
    const input = mapToRecommendInput(
      recommendIntent({
        usage_type: 'photo',
        priorities: ['camera'],
      })
    )

    expect(input.priorities.camera).toBe(12)
  })
})

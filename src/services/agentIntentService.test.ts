import { describe, it, expect } from 'vitest'
import { extractAgentIntent } from './agentIntentService'

describe('extractAgentIntent', () => {
  it('detects lookup for bare phone names', async () => {
    const result = await extractAgentIntent('iphone 13 pro')

    expect(result.mode).toBe('lookup')

    if (result.mode === 'lookup') {
      expect(result.phone_name).toBe('iphone 13 pro')
    }
  })

  it('detects lookup for typo phone names', async () => {
    const result = await extractAgentIntent('iphne 13 pro')

    expect(result.mode).toBe('lookup')

    if (result.mode === 'lookup') {
      expect(result.phone_name).toBe('iphne 13 pro')
    }
  })

  it('detects analyze intent without context', async () => {
    const result = await extractAgentIntent('analyze redmi note 13')

    expect(result.mode).toBe('analyze')

    if (result.mode === 'analyze') {
      expect(result.phone_name).toBe('redmi note 13')
      expect(result.budget).toBeUndefined()
    }
  })

  it('detects analyze intent with context', async () => {
    const result = await extractAgentIntent(
      'analyze redmi note 13 for gaming under 300k'
    )

    expect(result.mode).toBe('analyze')

    if (result.mode === 'analyze') {
      expect(result.phone_name).toBe('redmi note 13')
      expect(result.usage_type).toBe('gaming')
      expect(result.budget).toBe(300000)
    }
  })

  it('detects compare intent', async () => {
    const result = await extractAgentIntent(
      'compare samsung a34 vs redmi note 13'
    )

    expect(result.mode).toBe('compare')

    if (result.mode === 'compare') {
      expect(result.phone_a).toBe('samsung a34')
      expect(result.phone_b).toBe('redmi note 13')
    }
  })

  it('detects compare intent with priorities', async () => {
    const result = await extractAgentIntent(
      'compare samsung a34 vs redmi note 13 for camera and performance'
    )

    expect(result.mode).toBe('compare')

    if (result.mode === 'compare') {
      expect(result.phone_a).toBe('samsung a34')
      expect(result.phone_b).toBe('redmi note 13')
      expect(result.priorities).toEqual(
        expect.arrayContaining(['camera', 'performance'])
      )
    }
  })

  it('detects price intent', async () => {
    const result = await extractAgentIntent(
      'what is the price of redmi 15c'
    )

    expect(result.mode).toBe('price')

    if (result.mode === 'price') {
      expect(result.phone_name).toBe('redmi 15c')
    }
  })

  it('falls back to recommend intent', async () => {
    const result = await extractAgentIntent(
      'best samsung phone under 500k with strong battery'
    )

    expect(result.mode).toBe('recommend')

    if (result.mode === 'recommend') {
      expect(result.brand_preference).toBe('samsung')
      expect(result.budget_max).toBe(500000)
      expect(result.priorities).toContain('battery')
    }
  })
})
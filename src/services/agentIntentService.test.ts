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

  it('detects natural compare phrasing beyond vs', async () => {
    const withAnd = await extractAgentIntent('compare Redmi 13C and Redmi 15C')
    const withOr = await extractAgentIntent('which is better Redmi 13C or Redmi 15C')
    const comparedTo = await extractAgentIntent('Redmi 13C compared to Redmi 15C')

    expect(withAnd.mode).toBe('compare')
    expect(withOr.mode).toBe('compare')
    expect(comparedTo.mode).toBe('compare')

    if (withAnd.mode === 'compare') {
      expect(withAnd.phone_a).toBe('Redmi 13C')
      expect(withAnd.phone_b).toBe('Redmi 15C')
    }

    if (withOr.mode === 'compare') {
      expect(withOr.phone_a).toBe('Redmi 13C')
      expect(withOr.phone_b).toBe('Redmi 15C')
    }

    if (comparedTo.mode === 'compare') {
      expect(comparedTo.phone_a).toBe('Redmi 13C')
      expect(comparedTo.phone_b).toBe('Redmi 15C')
    }
  })

  it('recognizes current catalog brands through aliases and casing', async () => {
    const oppo = await extractAgentIntent('best Oppo under 350k')
    const vivo = await extractAgentIntent('best VIVO phone around 400k')
    const redmi = await extractAgentIntent('best Redmi under 300k')
    const iphone = await extractAgentIntent('best iPhone under 800k')

    expect(oppo.mode).toBe('recommend')
    expect(vivo.mode).toBe('recommend')
    expect(redmi.mode).toBe('recommend')
    expect(iphone.mode).toBe('recommend')

    if (oppo.mode === 'recommend') expect(oppo.brand_preference).toBe('oppo')
    if (vivo.mode === 'recommend') expect(vivo.brand_preference).toBe('vivo')
    if (redmi.mode === 'recommend') expect(redmi.brand_preference).toBe('xiaomi')
    if (iphone.mode === 'recommend') expect(iphone.brand_preference).toBe('apple')
  })

  it('normalizes Nigerian price language', async () => {
    const comma = await extractAgentIntent('best vivo under 350,000')
    const spacedK = await extractAgentIntent('Oppo phones close to 350 K')
    const range = await extractAgentIntent('phones between 300k and 400k')

    if (comma.mode === 'recommend') {
      expect(comma.budget_max).toBe(350000)
    }

    if (spacedK.mode === 'recommend') {
      expect(spacedK.target_budget).toBe(350000)
      expect(spacedK.is_approximate).toBe(true)
    }

    if (range.mode === 'recommend') {
      expect(range.budget_min).toBe(300000)
      expect(range.budget_max).toBe(400000)
    }
  })

  it('detects intent-led recommendation prompts', async () => {
    const gaming = await extractAgentIntent('phones for gaming under 500k')
    const camera = await extractAgentIntent('best camera phone under 400k')
    const student = await extractAgentIntent('best student phone under 200k')

    if (gaming.mode === 'recommend') {
      expect(gaming.usage_type).toBe('gaming')
      expect(gaming.priorities).toEqual(expect.arrayContaining(['performance', 'battery']))
    }

    if (camera.mode === 'recommend') {
      expect(camera.usage_type).toBe('photo')
      expect(camera.priorities).toContain('camera')
    }

    if (student.mode === 'recommend') {
      expect(student.usage_type).toBe('student')
      expect(student.priorities).toContain('battery')
    }
  })
})

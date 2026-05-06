import { describe, expect, it } from 'vitest'
import { derivePhoneSearchTerms } from './phoneSearchAliasService'

describe('derivePhoneSearchTerms', () => {
  it('adds a Google-prefixed search alias for Pixel phones', () => {
    expect(derivePhoneSearchTerms('Pixel 9 Pro')).toEqual([
      'Google Pixel 9 Pro',
    ])
  })

  it('can also derive the shorter alias from Google Pixel canonical names', () => {
    expect(derivePhoneSearchTerms('Google Pixel 9 Pro')).toEqual([
      'Pixel 9 Pro',
    ])
  })
})

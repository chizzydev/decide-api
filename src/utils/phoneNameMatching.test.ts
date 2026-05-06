import { describe, expect, it } from 'vitest'
import { isNameMatch, scoreNameMatch, tokenize } from './phoneNameMatching'

describe('phoneNameMatching', () => {
  it('collapses duplicated adjacent identity tokens from noisy listings', () => {
    expect(tokenize('Google Pixel Pixel 10 Pro XL 5G')).toEqual([
      'google',
      'pixel',
      '10',
      'pro',
      'xl',
      '5g',
    ])
  })

  it('still matches Google Pixel listings against Pixel seed names', () => {
    const searchName = 'Pixel 10 Pro XL'
    const resultName = 'Google Pixel Pixel 10 Pro XL 5G - 16GB RAM + 1TB ROM'

    expect(isNameMatch(searchName, resultName)).toBe(true)
    expect(scoreNameMatch(searchName, resultName)).toBeGreaterThan(0)
  })

  it('does not let higher iPhone variants match the base model', () => {
    expect(isNameMatch('iPhone 12', 'Apple iPhone 12 Pro 128 GB')).toBe(false)
    expect(isNameMatch('iPhone 12 Pro', 'New Apple iPhone 12 Pro 128 GB Gold')).toBe(true)
    expect(scoreNameMatch('iPhone 12', 'Apple iPhone 12 Pro 128 GB')).toBeLessThan(0)
  })

  it('keeps Android variant families separate too', () => {
    expect(isNameMatch('Samsung Galaxy S24', 'Samsung Galaxy S24 Ultra 256GB')).toBe(false)
    expect(isNameMatch('Redmi Note 13', 'Xiaomi Redmi Note 13 Pro Plus')).toBe(false)
    expect(isNameMatch('Samsung Galaxy S24 Ultra', 'Samsung Galaxy S24 Ultra 256GB')).toBe(true)
  })
})

import { beforeAll, describe, expect, it, vi } from 'vitest'

vi.mock('../config/db', () => ({
  default: {
    query: vi.fn(),
  },
}))

let isHighConfidenceImageCandidate: typeof import('./phoneImageScrapingService').isHighConfidenceImageCandidate
let resolveTrustedImageDetailName: typeof import('./phoneImageScrapingService').resolveTrustedImageDetailName

beforeAll(async () => {
  const service = await import('./phoneImageScrapingService')
  isHighConfidenceImageCandidate = service.isHighConfidenceImageCandidate
  resolveTrustedImageDetailName = service.resolveTrustedImageDetailName
})

describe('phoneImageScrapingService image trust helpers', () => {
  it('accepts strong spec-heavy phone titles that still clearly match the model', () => {
    expect(
      isHighConfidenceImageCandidate(
        'vivo Y04',
        'Vivo Y04-6.56",4/64GB,13MP/5MP,Android 14,5000mAh-Green'
      )
    ).toBe(true)
  })

  it('rejects accessory listings even when they repeat the exact model name', () => {
    expect(
      isHighConfidenceImageCandidate(
        'itel S26 Ultra',
        'itel S26 Ultra High Quality 9D Anti Drop Privacy Screen Protector'
      )
    ).toBe(false)
  })

  it('uses the trusted listing fallback when a detail page title is generic', () => {
    expect(
      resolveTrustedImageDetailName('Itel S26 Ultra', 'Slot Best Online Shop', {
        pageLooksGeneric: true,
        productUrl: 'https://slot.ng/itel-s26-ultra-8gb-128gb',
        trustedListingName: 'Itel S26 Ultra 8GB+128GB',
      })
    ).toBe('Itel S26 Ultra 8GB+128GB')
  })

  it('uses the URL slug fallback for current-price detail pages with noisy titles', () => {
    expect(
      resolveTrustedImageDetailName('vivo Y31d', 'Buy Phones Online', {
        productUrl:
          'https://www.jumia.com.ng/vivo-y31d-6.75-6-128gb-50mp-8mp-4g-lte-android-16-7200mah-gold/',
      })
    ).toBe('vivo y31d 6.75 6 128gb 50mp 8mp 4g lte android 16 7200mah gold')
  })
})

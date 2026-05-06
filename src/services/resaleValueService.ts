import type { PhoneDetail, ResaleOutlook, ResaleValueSignal } from '../types'

const STRONG_RESALE_BRANDS = new Set(['apple', 'samsung', 'google'])
const FAIR_RESALE_BRANDS = new Set(['xiaomi', 'oneplus'])

const toBrandKey = (brandName: string): string => brandName.toLowerCase().trim()

const getResaleOutlook = (phone: PhoneDetail): ResaleOutlook => {
  const brandKey = toBrandKey(phone.brand_name)
  const age =
    phone.released_year != null ? new Date().getFullYear() - phone.released_year : null

  if (
    STRONG_RESALE_BRANDS.has(brandKey) &&
    (age == null || age <= 3) &&
    phone.score_build >= 7
  ) {
    return 'strong'
  }

  if (
    FAIR_RESALE_BRANDS.has(brandKey) ||
    (phone.score_value >= 7 && age != null && age <= 4)
  ) {
    return 'fair'
  }

  if (age != null && age >= 5) {
    return 'weak'
  }

  return 'weak'
}

const buildSummary = (phone: PhoneDetail, outlook: ResaleOutlook): string => {
  switch (outlook) {
    case 'strong':
      return `The ${phone.name} should hold resale value better than the average phone in its category.`
    case 'fair':
      return `The ${phone.name} should still have some resale life, but it is not a standout flip later on.`
    case 'weak':
    default:
      return `The ${phone.name} is not the kind of phone buyers usually chase for strong resale later, so long-term value relies more on what you pay now.`
  }
}

export const resaleValueService = {
  getSignal(phone: PhoneDetail): ResaleValueSignal {
    const outlook = getResaleOutlook(phone)

    return {
      outlook,
      summary: buildSummary(phone, outlook),
    }
  },
}

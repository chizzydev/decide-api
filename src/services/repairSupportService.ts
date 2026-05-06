import type {
  PhoneDetail,
  RepairSupportOutlook,
  RepairSupportSignal,
} from '../types'

const STRONG_SUPPORT_BRANDS = new Set(['apple', 'samsung'])
const FAIR_SUPPORT_BRANDS = new Set([
  'xiaomi',
  'google',
  'oneplus',
  'tecno',
  'infinix',
  'itel',
  'realme',
])

const toBrandKey = (brandName: string): string => brandName.toLowerCase().trim()

const getRepairSupportOutlook = (phone: PhoneDetail): RepairSupportOutlook => {
  const brandKey = toBrandKey(phone.brand_name)

  if (brandKey === 'apple') {
    return phone.gray_market_risk === 'high' ? 'fair' : 'strong'
  }

  if (phone.local_support_quality === 'poor') {
    return 'weak'
  }

  if (phone.local_support_quality === 'good') {
    return 'strong'
  }

  if (STRONG_SUPPORT_BRANDS.has(brandKey)) {
    return phone.gray_market_risk === 'high' ? 'fair' : 'strong'
  }

  if (phone.local_support_quality === 'fair' || FAIR_SUPPORT_BRANDS.has(brandKey)) {
    return phone.gray_market_risk === 'high' ? 'weak' : 'fair'
  }

  return 'unknown'
}

const buildSummary = (
  phone: PhoneDetail,
  outlook: RepairSupportOutlook
): string => {
  switch (outlook) {
    case 'strong':
      return `Local repair and support coverage for the ${phone.name} looks relatively strong by Decide standards.`
    case 'fair':
      return `The ${phone.name} should still be serviceable locally, but support quality is not a standout advantage.`
    case 'weak':
      return `Repair and support risk is a real tradeoff here, especially if you end up with a grey-market unit.`
    case 'unknown':
    default:
      return `Decide does not have a strong repair-support signal for the ${phone.name} yet, so buy more carefully.`
  }
}

export const repairSupportService = {
  getSignal(phone: PhoneDetail): RepairSupportSignal {
    const outlook = getRepairSupportOutlook(phone)

    return {
      outlook,
      summary: buildSummary(phone, outlook),
    }
  },
}

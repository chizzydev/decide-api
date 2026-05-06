import type { LongevitySignal, PhoneDetail, SupportOutlook } from '../types'

const CURRENT_YEAR = new Date().getFullYear()
const ESTIMATED_IOS_SUPPORT_YEARS = 7

const isIphone = (phone: PhoneDetail): boolean =>
  phone.os_type === 'ios' ||
  phone.brand_name.toLowerCase() === 'apple' ||
  phone.name.toLowerCase().includes('iphone')

const getEstimatedSupportYearsLeft = (phone: PhoneDetail): number | null => {
  if (phone.released_year == null) {
    return null
  }

  const yearsSinceRelease = CURRENT_YEAR - phone.released_year

  if (phone.security_updates_years != null) {
    return Math.max(0, phone.security_updates_years - yearsSinceRelease)
  }

  if (isIphone(phone)) {
    return Math.max(0, ESTIMATED_IOS_SUPPORT_YEARS - yearsSinceRelease)
  }

  if (phone.android_updates_years != null) {
    return Math.max(0, phone.android_updates_years - yearsSinceRelease)
  }

  return null
}

const getSupportOutlook = (
  yearsSinceRelease: number | null,
  yearsLeft: number | null
): SupportOutlook => {
  if (yearsLeft != null) {
    if (yearsLeft >= 3) return 'strong'
    if (yearsLeft >= 2) return 'good'
    if (yearsLeft >= 1) return 'limited'
    return 'expired'
  }

  if (yearsSinceRelease == null) return 'unknown'
  if (yearsSinceRelease <= 1) return 'good'
  if (yearsSinceRelease <= 3) return 'limited'
  return 'unknown'
}

const buildSummary = (
  phone: PhoneDetail,
  yearsSinceRelease: number | null,
  yearsLeft: number | null,
  outlook: SupportOutlook
): string => {
  if (yearsSinceRelease == null) {
    return `Decide cannot estimate a clean support runway for the ${phone.name} yet.`
  }

  switch (outlook) {
    case 'strong':
      return `The ${phone.name} still has roughly ${yearsLeft} years of software runway left, which is strong for a Nigerian buyer planning to keep a phone.`
    case 'good':
      return `The ${phone.name} still has useful support headroom left, so it should age more safely than older alternatives.`
    case 'limited':
      return isIphone(phone)
        ? `The ${phone.name} can still serve well today, but it is now in the stage where condition and price matter more than the model name.`
        : `The ${phone.name} can still work well today, but its remaining support runway is getting tighter.`
    case 'expired':
      return isIphone(phone)
        ? `The ${phone.name} is late in its support life, so buy it for clean daily use at the right price, not as a long-term hold.`
        : `The ${phone.name} is already at or near the end of its expected support runway, which hurts long-term value.`
    case 'unknown':
    default:
      return `The ${phone.name} is about ${yearsSinceRelease} year${yearsSinceRelease === 1 ? '' : 's'} old, but Decide does not have a clean official support runway signal for it yet.`
  }
}

export const phoneLongevityService = {
  getSignal(phone: PhoneDetail): LongevitySignal {
    const yearsSinceRelease =
      phone.released_year != null ? CURRENT_YEAR - phone.released_year : null
    const yearsLeft = getEstimatedSupportYearsLeft(phone)
    const supportOutlook = getSupportOutlook(yearsSinceRelease, yearsLeft)

    return {
      years_since_release: yearsSinceRelease,
      estimated_years_of_support_left: yearsLeft,
      support_outlook: supportOutlook,
      summary: buildSummary(phone, yearsSinceRelease, yearsLeft, supportOutlook),
    }
  },
}

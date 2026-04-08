// decide-api/src/services/realityGuardService.ts
// Shared pre-scoring sanity layer for recommendation candidates.
// This runs before scoring so obviously implausible phones never enter ranking.

import type { PhoneWithBrand } from '../types'

type RecommendationCandidate = PhoneWithBrand

const ABSOLUTE_MIN_PRICE_NGN = 30_000
const ABSOLUTE_MAX_PRICE_NGN = 5_000_000

const FOLDABLE_MIN_PRICE_NGN = 300_000
const ULTRA_PREMIUM_MIN_PRICE_NGN = 180_000
const PRO_MAX_MIN_PRICE_NGN = 180_000
const IPHONE_PRO_MIN_PRICE_NGN = 150_000

const normalize = (value: string): string => value.toLowerCase().trim()

const getNameSignals = (phone: RecommendationCandidate) => {
  const name = normalize(phone.name)

  return {
    isFoldable:
      /\bfold\b/.test(name) ||
      /\bflip\b/.test(name) ||
      /\bfoldable\b/.test(name),

    isUltra:
      /\bultra\b/.test(name),

    isProMax:
      /\bpro\s*max\b/.test(name) || /\bpromax\b/.test(name),

    isIphonePro:
      /\biphone\b/.test(name) && /\bpro\b/.test(name),

    isFlagshipLikeSeries:
      /\bphantom\b/.test(name) ||
      /\bgalaxy s\d{1,2}\b/.test(name) ||
      /\bpixel \d\b/.test(name) ||
      /\boneplus \d\b/.test(name),
  }
}

const hasPlausibleAbsolutePrice = (price: number | null): boolean => {
  if (price == null) return false
  if (price < ABSOLUTE_MIN_PRICE_NGN) return false
  if (price > ABSOLUTE_MAX_PRICE_NGN) return false
  return true
}

const violatesSegmentFloor = (
  phone: RecommendationCandidate,
  price: number | null
): boolean => {
  if (price == null) return true

  const signals = getNameSignals(phone)

  if (signals.isFoldable && price < FOLDABLE_MIN_PRICE_NGN) {
    return true
  }

  if (signals.isUltra && price < ULTRA_PREMIUM_MIN_PRICE_NGN) {
    return true
  }

  if (signals.isProMax && price < PRO_MAX_MIN_PRICE_NGN) {
    return true
  }

  if (signals.isIphonePro && price < IPHONE_PRO_MIN_PRICE_NGN) {
    return true
  }

  if (signals.isFlagshipLikeSeries && price < 100_000) {
    return true
  }

  return false
}

const isRealityValid = (
  phone: RecommendationCandidate,
  lowestPrice: number | null
): boolean => {
  if (!hasPlausibleAbsolutePrice(lowestPrice)) return false
  if (violatesSegmentFloor(phone, lowestPrice)) return false
  return true
}

export const applyRealityGuard = async (
  phones: RecommendationCandidate[],
  getLowestValidPrice: (phoneId: number) => Promise<number | null>
): Promise<RecommendationCandidate[]> => {
  const checks = await Promise.all(
    phones.map(async (phone) => {
      const lowestPrice = await getLowestValidPrice(phone.id)

      return {
        phone,
        isValid: isRealityValid(phone, lowestPrice),
      }
    })
  )

  return checks
    .filter((item) => item.isValid)
    .map((item) => item.phone)
}
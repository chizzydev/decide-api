import type { CurrentPrice, PhoneDetail } from '../types'

export interface FocusedVariantSelection {
  id: number | null
  label: string | null
  ram_gb: number | null
  storage_gb: number | null
  is_default: boolean
  prices: CurrentPrice[]
}

const getLowestPrice = (prices: CurrentPrice[]): number | null => {
  if (prices.length === 0) return null
  return Math.min(...prices.map((price) => price.price_ngn))
}

const hasTrackedPrices = (prices: CurrentPrice[]): boolean =>
  prices.some((price) => price.price_ngn > 0)

const buildConfigLabel = (
  label: string | null | undefined,
  storageGb: number | null | undefined,
  ramGb: number | null | undefined
): string | null => {
  if (label && label.trim()) return label

  if (storageGb && ramGb) {
    return `${storageGb}GB / ${ramGb}GB RAM`
  }

  if (storageGb) return `${storageGb}GB`
  if (ramGb) return `${ramGb}GB RAM`

  return null
}

export const focusedVariantService = {
  select(
    phone: PhoneDetail,
    requestedVariantId?: number | null
  ): FocusedVariantSelection {
    const variants = (phone.variants ?? []).filter((variant) => variant.is_active)

    if (variants.length > 0) {
      if (requestedVariantId) {
        const requestedVariant = variants.find(
          (variant) => variant.id === requestedVariantId
        )

        if (requestedVariant) {
          return {
            id: requestedVariant.id,
            label: buildConfigLabel(
              requestedVariant.label,
              requestedVariant.storage_gb,
              requestedVariant.ram_gb
            ),
            ram_gb: requestedVariant.ram_gb,
            storage_gb: requestedVariant.storage_gb,
            is_default: requestedVariant.is_default,
            prices: requestedVariant.prices,
          }
        }
      }

      const variant = [...variants].sort((left, right) => {
        const leftHasPrices = hasTrackedPrices(left.prices)
        const rightHasPrices = hasTrackedPrices(right.prices)

        if (leftHasPrices !== rightHasPrices) {
          return leftHasPrices ? -1 : 1
        }

        if (left.is_default !== right.is_default) {
          return left.is_default ? -1 : 1
        }

        const leftPrice = getLowestPrice(left.prices)
        const rightPrice = getLowestPrice(right.prices)

        if (leftPrice !== null && rightPrice !== null && leftPrice !== rightPrice) {
          return leftPrice - rightPrice
        }

        const leftStorage = left.storage_gb ?? Number.MAX_SAFE_INTEGER
        const rightStorage = right.storage_gb ?? Number.MAX_SAFE_INTEGER
        if (leftStorage !== rightStorage) return leftStorage - rightStorage

        const leftRam = left.ram_gb ?? Number.MAX_SAFE_INTEGER
        const rightRam = right.ram_gb ?? Number.MAX_SAFE_INTEGER
        if (leftRam !== rightRam) return leftRam - rightRam

        return left.id - right.id
      })[0]

      return {
        id: variant.id,
        label: buildConfigLabel(variant.label, variant.storage_gb, variant.ram_gb),
        ram_gb: variant.ram_gb,
        storage_gb: variant.storage_gb,
        is_default: variant.is_default,
        prices: variant.prices,
      }
    }

    return {
      id: null,
      label: buildConfigLabel(null, phone.storage_gb, phone.ram_gb),
      ram_gb: phone.ram_gb,
      storage_gb: phone.storage_gb,
      is_default: true,
      prices: phone.prices,
    }
  },
}

// decide-api/src/utils/formatPrice.ts

const trimTrailingZeros = (value: string): string =>
  value.replace(/\.0+$/, '').replace(/(\.\d*[1-9])0+$/, '$1')

export const formatCompactNaira = (
  amount: number | null | undefined
): string => {
  if (amount == null || Number.isNaN(amount)) return 'Not available'

  if (amount >= 1_000_000) {
    return `₦${trimTrailingZeros((amount / 1_000_000).toFixed(2))}M`
  }

  if (amount >= 1_000) {
    return `₦${trimTrailingZeros((amount / 1_000).toFixed(amount >= 100_000 ? 0 : 1))}k`
  }

  return `₦${Math.round(amount).toLocaleString('en-NG')}`
}

export const formatFullNaira = (
  amount: number | null | undefined
): string => {
  if (amount == null || Number.isNaN(amount)) return 'Not available'
  return `₦${Math.round(amount).toLocaleString('en-NG')}`
}
const MOJIBAKE_REPLACEMENTS: Array<[string, string]> = [
  ['â€”', '—'],
  ['â€“', '–'],
  ['â€˜', '‘'],
  ['â€™', '’'],
  ['â€œ', '“'],
  ['â€\u009d', '”'],
  ['â€\u009c', '“'],
  ['â€¦', '…'],
  ['â€¢', '•'],
  ['â‚¦', '₦'],
  ['â†’', '→'],
  ['âœ“', '✓'],
  ['âœ—', '✗'],
  ['Â·', '·'],
  ['Â', ''],
]

const normalizeMojibakeString = (value: string): string => {
  let normalized = value

  for (const [broken, fixed] of MOJIBAKE_REPLACEMENTS) {
    normalized = normalized.split(broken).join(fixed)
  }

  return normalized
}

export const normalizeMojibake = <T>(value: T): T => {
  if (typeof value === 'string') {
    return normalizeMojibakeString(value) as T
  }

  if (Array.isArray(value)) {
    return value.map((item) => normalizeMojibake(item)) as T
  }

  if (value instanceof Date) return value

  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, entry]) => [key, normalizeMojibake(entry)])
    ) as T
  }

  return value
}

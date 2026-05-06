// decide-api/src/utils/phoneNameMatching.ts
// Shared name-matching logic used by both scrapingService and phoneImageScrapingService.
// Single source of truth — change here, both services benefit.

export const BRAND_TOKENS = [
  'oneplus',
  'samsung',
  'apple',
  'iphone',
  'google',
  'pixel',
  'oppo',
  'vivo',
  'xiaomi',
  'redmi',
  'tecno',
  'infinix',
  'itel',
  'realme',
  'nokia',
  'poco',
] as const

const HARD_SUFFIXES = [
  'ultra',
  'plus',
  'pro',
  'max',
  'mini',
  'lite',
  'fe',
  'flip',
  'fold',
  'xl',
] as const

const PHONE_SERIES_TOKENS = new Set([
  'galaxy',
  'note',
  'iphone',
  'pixel',
  'nord',
  'reno',
  'camon',
  'spark',
  'phantom',
  'pova',
  'hot',
  'zero',
  'smart',
  'redmi',
  'poco',
  'find',
  'pad',
  'tab',
])

const COLLAPSIBLE_DUPLICATE_IDENTITY_TOKENS = new Set<string>([
  ...BRAND_TOKENS,
  ...PHONE_SERIES_TOKENS,
])

const NON_PHONE_LEAD_WORDS = new Set([
  'charger',
  'cable',
  'adapter',
  'case',
  'cover',
  'pouch',
  'protector',
  'glass',
  'film',
  'screen',
  'magsafe',
  'wireless',
  'power',
  'bank',
  'earphone',
  'earbuds',
  'headphone',
  'stylus',
  'stand',
  'mount',
  'holder',
  'grip',
  'band',
  'strap',
  'dock',
  'hub',
  'kit',
  'trio',
  'wall',
  'fast',
  'super',
  'original',
  'turbo',
  'duo',
  'dual',
  'port',
  'usb',
  'type',
  'pd',
  'gan',
  'for',
  'compatible',
])

const STORAGE_TOKENS = new Set([
  '4gb',
  '6gb',
  '8gb',
  '12gb',
  '16gb',
  '32gb',
  '64gb',
  '128gb',
  '256gb',
  '512gb',
  '1tb',
  '5g',
  '4g',
  '3g',
])

const WATT_FOLLOW_TOKENS = new Set([
  'w',
  'watt',
  'watts',
  'super',
  'fast',
  'quick',
  'turbo',
  'usb',
  'type',
  'port',
  'ports',
  'dual',
  'trio',
  'gan',
  'pd',
])

const SOFT_ECOSYSTEM_PREFIXES = new Set(['xiaomi', 'apple'])

const HARD_FAMILY_TOKENS = new Set([
  'redmi',
  'poco',
  'pad',
  'tab',
  'note',
  'nord',
  'galaxy',
  'pixel',
  'iphone',
])

const SEARCH_REQUIRED_VARIANT_TOKENS = new Set([
  'plus',
  'pro',
  'max',
  'ultra',
  'mini',
  'lite',
  'fe',
  'flip',
  'fold',
  'xl',
  'ce',
  'neo',
  'fan',
  'edition',
])

const DANGEROUS_EXTRA_VARIANT_TOKENS = new Set([
  'plus',
  'max',
  'ultra',
  'mini',
  'lite',
  'fe',
  'flip',
  'fold',
  'xl',
  'ce',
  'neo',
  'fan',
  'edition',
])

const NETWORK_TOKENS = new Set(['3g', '4g', '5g'])
const SPEC_CONTEXT_TOKENS = new Set([
  'glass',
  'gorilla',
  'curved',
  'amoled',
  'oled',
  'lcd',
  'display',
  'screen',
  'protector',
  'camera',
  'battery',
  'mah',
  'ram',
  'rom',
  'storage',
  'inch',
  'inches',
])
const ORDERED_CORE_CHECK_LIMIT = 3

const stripSpecPlusNotation = (value: string): string => {
  let normalized = value
    .replace(/(\d+\s*(?:gb|mb|tb))\s*\+\s*(\d+\s*(?:gb|mb|tb))/gi, '$1 $2')
    .replace(/(\d+)\s*\+\s*(\d+\s*(?:gb|mb|tb))/gi, '$1 $2')
    .replace(/(\d+\s*(?:gb|mb|tb))\s*\+\s*(\d+)/gi, '$1 $2')
    .replace(/(\d+)\s*\+\s*(\d+)/gi, '$1 $2')
    .replace(/\+\s*(ram|rom|storage|memory)\b/gi, ' $1 ')
    .replace(/\b(ram|rom|storage|memory)\s*\+/gi, '$1 ')

  // Collapse camera/spec chains like "50MP+2MP+2MP" without touching model names like "Pro+".
  const specPlusPattern =
    /(\d+(?:\.\d+)?\s*(?:gb|mb|tb|mp|mah|hz|w))\s*\+\s*(\d+(?:\.\d+)?\s*(?:gb|mb|tb|mp|mah|hz|w))/gi

  let previous = ''
  while (normalized !== previous) {
    previous = normalized
    normalized = normalized.replace(specPlusPattern, '$1 $2')
  }

  return normalized
}

export const normalizeText = (value: string): string =>
  stripSpecPlusNotation(value)
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/\+/g, ' plus ')
    .replace(/\bandroid\s+\d+(\.\d+)?\b/gi, ' ')
    .replace(/\bios\s+\d+(\.\d+)?\b/gi, ' ')
    .replace(/\//g, ' ')
    .replace(/\(/g, ' ')
    .replace(/\)/g, ' ')
    .replace(/\b5g\b/g, ' 5g ')
    .replace(/\b4g\b/g, ' 4g ')
    .replace(/\bfe\b/g, ' fe ')
    .replace(/[^\w\s]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

const collapseAdjacentDuplicateIdentityTokens = (tokens: string[]): string[] => {
  const collapsed: string[] = []

  for (const token of tokens) {
    const previous = collapsed[collapsed.length - 1]

    // Jumia occasionally repeats brand/family tokens in catalog titles
    // like "Google Pixel Pixel 9 Pro"; collapse only the safe identity words.
    if (
      previous === token &&
      COLLAPSIBLE_DUPLICATE_IDENTITY_TOKENS.has(token)
    ) {
      continue
    }

    collapsed.push(token)
  }

  return collapsed
}

export const tokenize = (value: string): string[] =>
  collapseAdjacentDuplicateIdentityTokens(
    normalizeText(value)
      .split(' ')
      .map((part) => part.trim())
      .filter(Boolean)
  )

const escapeRegex = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const hasToken = (tokens: string[], token: string): boolean =>
  tokens.includes(token)

const includesPhrase = (haystack: string, needle: string): boolean => {
  const pattern = new RegExp(`(?:^|\\s)${escapeRegex(needle)}(?:$|\\s)`)
  return pattern.test(haystack)
}

const containsAnyHardSuffix = (tokens: string[]): boolean =>
  HARD_SUFFIXES.some((token) => tokens.includes(token))

const isStorageContextPlus = (tokens: string[], idx: number): boolean => {
  const prev = idx > 0 ? tokens[idx - 1] : ''
  const next = idx < tokens.length - 1 ? tokens[idx + 1] : ''

  const isStorageToken = (raw: string) => {
    const value = raw.toLowerCase()
    return /^\d+(?:gb|mb|tb)?$/i.test(value)
  }

  return isStorageToken(prev) && isStorageToken(next)
}

const getHardSuffixes = (tokens: string[]): string[] =>
  HARD_SUFFIXES.filter((suffix) => {
    if (!tokens.includes(suffix)) return false

    if (suffix === 'plus') {
      const idx = tokens.indexOf('plus')
      return !isStorageContextPlus(tokens, idx)
    }

    return true
  })

const getSeriesTokens = (tokens: string[]): string[] =>
  tokens.filter((token) => {
    if (token.length <= 1) return false
    if (/^\d+$/.test(token)) return true
    if (/^\d+[a-z]+$/i.test(token)) return true
    if (/^[a-z]+\d+$/i.test(token)) return true
    if (HARD_SUFFIXES.includes(token as (typeof HARD_SUFFIXES)[number])) return true
    if (
      [
        'ce',
        'neo',
        'fan',
        'edition',
        'note',
        'nord',
        'galaxy',
        'pixel',
        'iphone',
        'reno',
        'camon',
        'spark',
        'phantom',
        'pova',
        'hot',
        'zero',
        'smart',
        'redmi',
        'poco',
        'pad',
        'tab',
      ].includes(token)
    ) {
      return true
    }
    return false
  })

const getModelIdentityTokens = (tokens: string[]): string[] =>
  tokens.filter((token) => {
    if (SEARCH_REQUIRED_VARIANT_TOKENS.has(token)) return true
    if (/^\d+$/.test(token)) return true
    if (/^\d+[a-z]+$/i.test(token)) return true
    if (/^[a-z]+\d+[a-z]?$/i.test(token)) return true
    return false
  })

const getDangerousExtraTokens = (tokens: string[]): string[] =>
  tokens.filter((token, index) => {
    if (NETWORK_TOKENS.has(token)) return false
    if (STORAGE_TOKENS.has(token)) return false
    if (DANGEROUS_EXTRA_VARIANT_TOKENS.has(token)) return true
    if (/^[a-z]\d+[a-z]?$/i.test(token)) return true
    if (/^\d+[a-z]$/i.test(token) && !NETWORK_TOKENS.has(token)) {
      const prev = tokens[index - 1] ?? ''
      const next = tokens[index + 1] ?? ''

      if (SPEC_CONTEXT_TOKENS.has(prev) || SPEC_CONTEXT_TOKENS.has(next)) {
        return false
      }

      return true
    }
    return false
  })

const numberMatchesModelContext = (
  num: string,
  resultTokens: string[]
): boolean => {
  const OS_VERSION_PREFIXES = new Set([
    'android',
    'ios',
    'miui',
    'hyperos',
    'oneui',
    'emui',
    'funtouch',
    'coloros',
  ])

  for (let i = 0; i < resultTokens.length; i++) {
    if (resultTokens[i] !== num) continue

    const prev = i > 0 ? resultTokens[i - 1] : ''
    if (OS_VERSION_PREFIXES.has(prev)) continue

    return true
  }

  return false
}

export const hasSeriesMismatch = (
  searchName: string,
  resultName: string
): boolean => {
  const searchTokens = new Set(tokenize(searchName))
  const resultTokens = new Set(tokenize(resultName))

  for (const token of HARD_FAMILY_TOKENS) {
    const inSearch = searchTokens.has(token)
    const inResult = resultTokens.has(token)

    if (inSearch !== inResult) {
      return true
    }
  }

  return false
}

export const isVariantCompatible = (
  searchName: string,
  resultName: string
): boolean => {
  const searchTokens = tokenize(searchName)
  const resultTokens = tokenize(resultName)

  const searchIdentity = getModelIdentityTokens(searchTokens)
  const resultDangerous = getDangerousExtraTokens(resultTokens)

  for (const token of searchIdentity) {
    if (!resultTokens.includes(token)) {
      return false
    }
  }

  for (const token of resultDangerous) {
    if (!searchIdentity.includes(token)) {
      return false
    }
  }

  const searchHas5g = searchTokens.includes('5g')
  const searchHas4g = searchTokens.includes('4g')
  const resultHas5g = resultTokens.includes('5g')
  const resultHas4g = resultTokens.includes('4g')

  if (searchHas5g && !resultHas5g) return false
  if (searchHas4g && !resultHas4g) return false

  return true
}

/**
 * Returns true if productName is a valid match for searchName.
 * Prevents:
 * - "iPhone 15" matching "iPhone 15 Pro Max"
 * - "Redmi Note 13" matching "Redmi Note 13 Pro+"
 * - "Tecno Spark 20 Pro" matching "Tecno Spark 20 Pro+"
 * But still allows:
 * - "Tecno Spark 20 Pro - 6.78 256GB 8+8GB 4G LTE 5000mAh"
 */
export const isNameMatch = (
  searchName: string,
  resultName: string
): boolean => {
  if (!resultName) return false

  const search = normalizeText(searchName)
  const result = normalizeText(resultName)

  if (!search || !result) return false

  if (hasSeriesMismatch(searchName, resultName)) {
    return false
  }

  if (!isVariantCompatible(searchName, resultName)) {
    return false
  }

  const exactPhraseMatch = includesPhrase(result, search)

  const searchTokens = tokenize(search)
  const resultTokens = tokenize(result)

  if (searchTokens.length === 0 || resultTokens.length === 0) return false

  const allSearchTokensPresent = searchTokens.every((token) => {
    if (/^\d+$/.test(token)) {
      return numberMatchesModelContext(token, resultTokens)
    }
    return hasToken(resultTokens, token)
  })
  if (!allSearchTokensPresent) return false

  const searchHardSuffixes = getHardSuffixes(searchTokens)
  const resultHardSuffixes = getHardSuffixes(resultTokens)

  for (const suffix of resultHardSuffixes) {
    if (!searchHardSuffixes.includes(suffix)) {
      return false
    }
  }

  const searchSeriesTokens = getSeriesTokens(searchTokens)
  const resultSeriesTokens = getSeriesTokens(resultTokens)

  for (const token of searchSeriesTokens) {
    if (!hasToken(resultSeriesTokens, token)) {
      return false
    }
  }

  if (exactPhraseMatch) {
    return true
  }

  const searchHasHardSuffix = containsAnyHardSuffix(searchTokens)
  const resultHasHardSuffix = containsAnyHardSuffix(resultTokens)

  if (!searchHasHardSuffix && resultHasHardSuffix) {
    return false
  }

  const searchCore = searchTokens.filter(
    (token) => !BRAND_TOKENS.includes(token as (typeof BRAND_TOKENS)[number])
  )
  const resultCore = resultTokens.filter(
    (token) => !BRAND_TOKENS.includes(token as (typeof BRAND_TOKENS)[number])
  )

  if (searchCore.length === 0 || resultCore.length === 0) return false

  let cursor = 0
  for (const token of searchCore.slice(0, ORDERED_CORE_CHECK_LIMIT)) {
    const foundIndex = resultCore.indexOf(token, cursor)
    if (foundIndex === -1) return false
    cursor = foundIndex + 1
  }

  return true
}

export const isPhoneFirstListing = (
  searchName: string,
  productName: string
): boolean => {
  const searchTokens = tokenize(searchName)
  const productTokens = tokenize(productName)

  if (productTokens.length === 0) return false

  const searchBrand = searchTokens.find((token) =>
    BRAND_TOKENS.includes(token as (typeof BRAND_TOKENS)[number])
  )
  if (!searchBrand) return true

  let startIndex = 0

  if (productTokens[0] === searchBrand) {
    startIndex = 1
  } else if (
    SOFT_ECOSYSTEM_PREFIXES.has(productTokens[0]) &&
    productTokens[1] === searchBrand &&
    (searchBrand === 'redmi' || searchBrand === 'poco' || searchBrand === 'iphone')
  ) {
    startIndex = 2
  } else {
    return false
  }

  const afterBrand = productTokens.slice(startIndex)

  for (let i = 0; i < Math.min(afterBrand.length, 5); i++) {
    const token = afterBrand[i]
    const nextToken = afterBrand[i + 1] ?? ''

    if (PHONE_SERIES_TOKENS.has(token)) return true
    if (STORAGE_TOKENS.has(token)) continue

    if (/^\d+$/.test(token)) {
      if (WATT_FOLLOW_TOKENS.has(nextToken)) return false
      return true
    }

    if (/^\d+w$/i.test(token)) return false

    if (/^[a-z]\d+[a-z]?$/i.test(token) || /^\d+[a-z]$/i.test(token)) return true
    if (NON_PHONE_LEAD_WORDS.has(token)) return false
  }

  return true
}

export const scoreNameMatch = (
  searchName: string,
  resultName: string
): number => {
  if (!resultName) return -100

  const search = normalizeText(searchName)
  const result = normalizeText(resultName)

  if (!search || !result) return -100
  if (hasSeriesMismatch(searchName, resultName)) return -120
  if (!isVariantCompatible(searchName, resultName)) return -150

  const searchTokens = tokenize(search)
  const resultTokens = tokenize(result)
  const searchHardSuffixes = getHardSuffixes(searchTokens)
  const resultHardSuffixes = getHardSuffixes(resultTokens)

  for (const suffix of resultHardSuffixes) {
    if (!searchHardSuffixes.includes(suffix)) {
      return -150
    }
  }

  let score = 0

  if (result === search) score += 150
  if (includesPhrase(result, search)) score += 80
  if (isNameMatch(searchName, resultName)) score += 120

  for (const token of searchTokens) {
    if (resultTokens.includes(token)) {
      score += /^\d+$/.test(token) || (/[a-z]/i.test(token) && /\d/.test(token)) ? 18 : 8
    } else {
      score -= 15
    }
  }

  const searchIdentity = getModelIdentityTokens(searchTokens)
  const resultDangerous = getDangerousExtraTokens(resultTokens)

  for (const token of searchIdentity) {
    if (resultTokens.includes(token)) {
      score += 15
    } else {
      score -= 40
    }
  }

  for (const token of resultDangerous) {
    if (!searchIdentity.includes(token)) {
      score -= 50
    }
  }

  score -= Math.max(0, resultTokens.length - searchTokens.length) * 2

  return score
}

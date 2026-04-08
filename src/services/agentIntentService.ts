export type AgentPriority = 'battery' | 'camera' | 'performance' | 'build'
export type AgentRankingMode = 'best' | 'balanced' | 'value' | 'premium'

export type AgentIntent =
  | {
      mode: 'recommend'
      os_type?: 'android' | 'ios'
      brand_preference?: string
      budget_min?: number
      budget_max?: number
      target_budget?: number
      is_approximate?: boolean
      usage_type?: string
      priorities?: AgentPriority[]
      ranking_mode: AgentRankingMode
      is_generic: boolean
    }
  | {
      mode: 'analyze'
      phone_name: string
      budget?: number
      usage_type?: string
      priorities?: AgentPriority[]
    }
  | {
      mode: 'compare'
      phone_a: string
      phone_b: string
      priorities?: AgentPriority[]
    }
  | {
      mode: 'price'
      phone_name: string
    }
  | {
      mode: 'lookup'
      phone_name: string
    }

const COMPARE_SEPARATORS = [
  /\s+vs\.?\s+/i,
  /\s+versus\s+/i,
  /\s+against\s+/i,
]

const ANALYZE_PREFIX_PATTERNS = [
  /^should i buy\s+/i,
  /^is\s+/i,
  /^how good is\s+/i,
  /^what do you think about\s+/i,
  /^tell me about\s+/i,
  /^thoughts on\s+/i,
  /^analyze\s+/i,
]

const ANALYZE_SUFFIX_PATTERNS = [
  /\s+worth it\??$/i,
  /\s+good for.*$/i,
]

const PRICE_PREFIX_PATTERNS = [
  /^what(?:'s| is)\s+the\s+price\s+of\s+/i,
  /^what\s+is\s+the\s+price\s+of\s+/i,
  /^price\s+of\s+/i,
  /^current\s+price\s+of\s+/i,
  /^how\s+much\s+is\s+/i,
  /^how\s+much\s+does\s+/i,
]

const PRICE_SUFFIX_PATTERNS = [
  /\s+cost\??$/i,
  /\s+in\s+nigeria\??$/i,
  /\s+right\s+now\??$/i,
  /\s+currently\??$/i,
  /\s+is\s+how\s+much\??$/i,
  /\s+costs\s+how\s+much\??$/i,
]

const PRIORITY_KEYWORDS: Array<{ key: AgentPriority; patterns: RegExp[] }> = [
  {
    key: 'battery',
    patterns: [
      /\bbattery\b/i,
      /\bbattery life\b/i,
      /\blong lasting\b/i,
      /\bgood battery\b/i,
      /\bstrong battery\b/i,
      /\bpower\b/i,
      /\bwon'?t die quickly\b/i,
      /\bdoesn'?t die quickly\b/i,
      /\blasting\b/i,
    ],
  },
  {
    key: 'camera',
    patterns: [
      /\bcamera\b/i,
      /\bcameras\b/i,
      /\bphoto\b/i,
      /\bphotos\b/i,
      /\bphotography\b/i,
      /\bvideo\b/i,
      /\bcontent\b/i,
      /\bcontent creation\b/i,
      /\bcreator\b/i,
      /\bselfie\b/i,
      /\bvlog\b/i,
      /\bsocial media\b/i,
      /\binstagram\b/i,
      /\btiktok\b/i,
    ],
  },
  {
    key: 'performance',
    patterns: [
      /\bperformance\b/i,
      /\bgaming\b/i,
      /\bgames\b/i,
      /\bgame\b/i,
      /\bfast\b/i,
      /\bspeed\b/i,
      /\bsmooth\b/i,
      /\bpowerful\b/i,
      /\bprocessor\b/i,
      /\bchipset\b/i,
      /\blag\b/i,
      /\blagging\b/i,
    ],
  },
  {
    key: 'build',
    patterns: [
      /\bbuild\b/i,
      /\bdesign\b/i,
      /\bpremium\b/i,
      /\bluxury\b/i,
      /\baesthetic\b/i,
      /\bbeautiful\b/i,
      /\bdurable\b/i,
      /\bsolid\b/i,
      /\bstrong body\b/i,
    ],
  },
]

const BRAND_PATTERNS: Array<{ brand: string; patterns: RegExp[] }> = [
  { brand: 'apple', patterns: [/\bapple\b/i, /\biphone\b/i] },
  { brand: 'samsung', patterns: [/\bsamsung\b/i, /\bgalaxy\b/i] },
  { brand: 'xiaomi', patterns: [/\bxiaomi\b/i, /\bredmi\b/i, /\bpoco\b/i] },
  { brand: 'google', patterns: [/\bgoogle\b/i, /\bpixel\b/i] },
  { brand: 'oneplus', patterns: [/\boneplus\b/i] },
  { brand: 'tecno', patterns: [/\btecno\b/i] },
  { brand: 'infinix', patterns: [/\binfinix\b/i] },
  { brand: 'itel', patterns: [/\bitel\b/i] },
  { brand: 'realme', patterns: [/\brealme\b/i] },
]

const NUMBER_WORDS: Record<string, number> = {
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
}

const TENS_WORDS: Record<string, number> = {
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
}

const SCALE_WORDS: Record<string, number> = {
  thousand: 1_000,
  million: 1_000_000,
  k: 1_000,
  m: 1_000_000,
}

const FILLER_TOKENS = new Set([
  'naira',
  'ngn',
  'about',
  'around',
  'roughly',
  'just',
  'like',
  'exactly',
  'approximately',
  'close',
  'near',
  'to',
])

const MIN_PREFIX_PATTERNS = [
  /\babove\b/i,
  /\bover\b/i,
  /\bmore than\b/i,
  /\bgreater than\b/i,
  /\bhigher than\b/i,
  /\bat least\b/i,
  /\bminimum of\b/i,
  /\bmin of\b/i,
  /\bnot less than\b/i,
  /\bstarting from\b/i,
]

const MIN_SUFFIX_PATTERNS = [
  /\band above\b/i,
  /\bor above\b/i,
  /\band up\b/i,
  /\bor more\b/i,
  /\bplus\b/i,
  /\bupwards\b/i,
  /\bupward\b/i,
  /\+\s*$/i,
]

const MAX_PREFIX_PATTERNS = [
  /\bunder\b/i,
  /\bbelow\b/i,
  /\bless than\b/i,
  /\bat most\b/i,
  /\bup to\b/i,
  /\bupto\b/i,
  /\bwithin\b/i,
  /\bmaximum of\b/i,
  /\bmax of\b/i,
  /\bmax\b/i,
  /\bno more than\b/i,
  /\bnot more than\b/i,
]

const MAX_SUFFIX_PATTERNS = [
  /\band below\b/i,
  /\bor below\b/i,
  /\bor less\b/i,
  /\band under\b/i,
  /\bmax\b/i,
  /\bmaximum\b/i,
]

const APPROX_PREFIX_PATTERNS = [
  /\baround\b/i,
  /\babout\b/i,
  /\broughly\b/i,
  /\bapproximately\b/i,
  /\bclose to\b/i,
  /\bnear\b/i,
]

type BudgetRange = {
  budget_min?: number
  budget_max?: number
  target_budget?: number
  is_approximate?: boolean
}

function normalizeWhitespace(value: string): string {
  return value.replace(/\s+/g, ' ').trim()
}

function stripCurrencyWords(value: string): string {
  return normalizeWhitespace(value.replace(/\b(?:naira|ngn)\b/gi, ' '))
}

function normalizeForBudgetParsing(value: string): string {
  return normalizeWhitespace(
    value
      .toLowerCase()
      .replace(/₦/g, ' ')
      .replace(/(\d),(\d)/g, '$1$2')
      .replace(/-/g, ' ')
      .replace(/\band\b/g, ' ')
      .replace(/\s+/g, ' ')
  )
}

function parseBudgetExpression(expression: string): number | undefined {
  const normalized = normalizeForBudgetParsing(expression)
  if (!normalized) return undefined

  const compactWholeMatch = normalized.match(
    /^(\d+(?:\.\d+)?)\s*(k|m|thousand|million)?$/i
  )

  if (compactWholeMatch) {
    const raw = Number(compactWholeMatch[1])
    const scale = compactWholeMatch[2]?.toLowerCase()

    if (!Number.isNaN(raw)) {
      if (!scale) return Math.round(raw)
      return Math.round(raw * (SCALE_WORDS[scale] ?? 1))
    }
  }

  const tokens = normalized.split(' ').filter(Boolean)

  let total = 0
  let current = 0
  let matched = false

  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i]

    if (FILLER_TOKENS.has(token)) continue

    const compactToken = token.match(/^(\d+(?:\.\d+)?)(k|m)$/i)
    if (compactToken) {
      const raw = Number(compactToken[1])
      const scale = compactToken[2].toLowerCase()

      if (!Number.isNaN(raw)) {
        total += raw * SCALE_WORDS[scale]
        matched = true
      }
      continue
    }

    if (/^\d+(?:\.\d+)?$/.test(token)) {
      const raw = Number(token)
      const next = tokens[i + 1]?.toLowerCase()

      if (!Number.isNaN(raw) && next && SCALE_WORDS[next]) {
        total += raw * SCALE_WORDS[next]
        matched = true
        i += 1
        continue
      }

      if (!Number.isNaN(raw)) {
        current += raw
        matched = true
      }
      continue
    }

    if (NUMBER_WORDS[token] != null) {
      current += NUMBER_WORDS[token]
      matched = true
      continue
    }

    if (TENS_WORDS[token] != null) {
      current += TENS_WORDS[token]
      matched = true
      continue
    }

    if (token === 'hundred') {
      current = (current || 1) * 100
      matched = true
      continue
    }

    if (SCALE_WORDS[token]) {
      total += (current || 1) * SCALE_WORDS[token]
      current = 0
      matched = true
      continue
    }
  }

  const value = total + current
  if (!matched || value <= 0) return undefined

  return Math.round(value)
}

function parseBudgetRangePair(
  firstRaw: string,
  secondRaw: string
): { first: number; second: number } | null {
  const normalizedFirst = normalizeForBudgetParsing(firstRaw)
  const normalizedSecond = normalizeForBudgetParsing(secondRaw)

  const firstScale = normalizedFirst.match(/\b(thousand|million|k|m)\b/i)?.[1]?.toLowerCase()
  const secondScale = normalizedSecond.match(/\b(thousand|million|k|m)\b/i)?.[1]?.toLowerCase()

  const firstHasScale = /\b(thousand|million|k|m)\b/i.test(normalizedFirst)
  const secondHasScale = /\b(thousand|million|k|m)\b/i.test(normalizedSecond)

  let first = parseBudgetExpression(firstRaw)
  let second = parseBudgetExpression(secondRaw)

  if (secondScale && !firstHasScale && (first == null || first < 1000)) {
    const inheritedFirst = parseBudgetExpression(`${firstRaw} ${secondScale}`)
    if (inheritedFirst != null) {
      first = inheritedFirst
    }
  }

  if (firstScale && !secondHasScale && (second == null || second < 1000)) {
    const inheritedSecond = parseBudgetExpression(`${secondRaw} ${firstScale}`)
    if (inheritedSecond != null) {
      second = inheritedSecond
    }
  }

  if (first == null || second == null) return null

  return { first, second }
}

function extractAmountFragments(
  text: string
): Array<{ raw: string; value: number; start: number; end: number }> {
  const normalized = normalizeWhitespace(text)

  const numericPattern =
    /₦?\s*\d[\d,]*(?:\.\d+)?\s*(?:k|m|thousand|million)?/gi

  const wordPattern =
    /\b(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million|and)(?:\s+(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million|and)){0,8}\b/gi

  const fragments: Array<{ raw: string; value: number; start: number; end: number }> = []
  const seen = new Set<string>()

  for (const pattern of [numericPattern, wordPattern]) {
    for (const match of normalized.matchAll(pattern)) {
      const raw = match[0]?.trim()
      const start = match.index ?? -1
      if (!raw || start < 0) continue

      const value = parseBudgetExpression(raw)
      if (value == null || value < 20_000) continue

      const key = `${start}:${raw.toLowerCase()}`
      if (seen.has(key)) continue
      seen.add(key)

      fragments.push({
        raw,
        value,
        start,
        end: start + raw.length,
      })
    }
  }

  fragments.sort((a, b) => a.start - b.start)
  return fragments
}

function extractRangeByRegex(text: string): BudgetRange | null {
  const normalized = stripCurrencyWords(normalizeWhitespace(text))

  const rangePatterns = [
    /\bbetween\s+(.+?)\s+and\s+(.+?)(?=\s+(?:for|with|that|which|on|in)\b|$|\?)/i,
    /\bbetween\s+(.+?)\s+to\s+(.+?)(?=\s+(?:for|with|that|which|on|in)\b|$|\?)/i,
    /\bfrom\s+(.+?)\s+to\s+(.+?)(?=\s+(?:for|with|that|which|on|in)\b|$|\?)/i,
    /\b(?:around|about|roughly|approximately)?\s*(\d[\d,]*(?:\.\d+)?\s*(?:k|m|thousand|million)|(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s+(?:hundred\s+)?(?:thousand|million))\s+to\s+(\d[\d,]*(?:\.\d+)?\s*(?:k|m|thousand|million)|(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s+(?:hundred\s+)?(?:thousand|million))(?=\s+(?:for|with|that|which|on|in)\b|$|\?)/i,
  ]

  for (const pattern of rangePatterns) {
    const match = normalized.match(pattern)
    if (!match?.[1] || !match?.[2]) continue

    const parsedPair = parseBudgetRangePair(match[1].trim(), match[2].trim())
    if (!parsedPair) continue

    const { first, second } = parsedPair
    if (first < 20_000 || second < 20_000) continue

    return {
      budget_min: Math.min(first, second),
      budget_max: Math.max(first, second),
      is_approximate: false,
    }
  }

  return null
}

function looksLikeRecommendation(text: string): boolean {
  return (
    /\bbest\b/i.test(text) ||
    /\brecommend\b/i.test(text) ||
    /\bsuggest\b/i.test(text) ||
    /\btop\b/i.test(text) ||
    /\bwhich\b.*\bshould i buy\b/i.test(text) ||
    /\bbudget\b/i.test(text) ||
    /\bunder\s+[a-z0-9₦,\.\-\s]+/i.test(text) ||
    /\bbelow\s+[a-z0-9₦,\.\-\s]+/i.test(text) ||
    /\babove\s+[a-z0-9₦,\.\-\s]+/i.test(text) ||
    /\bover\s+[a-z0-9₦,\.\-\s]+/i.test(text) ||
    /\bat least\s+[a-z0-9₦,\.\-\s]+/i.test(text) ||
    /\bmore than\s+[a-z0-9₦,\.\-\s]+/i.test(text) ||
    /\bbetween\s+[a-z0-9₦,\.\-\s]+\s+and\s+[a-z0-9₦,\.\-\s]+/i.test(text) ||
    /\bbetween\s+[a-z0-9₦,\.\-\s]+\s+to\s+[a-z0-9₦,\.\-\s]+/i.test(text) ||
    /\bfrom\s+[a-z0-9₦,\.\-\s]+\s+to\s+[a-z0-9₦,\.\-\s]+/i.test(text) ||
    /\baround\s+[a-z0-9₦,\.\-\s]+\s+to\s+[a-z0-9₦,\.\-\s]+/i.test(text) ||
    /\baround\s+[a-z0-9₦,\.\-\s]+/i.test(text) ||
    /\babout\s+[a-z0-9₦,\.\-\s]+/i.test(text) ||
    /\bclose to\s+[a-z0-9₦,\.\-\s]+/i.test(text) ||
    /\bnear\s+[a-z0-9₦,\.\-\s]+/i.test(text) ||
    /\bphone\s+\d/i.test(text)
  )
}

function extractBudgetRange(text: string): BudgetRange {
  const normalized = normalizeWhitespace(text.toLowerCase())
  const normalizedWithoutCurrency = stripCurrencyWords(normalized)

  const explicitRange = extractRangeByRegex(normalizedWithoutCurrency)
  if (explicitRange) return explicitRange

  const naturalRangeMatch = normalizedWithoutCurrency.match(
    /\bbetween\s+(.+?)\s+(?:and|to)\s+(.+?)(?=\s+(?:for|with|that|which|on|in)\b|$|\?)/
  )

  if (naturalRangeMatch?.[1] && naturalRangeMatch?.[2]) {
    const parsedPair = parseBudgetRangePair(
      naturalRangeMatch[1].trim(),
      naturalRangeMatch[2].trim()
    )

    if (
      parsedPair &&
      parsedPair.first >= 20_000 &&
      parsedPair.second >= 20_000
    ) {
      return {
        budget_min: Math.min(parsedPair.first, parsedPair.second),
        budget_max: Math.max(parsedPair.first, parsedPair.second),
        is_approximate: false,
      }
    }
  }

  const fragments = extractAmountFragments(normalized)
  if (fragments.length === 0) return {}

  if (fragments.length >= 2) {
    const firstFragment = fragments[0]
    const secondFragment = fragments[1]
    const betweenText = normalized.slice(firstFragment.end, secondFragment.start)

    if (/\b(to|and)\b/i.test(betweenText)) {
      return {
        budget_min: Math.min(firstFragment.value, secondFragment.value),
        budget_max: Math.max(firstFragment.value, secondFragment.value),
        is_approximate: false,
      }
    }
  }

  const first = fragments[0]
  const before = normalized.slice(Math.max(0, first.start - 32), first.start)
  const after = normalized.slice(first.end, Math.min(normalized.length, first.end + 32))
  const localWindow = `${before} ${first.raw} ${after}`

  const isApprox =
    APPROX_PREFIX_PATTERNS.some((pattern) => pattern.test(before)) ||
    /\baround\b/i.test(localWindow) ||
    /\babout\b/i.test(localWindow) ||
    /\broughly\b/i.test(localWindow) ||
    /\bapproximately\b/i.test(localWindow) ||
    /\bclose to\b/i.test(localWindow) ||
    /\bnear\b/i.test(localWindow)

  if (isApprox) {
    return {
      target_budget: first.value,
      budget_max: first.value,
      is_approximate: true,
    }
  }

  const isMin =
    MIN_PREFIX_PATTERNS.some((pattern) => pattern.test(before)) ||
    MIN_SUFFIX_PATTERNS.some((pattern) => pattern.test(after))

  const isMax =
    MAX_PREFIX_PATTERNS.some((pattern) => pattern.test(before)) ||
    MAX_SUFFIX_PATTERNS.some((pattern) => pattern.test(after))

  if (isMin && !isMax) {
    return { budget_min: first.value }
  }

  if (isMax && !isMin) {
    return { budget_max: first.value }
  }

  if (looksLikeRecommendation(normalized)) {
    return {
      target_budget: first.value,
      budget_max: first.value,
      is_approximate: true,
    }
  }

  return { budget_max: first.value }
}

function extractBudget(text: string): number | undefined {
  const range = extractBudgetRange(text)
  return range.target_budget ?? range.budget_max ?? range.budget_min
}

function extractBrand(text: string): string | undefined {
  for (const entry of BRAND_PATTERNS) {
    if (entry.patterns.some((pattern) => pattern.test(text))) {
      return entry.brand
    }
  }
  return undefined
}

function extractOsType(
  text: string,
  brand?: string
): 'android' | 'ios' | undefined {
  if (/\bios\b/i.test(text) || /\biphone\b/i.test(text) || brand === 'apple') {
    return 'ios'
  }

  if (/\bandroid\b/i.test(text)) {
    return 'android'
  }

  return undefined
}

type UsageSignal = 'gaming' | 'photo' | 'work' | 'student' | 'flex' | 'social'

const USAGE_SIGNAL_PATTERNS: Array<{
  signal: UsageSignal
  patterns: RegExp[]
}> = [
  {
    signal: 'gaming',
    patterns: [/\bgaming\b/i, /\bgames?\b/i],
  },
  {
    signal: 'photo',
    patterns: [
      /\bcamera\b/i,
      /\bphoto\b/i,
      /\bphotography\b/i,
      /\bvideo\b/i,
      /\bcontent\b/i,
      /\bcontent creation\b/i,
      /\bcreator\b/i,
      /\bvlog\b/i,
      /\bselfie\b/i,
    ],
  },
  {
    signal: 'work',
    patterns: [
      /\bwork\b/i,
      /\bbusiness\b/i,
      /\boffice\b/i,
      /\bproductivity\b/i,
      /\bdocuments?\b/i,
      /\bemails?\b/i,
    ],
  },
  {
    signal: 'student',
    patterns: [
      /\bstudent\b/i,
      /\bschool\b/i,
      /\bclasses?\b/i,
      /\bassignments?\b/i,
    ],
  },
  {
    signal: 'flex',
    patterns: [/\bflex\b/i, /\bluxury\b/i, /\baesthetic\b/i],
  },
  {
    signal: 'social',
    patterns: [
      /\bsocial\b/i,
      /\bsocial media\b/i,
      /\bwhatsapp\b/i,
      /\binstagram\b/i,
      /\btiktok\b/i,
      /\bfacebook\b/i,
      /\bsnapchat\b/i,
      /\breels?\b/i,
      /\bstories?\b/i,
    ],
  },
]

const USAGE_SIGNAL_PRIORITY: UsageSignal[] = [
  'gaming',
  'photo',
  'work',
  'flex',
  'student',
  'social',
]

function detectUsageSignals(text: string): UsageSignal[] {
  const found = new Set<UsageSignal>()

  for (const entry of USAGE_SIGNAL_PATTERNS) {
    if (entry.patterns.some((pattern) => pattern.test(text))) {
      found.add(entry.signal)
    }
  }

  return USAGE_SIGNAL_PRIORITY.filter((signal) => found.has(signal))
}

function resolveUsageTypeFromSignals(
  signals: UsageSignal[]
): string | undefined {
  if (signals.length === 0) return undefined

  // Pick a primary use-case instead of collapsing multi-intent prompts to
  // "general". Secondary intent still survives via implicit priorities.
  return signals[0]
}

function extractImplicitPriorities(
  signals: UsageSignal[]
): AgentPriority[] | undefined {
  const priorities = new Set<AgentPriority>()

  for (const signal of signals) {
    if (signal === 'gaming') {
      priorities.add('performance')
      priorities.add('battery')
      continue
    }

    if (signal === 'photo' || signal === 'social') {
      priorities.add('camera')
      continue
    }

    if (signal === 'work') {
      priorities.add('performance')
      priorities.add('build')
      continue
    }

    if (signal === 'student') {
      priorities.add('battery')
      continue
    }

    if (signal === 'flex') {
      priorities.add('build')
      priorities.add('camera')
    }
  }

  return priorities.size > 0 ? Array.from(priorities) : undefined
}

function mergePriorities(
  ...lists: Array<AgentPriority[] | undefined>
): AgentPriority[] | undefined {
  const merged = new Set<AgentPriority>()

  for (const list of lists) {
    list?.forEach((item) => merged.add(item))
  }

  return merged.size > 0 ? Array.from(merged) : undefined
}

function extractPriorities(text: string): AgentPriority[] | undefined {
  const found = PRIORITY_KEYWORDS
    .filter((entry) => entry.patterns.some((pattern) => pattern.test(text)))
    .map((entry) => entry.key)

  return found.length > 0 ? found : undefined
}

function extractRankingMode(text: string): AgentRankingMode {
  if (
    /\bcheap\b/i.test(text) ||
    /\bcheapest\b/i.test(text) ||
    /\baffordable\b/i.test(text) ||
    /\bvalue\b/i.test(text) ||
    /\bbest value\b/i.test(text)
  ) {
    return 'value'
  }

  if (
    /\bbest premium\b/i.test(text) ||
    /\bpremium phone\b/i.test(text) ||
    /\bflagship\b/i.test(text) ||
    /\bbest iphone\b/i.test(text) ||
    /\biphone experience\b/i.test(text)
  ) {
    return 'premium'
  }

  if (
    /\bbest\b/i.test(text) ||
    /\btop\b/i.test(text) ||
    /\bstrongest\b/i.test(text) ||
    /\bpremium\b/i.test(text) ||
    /\bwhich\b.*\bshould i buy\b/i.test(text)
  ) {
    return 'best'
  }

  return 'balanced'
}

function stripLeadingCompareWord(value: string): string {
  return value.replace(/^compare\s+/i, '').trim()
}

function stripTrailingCompareContext(value: string): string {
  return normalizeWhitespace(
    value
      .replace(/\s+for\s+(camera|performance|battery|build|gaming|photo|photography|work|student|social|flex|general)(.*)?$/i, '')
      .replace(/\s+based on\s+(camera|performance|battery|build|gaming|photo|photography|work|student|social|flex|general)(.*)?$/i, '')
      .replace(/\s+with\s+(strong|good|better)\s+(camera|battery|performance|build)(.*)?$/i, '')
      .replace(/\s+(under|below|less than|up to|upto|within|max(?:imum)?(?:\s+of)?|above|over|more than|greater than|higher than|at least|minimum of|min of|not less than|starting from|from|around|about|close to|near|between)\s+[a-z0-9₦,\.\-\s]+$/i, '')
      .replace(/\?+$/g, '')
  )
}

function trySplitCompareTargets(text: string): [string, string] | null {
  const stripped = stripLeadingCompareWord(text)

  for (const separator of COMPARE_SEPARATORS) {
    const parts = stripped
      .split(separator)
      .map(stripTrailingCompareContext)
      .filter(Boolean)

    if (parts.length === 2) {
      return [parts[0], parts[1]]
    }
  }

  return null
}

function looksLikeCompare(text: string): boolean {
  return (
    /\bcompare\b/i.test(text) ||
    /\bvs\b/i.test(text) ||
    /\bversus\b/i.test(text) ||
    /\bagainst\b/i.test(text)
  )
}

function looksLikeAnalyze(text: string): boolean {
  return (
    /\bshould i buy\b/i.test(text) ||
    /\bis .* worth it\b/i.test(text) ||
    /\bis .* good for\b/i.test(text) ||
    /\bhow good is\b/i.test(text) ||
    /\bwhat do you think about\b/i.test(text) ||
    /\btell me about\b/i.test(text) ||
    /\bthoughts on\b/i.test(text) ||
    /\banalyze\s+/i.test(text)
  )
}

function looksLikePrice(text: string): boolean {
  return (
    /\bwhat(?:'s| is)\s+the\s+price\s+of\b/i.test(text) ||
    /\bprice\s+of\b/i.test(text) ||
    /\bcurrent\s+price\s+of\b/i.test(text) ||
    /\bhow\s+much\s+is\b/i.test(text) ||
    /\bhow\s+much\s+does\b/i.test(text) ||
    /\bis\s+how\s+much\b/i.test(text) ||
    /\bcosts\s+how\s+much\b/i.test(text) ||
    /\bcost\b/i.test(text)
  )
}

function looksLikePhoneName(text: string): boolean {
  const normalized = normalizeWhitespace(text).toLowerCase()
  if (!normalized) return false

  const words = normalized.split(' ').filter(Boolean)
  const wordCount = words.length

  if (wordCount > 6) return false
  if (looksLikeCompare(normalized)) return false
  if (looksLikeAnalyze(normalized)) return false
  if (looksLikePrice(normalized)) return false
  if (looksLikeRecommendation(normalized)) return false

  if (/\d/.test(normalized)) return true

  if (/\b(pro|max|plus|ultra|fe|note|mini|5g|4g)\b/i.test(normalized)) {
    return true
  }

  if (extractBrand(normalized) && wordCount <= 4) {
    return true
  }

  return false
}

function cleanAnalyzePhoneName(text: string): string {
  let result = text

  for (const pattern of ANALYZE_PREFIX_PATTERNS) {
    result = result.replace(pattern, '')
  }

  for (const pattern of ANALYZE_SUFFIX_PATTERNS) {
    result = result.replace(pattern, '')
  }

  result = result
    .replace(/\?+$/g, '')
    .replace(/\s+based on\s+(camera|performance|battery|build|gaming|photo|photography|work|student|social|flex|general)(.*)?$/i, '')
    .replace(/\s+for\s+(camera|performance|battery|build|gaming|photo|photography|work|student|social|flex|general)(.*)?$/i, '')
    .replace(/\s+with\s+(strong|good|better)\s+(camera|battery|performance|build)(.*)?$/i, '')
    .replace(/\s+(under|below|less than|up to|upto|within|max(?:imum)?(?:\s+of)?|above|over|more than|greater than|higher than|at least|minimum of|min of|not less than|starting from|from|around|about|close to|near|between)\s+[a-z0-9₦,\.\-\s]+$/i, '')
    .trim()

  return normalizeWhitespace(result)
}

function cleanPricePhoneName(text: string): string {
  let result = text

  for (const pattern of PRICE_PREFIX_PATTERNS) {
    result = result.replace(pattern, '')
  }

  for (const pattern of PRICE_SUFFIX_PATTERNS) {
    result = result.replace(pattern, '')
  }

  result = result
    .replace(/\?+$/g, '')
    .replace(/\s+in\s+nigeria$/i, '')
    .replace(/\s+right now$/i, '')
    .replace(/\s+currently$/i, '')
    .trim()

  return normalizeWhitespace(result)
}

export const extractAgentIntent = async (
  message: string
): Promise<AgentIntent> => {
  const text = normalizeWhitespace(message)

  const {
    budget_min,
    budget_max,
    target_budget,
    is_approximate,
  } = extractBudgetRange(text)

  const budget = extractBudget(text)
  const brand = extractBrand(text)
  const osType = extractOsType(text, brand)
  const usageSignals = detectUsageSignals(text)
  const usageType = resolveUsageTypeFromSignals(usageSignals)
  const explicitPriorities = extractPriorities(text)
  const implicitPriorities = extractImplicitPriorities(usageSignals)
  const priorities = mergePriorities(explicitPriorities, implicitPriorities)
  const rankingMode = extractRankingMode(text)
  const isGeneric = usageSignals.length === 0 && (!priorities || priorities.length === 0)

  if (looksLikeCompare(text)) {
    const targets = trySplitCompareTargets(text)

    if (targets) {
      return {
        mode: 'compare',
        phone_a: targets[0],
        phone_b: targets[1],
        priorities,
      }
    }
  }

  if (looksLikeAnalyze(text)) {
    return {
      mode: 'analyze',
      phone_name: cleanAnalyzePhoneName(text),
      budget,
      usage_type: usageType,
      priorities,
    }
  }

  if (looksLikePrice(text)) {
    return {
      mode: 'price',
      phone_name: cleanPricePhoneName(text),
    }
  }

  if (looksLikeRecommendation(text)) {
    return {
      mode: 'recommend',
      os_type: osType,
      brand_preference: brand,
      budget_min,
      budget_max,
      target_budget,
      is_approximate,
      usage_type: usageType,
      priorities,
      ranking_mode: rankingMode,
      is_generic: isGeneric,
    }
  }

  if (looksLikePhoneName(text)) {
    return {
      mode: 'lookup',
      phone_name: text,
    }
  }

  return {
    mode: 'recommend',
    os_type: osType,
    brand_preference: brand,
    budget_min,
    budget_max,
    target_budget,
    is_approximate,
    usage_type: usageType,
    priorities,
    ranking_mode: rankingMode,
    is_generic: isGeneric,
  }
}
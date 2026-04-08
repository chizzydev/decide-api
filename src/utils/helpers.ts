// decide-api/src/utils/helpers.ts

// Converts a phone name to a URL-friendly slug.
// e.g. "Samsung Galaxy A55" → "samsung-galaxy-a55"
export const slugify = (text: string): string => {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')   // remove non-word characters
    .replace(/\s+/g, '-')       // replace spaces with hyphens
    .replace(/-+/g, '-')        // collapse multiple hyphens
}

// Formats a number as Nigerian Naira.
// e.g. 120000 → "₦120,000"
export const formatNaira = (amount: number): string => {
  return `₦${amount.toLocaleString('en-NG')}`
}

// Converts a raw priority score (1–10) and weight (1–10)
// into a normalised contribution for the scoring algorithm.
// Keeps the math readable in scoringService.ts
export const weightedScore = (score: number, weight: number): number => {
  return score * weight
}

// Converts a final weighted score to a match percentage (0–100).
// max_possible is the highest score achievable given the weights.
export const toMatchPercentage = (
  finalScore: number,
  maxPossible: number
): number => {
  if (maxPossible === 0) return 0
  return Math.min(100, Math.round((finalScore / maxPossible) * 100))
}

// Capitalises the first letter of a string.
// e.g. "samsung" → "Samsung"
export const capitalise = (text: string): string => {
  if (!text) return ''
  return text.charAt(0).toUpperCase() + text.slice(1)
}
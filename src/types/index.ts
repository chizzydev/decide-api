// decide-api/src/types/index.ts
// Re-exports all types from one place.
// Every file in the project imports types from here —
// never directly from the individual type files.

export * from './phone'
export * from './recommendation'
export * from './alert'
export * from './user'
export * from './mobileAuth'
export * from './marketInsight'
export * from './editorial'
export * from './watchlist'
export * from './analytics'
export type { CreateReviewInput, CreateReviewBody } from '../validators/reviewValidator'

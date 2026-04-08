// decide-api/src/routes/reviews.ts
//
//   GET  /api/v1/reviews?phone_id=<id>
//   POST /api/v1/reviews/:id/flag

import { Router } from 'express'
import {
  getReviews,
  flagReview,
  getMyReviews,
  createAuthenticatedReview,
  deleteAuthenticatedReview,
} from '../controllers/reviewController'
import { requireMobileAuth } from '../middleware/requireMobileAuth'
import { validateBody }   from '../middleware/validateRequest'
import { defaultLimiter } from '../middleware/rateLimiter'
import {
  createAuthenticatedReviewSchema,
} from '../validators/reviewValidator'

export const reviewRoutes = Router()

reviewRoutes.get('/me',       defaultLimiter, requireMobileAuth, getMyReviews)
reviewRoutes.post(
  '/me',
  defaultLimiter,
  requireMobileAuth,
  validateBody(createAuthenticatedReviewSchema),
  createAuthenticatedReview
)
reviewRoutes.delete('/me/:id', defaultLimiter, requireMobileAuth, deleteAuthenticatedReview)
reviewRoutes.get('/',          getReviews)
reviewRoutes.post('/:id/flag',   defaultLimiter, flagReview)

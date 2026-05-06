// decide-api/src/routes/compare.ts

import { Router } from 'express'
import { compare, compareBySlug } from '../controllers/compareController'
import { detailCache } from '../middleware/cacheControl'
import { compareLimiter } from '../middleware/rateLimiter'
import { validateBody } from '../middleware/validateRequest'
import { compareSchema } from '../validators/compareValidator'

export const compareRoutes = Router()

compareRoutes.get('/:slug_a/vs/:slug_b', compareLimiter, detailCache, compareBySlug)

// POST /api/v1/compare
compareRoutes.post(
  '/',
  compareLimiter,
  validateBody(compareSchema),
  compare
)

// decide-api/src/routes/compare.ts

import { Router } from 'express'
import { compare } from '../controllers/compareController'
import { compareLimiter } from '../middleware/rateLimiter'
import { validateBody } from '../middleware/validateRequest'
import { compareSchema } from '../validators/compareValidator'

export const compareRoutes = Router()

// POST /api/v1/compare
compareRoutes.post(
  '/',
  compareLimiter,
  validateBody(compareSchema),
  compare
)
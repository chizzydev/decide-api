// decide-api/src/routes/recommend.ts

import { Router } from 'express'
import { recommend } from '../controllers/recommendController'
import { recommendLimiter } from '../middleware/rateLimiter'
import { validateBody } from '../middleware/validateRequest'
import { recommendSchema } from '../validators/recommendValidator'

export const recommendRoutes = Router()

// POST /api/v1/recommend
// validateBody runs first — controller only runs if validation passes
recommendRoutes.post(
  '/',
  recommendLimiter,
  validateBody(recommendSchema),
  recommend
)
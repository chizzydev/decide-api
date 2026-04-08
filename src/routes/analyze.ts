// decide-api/src/routes/analyze.ts

import { Router } from 'express'
import { analyze } from '../controllers/analyzeController'
import { recommendLimiter } from '../middleware/rateLimiter'
import { validateBody } from '../middleware/validateRequest'
import { analyzeSchema } from '../validators/analyzeValidator'

export const analyzeRoutes = Router()

// POST /api/v1/analyze
analyzeRoutes.post(
  '/',
  recommendLimiter,  // same rate limiter — scoring engine calls are expensive
  validateBody(analyzeSchema),
  analyze
)
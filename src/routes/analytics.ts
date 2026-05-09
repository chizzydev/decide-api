import rateLimit from 'express-rate-limit'
import { Router } from 'express'

import { analyticsService } from '../services/analyticsService'

export const analyticsRoutes = Router()

const analyticsLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many analytics events.',
    data: null,
  },
})

analyticsRoutes.post('/events', analyticsLimiter, async (req, res) => {
  try {
    await analyticsService.recordEvent(req.body)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown analytics error'
    console.warn(`[analytics] event dropped: ${message}`)
  }

  res.status(202).json({ success: true, data: null })
})

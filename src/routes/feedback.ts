import rateLimit from 'express-rate-limit'
import { Router } from 'express'
import { feedbackService } from '../services/feedbackService'
import { sendSuccess } from '../utils/apiResponse'

export const feedbackRoutes = Router()

const feedbackLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 12,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many feedback messages. Please try again later.',
    data: null,
  },
})

feedbackRoutes.post('/', feedbackLimiter, async (req, res, next) => {
  try {
    const submission = await feedbackService.create(req.body, {
      userAgent: req.get('user-agent') ?? undefined,
      ip: req.ip,
    })

    sendSuccess(
      res,
      { id: submission.id, created_at: submission.created_at },
      'Feedback received. Thank you for helping improve Decide.',
      201
    )
  } catch (error) {
    next(error)
  }
})

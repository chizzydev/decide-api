import { Router } from 'express'
import {
  createAuthenticatedAlert,
  deleteAuthenticatedAlert,
  getMyAlerts,
} from '../controllers/alertController'
import { requireMobileAuth } from '../middleware/requireMobileAuth'
import {
  accountAlertWriteLimiter,
  defaultLimiter,
} from '../middleware/rateLimiter'
import { validateBody } from '../middleware/validateRequest'
import {
  createAuthenticatedAlertSchema,
} from '../validators/alertValidator'

export const alertRoutes = Router()

// POST /api/v1/alerts/me
alertRoutes.post(
  '/me',
  requireMobileAuth,
  accountAlertWriteLimiter,
  validateBody(createAuthenticatedAlertSchema),
  createAuthenticatedAlert
)

// GET /api/v1/alerts/me
alertRoutes.get(
  '/me',
  defaultLimiter,
  requireMobileAuth,
  getMyAlerts
)

// DELETE /api/v1/alerts/me/:id
alertRoutes.delete(
  '/me/:id',
  defaultLimiter,
  requireMobileAuth,
  deleteAuthenticatedAlert
)

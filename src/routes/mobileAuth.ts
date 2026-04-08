import { Router } from 'express'
import {
  getMobileMe,
  getMobileSessions,
  googleMobile,
  loginMobile,
  logoutMobileSession,
  refreshMobileSession,
  registerMobile,
  revokeMobileSession,
  revokeOtherMobileSessions,
} from '../controllers/mobileAuthController'
import { requireMobileAuth } from '../middleware/requireMobileAuth'
import { defaultLimiter } from '../middleware/rateLimiter'
import { validateBody } from '../middleware/validateRequest'
import {
  googleAuthSchema,
  loginSchema,
  mobileRefreshSchema,
  registerSchema,
} from '../validators/authValidator'

export const mobileAuthRoutes = Router()

mobileAuthRoutes.post(
  '/register',
  defaultLimiter,
  validateBody(registerSchema),
  registerMobile
)

mobileAuthRoutes.post(
  '/google',
  defaultLimiter,
  validateBody(googleAuthSchema),
  googleMobile
)

mobileAuthRoutes.post(
  '/login',
  defaultLimiter,
  validateBody(loginSchema),
  loginMobile
)

mobileAuthRoutes.post(
  '/refresh',
  defaultLimiter,
  validateBody(mobileRefreshSchema),
  refreshMobileSession
)

mobileAuthRoutes.post(
  '/logout',
  defaultLimiter,
  validateBody(mobileRefreshSchema),
  logoutMobileSession
)

mobileAuthRoutes.get('/me', defaultLimiter, requireMobileAuth, getMobileMe)
mobileAuthRoutes.get(
  '/sessions',
  defaultLimiter,
  requireMobileAuth,
  getMobileSessions
)
mobileAuthRoutes.delete(
  '/sessions/:id',
  defaultLimiter,
  requireMobileAuth,
  revokeMobileSession
)
mobileAuthRoutes.post(
  '/sessions/revoke-others',
  defaultLimiter,
  requireMobileAuth,
  revokeOtherMobileSessions
)

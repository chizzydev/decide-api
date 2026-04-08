// decide-api/src/routes/auth.ts
//
//   POST /api/v1/auth/register
//   POST /api/v1/auth/login
//   POST /api/v1/auth/forgot-password
//   POST /api/v1/auth/reset-password
//   PATCH /api/v1/auth/me/profile
//   POST /api/v1/auth/me/change-password
//   DELETE /api/v1/auth/me/account

import { Router } from 'express'
import {
  register,
  login,
  forgotPassword,
  resetPassword,
  updateProfileAuthenticated,
  changePasswordAuthenticated,
  deleteAccountAuthenticated,
} from '../controllers/authController'
import { requireMobileAuth }      from '../middleware/requireMobileAuth'
import { validateBody }          from '../middleware/validateRequest'
import {
  defaultLimiter,
  forgotPasswordLimiter,
  resetPasswordLimiter,
} from '../middleware/rateLimiter'
import {
  changePasswordSchema,
  deleteAccountSchema,
  registerSchema,
  forgotPasswordSchema,
  loginSchema,
  resetPasswordSchema,
  updateProfileSchema,
} from '../validators/authValidator'

export const authRoutes = Router()

authRoutes.post('/register',        defaultLimiter, validateBody(registerSchema),        register)
authRoutes.post('/login',           defaultLimiter, validateBody(loginSchema), login)
authRoutes.post('/forgot-password', forgotPasswordLimiter, validateBody(forgotPasswordSchema),  forgotPassword)
authRoutes.post('/reset-password',  resetPasswordLimiter, validateBody(resetPasswordSchema),   resetPassword)
authRoutes.patch(
  '/me/profile',
  defaultLimiter,
  requireMobileAuth,
  validateBody(updateProfileSchema),
  updateProfileAuthenticated
)
authRoutes.post(
  '/me/change-password',
  defaultLimiter,
  requireMobileAuth,
  validateBody(changePasswordSchema),
  changePasswordAuthenticated
)
authRoutes.delete(
  '/me/account',
  defaultLimiter,
  requireMobileAuth,
  validateBody(deleteAccountSchema),
  deleteAccountAuthenticated
)

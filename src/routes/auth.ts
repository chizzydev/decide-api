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
  resendVerification,
  resetPassword,
  updateProfileAuthenticated,
  verifyEmail,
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
  resendVerificationSchema,
  registerSchema,
  forgotPasswordSchema,
  loginSchema,
  resetPasswordSchema,
  updateProfileSchema,
  verifyEmailSchema,
} from '../validators/authValidator'

export const authRoutes = Router()

authRoutes.post('/register',        defaultLimiter, validateBody(registerSchema),        register)
authRoutes.post('/verify-email',    resetPasswordLimiter, validateBody(verifyEmailSchema), verifyEmail)
authRoutes.post('/resend-verification', forgotPasswordLimiter, validateBody(resendVerificationSchema), resendVerification)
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

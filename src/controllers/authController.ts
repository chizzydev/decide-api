// decide-api/src/controllers/authController.ts

import { Request, Response, NextFunction } from 'express'
import { authService }   from '../services/authService'
import { authSecurityService } from '../services/authSecurityService'
import { sendSuccess, sendError } from '../utils/apiResponse'
import { asyncHandler }  from '../utils/asyncHandler'
import { AppError } from '../utils/AppError'
import { auditLogger } from '../utils/auditLogger'
import { getAuditRequestContext } from '../utils/auditLogger'
import type {
  ChangePasswordInput,
  DeleteAccountInput,
  ForgotPasswordInput,
  RegisterInput,
  ResendVerificationInput,
  ResetPasswordInput,
  UpdateProfileInput,
  VerifyEmailInput,
} from '../validators/authValidator'

// POST /api/v1/auth/register
export const register = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
    const input = req.body as RegisterInput
    const user  = await authService.register(input, getAuditRequestContext(req))
    sendSuccess(
      res,
      {
        user,
        email_verification_required: true,
      },
      'Account created. Check your email to verify your account before signing in.',
      201
    )
  }
)

// POST /api/v1/auth/verify-email
export const verifyEmail = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
    const { token } = req.body as VerifyEmailInput
    const user = await authService.verifyEmail(token, getAuditRequestContext(req))
    sendSuccess(res, user, 'Email verified. You can now sign in.')
  }
)

// POST /api/v1/auth/resend-verification
export const resendVerification = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
    const { email } = req.body as ResendVerificationInput
    await authService.resendVerification(email, getAuditRequestContext(req))
    sendSuccess(
      res,
      null,
      'If an unverified Decide password account exists with this email, a verification link has been sent.'
    )
  }
)

// POST /api/v1/auth/login
export const login = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
    const { email, password } = req.body

    if (!email || !password) {
      sendError(res, 'Email and password are required.', 400)
      return
    }

    const requestContext = getAuditRequestContext(req)
    await authSecurityService.assertLoginAttemptAllowed({
      ...requestContext,
      email,
    })

    const user = await authService.validateCredentials(email, password)

    if (!user) {
      auditLogger.warn('auth.login_rejected', {
        ...requestContext,
        email,
        reason: 'invalid_credentials',
      })
      sendError(res, 'Invalid email or password.', 401)
      return
    }

    auditLogger.info('auth.logged_in', {
      ...requestContext,
      user_id: user.id,
      email: user.email,
      provider: user.provider,
    })
    sendSuccess(res, user)
  }
)

// POST /api/v1/auth/forgot-password
export const forgotPassword = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
    const { email } = req.body as ForgotPasswordInput
    const requestContext = getAuditRequestContext(req)
    await authSecurityService.assertPasswordResetRequestAllowed({
      ...requestContext,
      email,
    })
    await authService.forgotPassword(email, requestContext)
    // Always return success — never leak whether the address exists or uses password sign-in.
    sendSuccess(
      res,
      null,
      'If a Decide password account exists with this email, a reset link has been sent.'
    )
  }
)

// POST /api/v1/auth/reset-password
export const resetPassword = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
    const { token, password } = req.body as ResetPasswordInput
    const requestContext = getAuditRequestContext(req)
    await authSecurityService.assertPasswordResetAttemptAllowed(requestContext)
    await authService.resetPassword(token, password, requestContext)
    sendSuccess(res, null, 'Password reset successfully. You can now log in.')
  }
)

// PATCH /api/v1/auth/profile
export const updateProfile = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
    const { user_id, display_name } = req.body
    if (!user_id) throw new AppError('Authentication required.', 401)
    const user = await authService.updateProfile(user_id, display_name)
    sendSuccess(res, user, 'Profile updated successfully.')
  }
)

// POST /api/v1/auth/change-password
export const changePassword = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
    const { user_id, current_password, new_password } = req.body
    if (!user_id) throw new AppError('Authentication required.', 401)
    if (!new_password || new_password.length < 8) {
      throw new AppError('New password must be at least 8 characters.', 400)
    }
    await authService.changePassword(user_id, current_password, new_password)
    sendSuccess(res, null, 'Password changed successfully.')
  }
)

// DELETE /api/v1/auth/account
export const deleteAccount = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
    const { user_id } = req.body
    if (!user_id) throw new AppError('Authentication required.', 401)
    const { confirmation_text, current_password, google_id_token } = req.body as DeleteAccountInput & {
      user_id?: string
    }
    await authService.deleteAccount(user_id, {
      confirmation_text,
      current_password,
      google_id_token,
      provider: req.authUser?.provider,
      requestContext: getAuditRequestContext(req),
    })
    sendSuccess(res, null, 'Account deleted successfully.')
  }
)

// PATCH /api/v1/auth/me/profile
export const updateProfileAuthenticated = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
    const userId = req.authUser?.id
    if (!userId) throw new AppError('Authentication required.', 401)

    const { display_name } = req.body as UpdateProfileInput
    const user = await authService.updateProfile(userId, display_name)
    sendSuccess(res, user, 'Profile updated successfully.')
  }
)

// POST /api/v1/auth/me/change-password
export const changePasswordAuthenticated = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
    const userId = req.authUser?.id
    if (!userId) throw new AppError('Authentication required.', 401)

    const { current_password, new_password } = req.body as ChangePasswordInput
    await authService.changePassword(userId, current_password, new_password)
    sendSuccess(res, null, 'Password changed successfully.')
  }
)

// DELETE /api/v1/auth/me/account
export const deleteAccountAuthenticated = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
    const userId = req.authUser?.id
    if (!userId) throw new AppError('Authentication required.', 401)

    const { confirmation_text, current_password, google_id_token } = req.body as DeleteAccountInput
    await authService.deleteAccount(userId, {
      confirmation_text,
      current_password,
      google_id_token,
      provider: req.authUser?.provider,
      requestContext: getAuditRequestContext(req),
    })
    sendSuccess(res, null, 'Account deleted successfully.')
  }
)

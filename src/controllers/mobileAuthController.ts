import { Request, Response, NextFunction } from 'express'
import { mobileAuthService } from '../services/mobileAuthService'
import { sendSuccess } from '../utils/apiResponse'
import { asyncHandler } from '../utils/asyncHandler'
import type {
  GoogleAuthInput,
  LoginInput,
  MobileRefreshInput,
  RegisterInput,
} from '../validators/authValidator'
import { AppError } from '../utils/AppError'
import { getAuditRequestContext } from '../utils/auditLogger'

export const registerMobile = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
    const input = req.body as RegisterInput
    const user = await mobileAuthService.register(
      input,
      getAuditRequestContext(req)
    )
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

export const loginMobile = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
    const input = req.body as LoginInput
    const session = await mobileAuthService.login(
      input,
      getAuditRequestContext(req)
    )
    sendSuccess(res, session, 'Mobile login successful.')
  }
)

export const googleMobile = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
    const input = req.body as GoogleAuthInput
    const session = await mobileAuthService.google(
      input,
      getAuditRequestContext(req)
    )
    sendSuccess(res, session, 'Google mobile session issued.')
  }
)

export const refreshMobileSession = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
    const { refresh_token } = req.body as MobileRefreshInput
    const session = await mobileAuthService.refresh(
      refresh_token,
      getAuditRequestContext(req)
    )
    sendSuccess(res, session, 'Mobile session refreshed.')
  }
)

export const logoutMobileSession = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
    const { refresh_token } = req.body as MobileRefreshInput
    await mobileAuthService.logout(
      refresh_token,
      getAuditRequestContext(req)
    )
    sendSuccess(res, null, 'Mobile session logged out.')
  }
)

export const getMobileMe = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
    const userId = req.authUser?.id

    if (!userId) {
      throw new AppError('Authentication required.', 401)
    }

    const user = await mobileAuthService.getCurrentUser(userId)
    sendSuccess(res, user, 'Authenticated mobile user loaded.')
  }
)

export const getMobileSessions = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
    const userId = req.authUser?.id

    if (!userId) {
      throw new AppError('Authentication required.', 401)
    }

    const sessions = await mobileAuthService.getActiveSessions(
      userId,
      req.authSessionId
    )
    sendSuccess(res, sessions, 'Active mobile sessions loaded.')
  }
)

export const revokeMobileSession = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
    const userId = req.authUser?.id
    const sessionId = String(req.params.id)

    if (!userId) {
      throw new AppError('Authentication required.', 401)
    }

    if (!sessionId) {
      throw new AppError('Session id is required.', 400)
    }

    const result = await mobileAuthService.revokeSession(
      userId,
      sessionId,
      req.authSessionId
    )
    sendSuccess(res, result, 'Mobile session revoked.')
  }
)

export const revokeOtherMobileSessions = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
    const userId = req.authUser?.id

    if (!userId) {
      throw new AppError('Authentication required.', 401)
    }

    const result = await mobileAuthService.revokeOtherSessions(
      userId,
      req.authSessionId
    )
    sendSuccess(res, result, 'Other mobile sessions revoked.')
  }
)

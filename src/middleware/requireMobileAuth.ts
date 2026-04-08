import { NextFunction, Request, Response } from 'express'
import { mobileAuthSessionQueries } from '../db/queries/mobileAuthSessionQueries'
import { userQueries } from '../db/queries/userQueries'
import type { MobileAuthenticatedUser } from '../types'
import { AppError } from '../utils/AppError'
import { mobileAuthService } from '../services/mobileAuthService'

declare global {
  namespace Express {
    interface Request {
      authUser?: MobileAuthenticatedUser
      authSessionId?: string
    }
  }
}

const getBearerToken = (authorizationHeader?: string): string | null => {
  if (!authorizationHeader) return null

  const [scheme, token] = authorizationHeader.split(' ')
  if (!scheme || !token || scheme.toLowerCase() !== 'bearer') return null

  return token
}

export const requireMobileAuth = async (
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const token = getBearerToken(req.headers.authorization)

    if (!token) {
      throw new AppError('Bearer access token is required.', 401)
    }

    const payload = mobileAuthService.verifyAccessToken(token)
    if (payload.sid) {
      const session = await mobileAuthSessionQueries.findActiveById(payload.sid)

      if (!session || session.user_id !== payload.sub) {
        throw new AppError('Authenticated session is no longer active.', 401)
      }

      req.authSessionId = session.id
      void mobileAuthSessionQueries.touchLastUsedById(session.id)
    }

    const user = await userQueries.findById(payload.sub)

    if (!user) {
      throw new AppError('Authenticated account was not found.', 401)
    }

    req.authUser = {
      id: user.id,
      email: user.email,
      role: user.role,
      provider: user.provider,
    }

    next()
  } catch (error) {
    next(error)
  }
}

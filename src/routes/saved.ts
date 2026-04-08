// decide-api/src/routes/saved.ts
//
//   GET    /api/v1/saved/me
//   POST   /api/v1/saved/me
//   DELETE /api/v1/saved/me/:phoneId

import { Request, Response, Router } from 'express'

import { savedPhoneQueries } from '../db/queries/savedPhoneQueries'
import { requireMobileAuth } from '../middleware/requireMobileAuth'
import { defaultLimiter } from '../middleware/rateLimiter'
import { validateBody } from '../middleware/validateRequest'
import { savedPhoneBodySchema } from '../validators/savedValidator'
import { AppError } from '../utils/AppError'
import { asyncHandler } from '../utils/asyncHandler'
import { sendSuccess } from '../utils/apiResponse'

export const savedRoutes = Router()

const getAuthenticatedUserId = (req: Request): string => {
  const userId = req.authUser?.id

  if (!userId) {
    throw new AppError('Authentication required.', 401)
  }

  return userId
}

// GET /api/v1/saved/me
savedRoutes.get(
  '/me',
  requireMobileAuth,
  asyncHandler(async (req: Request, res: Response) => {
    const userId = getAuthenticatedUserId(req)
    const saved = await savedPhoneQueries.getByUserId(userId)
    sendSuccess(res, saved)
  })
)

// POST /api/v1/saved/me  { phone_id }
savedRoutes.post(
  '/me',
  defaultLimiter,
  requireMobileAuth,
  validateBody(savedPhoneBodySchema),
  asyncHandler(async (req: Request, res: Response) => {
    const userId = getAuthenticatedUserId(req)
    const { phone_id } = req.body as { phone_id: number }

    await savedPhoneQueries.save(userId, phone_id)
    sendSuccess(res, null, 'Phone saved.', 201)
  })
)

// DELETE /api/v1/saved/me/:phoneId
savedRoutes.delete(
  '/me/:phoneId',
  defaultLimiter,
  requireMobileAuth,
  asyncHandler(async (req: Request, res: Response) => {
    const userId = getAuthenticatedUserId(req)
    const phoneId = Number.parseInt(String(req.params.phoneId), 10)

    if (!phoneId || Number.isNaN(phoneId)) {
      throw new AppError('phoneId must be a positive number.', 400)
    }

    await savedPhoneQueries.unsave(userId, phoneId)
    sendSuccess(res, null, 'Phone removed from saved.')
  })
)

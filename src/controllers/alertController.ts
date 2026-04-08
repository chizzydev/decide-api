import { NextFunction, Request, Response } from 'express'
import { alertService } from '../services/alertService'
import { sendSuccess } from '../utils/apiResponse'
import { asyncHandler } from '../utils/asyncHandler'
import { AppError } from '../utils/AppError'
import type {
  CreateAuthenticatedAlertInput,
} from '../validators/alertValidator'

const getRequiredAuthUser = (req: Request) => {
  const authUser = req.authUser

  if (!authUser) {
    throw new AppError('Authentication required.', 401)
  }

  return authUser
}

const createOwnedAlertResponse = async (
  req: Request,
  res: Response
): Promise<void> => {
  const authUser = getRequiredAuthUser(req)
  const input = req.body as CreateAuthenticatedAlertInput

  const alert = await alertService.createOwnedAlert({
    ...input,
    user_id: authUser.id,
    email: authUser.email,
  })

  sendSuccess(
    res,
    alert,
    'Price alert created. We will email you when the price drops.',
    201
  )
}

// POST /api/v1/alerts/me
export const createAuthenticatedAlert = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
    await createOwnedAlertResponse(req, res)
  }
)

// GET /api/v1/alerts/me
export const getMyAlerts = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
    const authUser = getRequiredAuthUser(req)
    const alerts = await alertService.getAlertsByUserId(authUser.id)
    sendSuccess(res, alerts)
  }
)

// DELETE /api/v1/alerts/me/:id
export const deleteAuthenticatedAlert = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
    const authUser = getRequiredAuthUser(req)
    const { id } = req.params as { id: string }
    const alertId = parseInt(id, 10)

    if (isNaN(alertId)) {
      throw new AppError('Alert ID must be a valid number.', 400)
    }

    await alertService.deleteAlertForUser(alertId, authUser.id)
    sendSuccess(res, null, 'Alert deleted successfully')
  }
)

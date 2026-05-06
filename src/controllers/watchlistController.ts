import { NextFunction, Request, Response } from 'express'
import { watchlistService } from '../services/watchlistService'
import { sendSuccess } from '../utils/apiResponse'
import { asyncHandler } from '../utils/asyncHandler'
import { AppError } from '../utils/AppError'

const getRequiredAuthUser = (req: Request) => {
  const authUser = req.authUser

  if (!authUser) {
    throw new AppError('Authentication required.', 401)
  }

  return authUser
}

export const getMyWatchlist = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
    const authUser = getRequiredAuthUser(req)
    const watchlist = await watchlistService.getByUserId(authUser.id)
    sendSuccess(res, watchlist)
  }
)

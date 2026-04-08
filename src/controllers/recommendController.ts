// decide-api/src/controllers/recommendController.ts
// Handles the POST /api/v1/recommend request.
// Request body is already validated and typed by validateBody middleware
// before this controller runs.

import { Request, Response, NextFunction } from 'express'
import { getRecommendations } from '../services/recommendService'
import { sendSuccess } from '../utils/apiResponse'
import { asyncHandler } from '../utils/asyncHandler'
import { UserPreferences } from '../types'

// POST /api/v1/recommend
export const recommend = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
    // req.body is already validated and transformed by validateBody(recommendSchema)
    const preferences = req.body as UserPreferences

    const result = await getRecommendations(preferences)

    sendSuccess(res, result)
  }
)
// decide-api/src/controllers/compareController.ts
// Handles the POST /api/v1/compare request.
// Request body is already validated and typed by validateBody middleware
// before this controller runs.

import { Request, Response, NextFunction } from 'express'
import { compareService } from '../services/compareService'
import { sendSuccess, sendError } from '../utils/apiResponse'
import { asyncHandler } from '../utils/asyncHandler'
import { CompareInput } from '../validators/compareValidator'

// POST /api/v1/compare
export const compare = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
    // req.body is already validated and transformed by validateBody(compareSchema)
    const { slug_a, slug_b, priorities } = req.body as CompareInput

    const result = await compareService.compareTwoPhones(
      slug_a,
      slug_b,
      priorities
    )

    if (!result) {
      sendError(
        res,
        'One or both phones could not be found. Please check the slugs and try again.',
        404
      )
      return
    }

    sendSuccess(res, result)
  }
)
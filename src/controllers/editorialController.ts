import { Request, Response, NextFunction } from 'express'
import { editorialService } from '../services/editorialService'
import { sendError, sendSuccess } from '../utils/apiResponse'
import { asyncHandler } from '../utils/asyncHandler'

export const getBuyNowWaitBySlug = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
    const { slug } = req.params as { slug: string }
    const result = await editorialService.getBuyNowWaitBySlug(slug)

    if (!result) {
      sendError(res, `Phone not found: ${slug}`, 404)
      return
    }

    sendSuccess(res, result)
  }
)

export const getStillWorthItBySlug = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
    const { slug } = req.params as { slug: string }
    const result = await editorialService.getStillWorthItBySlug(slug)

    if (!result) {
      sendError(res, `Phone not found: ${slug}`, 404)
      return
    }

    sendSuccess(res, result)
  }
)

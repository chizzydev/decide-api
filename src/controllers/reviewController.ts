// decide-api/src/controllers/reviewController.ts

import { Request, Response, NextFunction } from 'express'
import { reviewService }   from '../services/reviewService'
import { sendSuccess }     from '../utils/apiResponse'
import { asyncHandler }    from '../utils/asyncHandler'
import { AppError }        from '../utils/AppError'
import type {
  CreateAuthenticatedReviewInput,
} from '../validators/reviewValidator'

// GET /api/v1/reviews?phone_id=<id>
export const getReviews = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
    const phoneIdParam = req.query.phone_id
    const phone_id = parseInt(phoneIdParam as string, 10)
    if (!phone_id || isNaN(phone_id)) {
      throw new AppError('phone_id query parameter is required.', 400)
    }
    const data = await reviewService.getByPhoneId(phone_id)
    sendSuccess(res, data)
  }
)

// PATCH /api/v1/reviews/:id/status  (admin only)
export const setReviewStatus = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
    const id     = String(req.params.id)
    const status = req.body.status as string

    if (!['approved', 'pending', 'rejected'].includes(status)) {
      throw new AppError('status must be approved, pending, or rejected.', 400)
    }

    await reviewService.setStatus(id, status as 'approved' | 'pending' | 'rejected')
    sendSuccess(res, null, `Review ${status}.`)
  }
)

// POST /api/v1/reviews/:id/flag
export const flagReview = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
    const id = String(req.params.id)
    if (!id) {
      throw new AppError('Review ID is required.', 400)
    }
    await reviewService.flag(id)
    sendSuccess(res, null, 'Review flagged for moderation.')
  }
)

// GET /api/v1/reviews/me
export const getMyReviews = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
    const userId = req.authUser?.id
    if (!userId) {
      throw new AppError('Authentication required.', 401)
    }

    const data = await reviewService.getByUserId(userId)
    sendSuccess(res, data)
  }
)

// POST /api/v1/reviews/me
export const createAuthenticatedReview = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
    const userId = req.authUser?.id
    if (!userId) {
      throw new AppError('Authentication required.', 401)
    }

    const input = req.body as CreateAuthenticatedReviewInput
    const review = await reviewService.create(userId, input)
    sendSuccess(res, review, 'Review submitted successfully.', 201)
  }
)

// DELETE /api/v1/reviews/me/:id
export const deleteAuthenticatedReview = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
    const userId = req.authUser?.id
    if (!userId) {
      throw new AppError('Authentication required.', 401)
    }

    const id = String(req.params.id)
    await reviewService.deleteByIdAndUser(id, userId)
    sendSuccess(res, null, 'Review deleted.')
  }
)

export const unflagReviewByAdmin = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
    await reviewService.unflag(String(req.params.id))
    sendSuccess(res, null, 'Review unflagged.')
  }
)

export const deleteReviewByAdmin = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
    await reviewService.deleteById(String(req.params.id))
    sendSuccess(res, null, 'Review deleted.')
  }
)

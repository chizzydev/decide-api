// decide-api/src/services/reviewService.ts

import { reviewQueries }    from '../db/queries/reviewQueries'
import { AppError }         from '../utils/AppError'
import { auditLogger } from '../utils/auditLogger'
import type { CreateReviewInput } from '../validators/reviewValidator'

export const reviewService = {

  getByPhoneId: async (phone_id: number) => {
    const [reviews, { average, count }] = await Promise.all([
      reviewQueries.getByPhoneId(phone_id),
      reviewQueries.getAverageRating(phone_id),
    ])
    return { reviews, average, count }
  },

  create: async (user_id: string, input: CreateReviewInput) => {
    // One review per user per phone
    const existing = await reviewQueries.findByUserAndPhone(user_id, input.phone_id)
    if (existing) {
      throw new AppError('You have already reviewed this phone.', 409)
    }

    return reviewQueries.create(user_id, input)
  },

  getByUserId: async (user_id: string) => {
    return reviewQueries.getByUserId(user_id)
  },

  deleteByIdAndUser: async (review_id: string, user_id: string) => {
    const deleted = await reviewQueries.deleteByIdAndUser(review_id, user_id)
    if (!deleted) {
      auditLogger.warn('reviews.delete_rejected', {
        review_id,
        user_id,
        reason: 'not_found_or_not_owned',
      })
      throw new AppError('Review not found or does not belong to this account.', 404)
    }

    auditLogger.info('reviews.deleted', {
      review_id,
      user_id,
    })
  },

  flag: async (review_id: string) => {
    const flagged = await reviewQueries.flag(review_id)
    if (!flagged) {
      throw new AppError('Review not found.', 404)
    }
  },

  // Admin
  getAll:     () => reviewQueries.getAll(),
  getFlagged: () => reviewQueries.getFlagged(),
  deleteById: (review_id: string) => reviewQueries.deleteById(review_id),
  unflag:     (review_id: string) => reviewQueries.unflag(review_id),

  // Set review status — approve, pend, or reject
  setStatus: async (review_id: string, status: 'approved' | 'pending' | 'rejected') => {
    const updated = await reviewQueries.setStatus(review_id, status)
    if (!updated) {
      throw new AppError('Review not found.', 404)
    }
  },
}

// decide-api/src/validators/reviewValidator.ts

import { z } from 'zod'

export const createReviewSchema = z.object({
  user_id: z
    .string({ required_error: 'user_id is required' })
    .uuid('Invalid user ID'),

  phone_id: z
    .union([z.number(), z.string()])
    .transform((val) => parseInt(String(val), 10))
    .refine((val) => !isNaN(val) && val > 0, { message: 'phone_id must be a positive number' }),

  rating: z
    .number({ required_error: 'Rating is required' })
    .int()
    .min(1, 'Rating must be at least 1')
    .max(5, 'Rating must be at most 5'),

  title: z
    .string()
    .max(100, 'Title must be under 100 characters')
    .optional(),

  comment: z
    .string({ required_error: 'Comment is required' })
    .min(20, 'Comment must be at least 20 characters')
    .max(2000, 'Comment must be under 2000 characters'),

  pros: z
    .string()
    .max(500, 'Pros must be under 500 characters')
    .optional(),

  cons: z
    .string()
    .max(500, 'Cons must be under 500 characters')
    .optional(),
})

export const createAuthenticatedReviewSchema = createReviewSchema.omit({
  user_id: true,
})

export const flagReviewSchema = z.object({
  review_id: z.string().uuid('Invalid review ID'),
})

// Full validated body including user_id (used in controller)
export type CreateReviewBody = z.infer<typeof createReviewSchema>

// Review data without user_id (passed to service and stored in DB)
export type CreateReviewInput = Omit<CreateReviewBody, 'user_id'>
export type CreateAuthenticatedReviewInput = z.infer<typeof createAuthenticatedReviewSchema>

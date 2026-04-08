// decide-api/src/validators/recommendValidator.ts
// Validates the POST /api/v1/recommend request body.
// Every field the recommendation engine depends on must be
// present and within the correct range before touching the database.

import { z } from 'zod'

export const recommendSchema = z.object({
  os_type: z.enum(['android', 'ios'], {
    errorMap: () => ({ message: 'os_type must be either android or ios' }),
  }),

  brand_preference: z.enum(
    ['samsung', 'tecno', 'infinix', 'xiaomi', 'google', 'oneplus', 'itel', 'realme', 'apple', 'any'],
    {
      errorMap: () => ({
        message:
          'brand_preference must be a supported brand slug or "any"',
      }),
    }
  ),

  // Budget in Naira — minimum ₦30,000, maximum ₦10,000,000
  // The maximum is a sanity cap, not a business rule.
  budget_max: z
    .number({
      required_error: 'budget_max is required',
      invalid_type_error: 'budget_max must be a number',
    })
    .min(30000, 'budget_max must be at least ₦30,000')
    .max(10000000, 'budget_max must be a realistic amount'),

  usage_type: z.enum(
    ['social', 'gaming', 'photo', 'work', 'student', 'flex'],
    {
      errorMap: () => ({
        message:
          'usage_type must be one of: social, gaming, photo, work, student, flex',
      }),
    }
  ),

  priorities: z.object(
    {
      battery: z
        .number()
        .min(1, 'battery priority must be between 1 and 10')
        .max(10, 'battery priority must be between 1 and 10'),

      camera: z
        .number()
        .min(1, 'camera priority must be between 1 and 10')
        .max(10, 'camera priority must be between 1 and 10'),

      performance: z
        .number()
        .min(1, 'performance priority must be between 1 and 10')
        .max(10, 'performance priority must be between 1 and 10'),

      build: z
        .number()
        .min(1, 'build priority must be between 1 and 10')
        .max(10, 'build priority must be between 1 and 10'),
    },
    {
      required_error: 'priorities object is required',
      invalid_type_error: 'priorities must be an object',
    }
  ),
})

export type RecommendInput = z.infer<typeof recommendSchema>
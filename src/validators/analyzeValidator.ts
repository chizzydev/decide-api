// decide-api/src/validators/analyzeValidator.ts

import { z } from 'zod'

export const analyzeSchema = z.object({
  phone_slug: z.string({
    required_error: 'phone_slug is required',
    invalid_type_error: 'phone_slug must be a string',
  }).min(1, 'phone_slug cannot be empty'),

  // Optional — if omitted, the analyzer evaluates fit without budget pressure
  budget: z
    .number({
      invalid_type_error: 'budget must be a number',
    })
    .min(30000, 'budget must be at least ₦30,000')
    .max(10000000, 'budget must be a realistic amount')
    .optional(),

  usage_type: z.enum(
    ['general', 'social', 'gaming', 'photo', 'work', 'student', 'flex'],
    {
      errorMap: () => ({
        message:
          'usage_type must be one of: general, social, gaming, photo, work, student, flex',
      }),
    }
  ),

  priorities: z.object({
    battery: z.number().min(1).max(10),
    camera: z.number().min(1).max(10),
    performance: z.number().min(1).max(10),
    build: z.number().min(1).max(10),
  }).optional(),
})

export type AnalyzeInput = z.infer<typeof analyzeSchema>
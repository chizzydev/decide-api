// decide-api/src/validators/recommendValidator.ts
// Validates the POST /api/v1/recommend request body.
// Keep this aligned with the scorer so guided and AI-agent recommendations
// use the same priority scale and budget semantics.

import { z } from 'zod'

const prioritySchema = z
  .number()
  .min(1, 'priority must be between 1 and 12')
  .max(12, 'priority must be between 1 and 12')

export const recommendSchema = z
  .object({
    os_type: z.enum(['android', 'ios', 'any'], {
      errorMap: () => ({ message: 'os_type must be android, ios, or any' }),
    }),

    brand_preference: z
      .string({
        required_error: 'brand_preference is required',
        invalid_type_error: 'brand_preference must be a brand slug or "any"',
      })
      .trim()
      .toLowerCase()
      .regex(
        /^[a-z0-9-]+$/,
        'brand_preference must be a valid brand slug or "any"'
      ),

    // Budget in Naira. Minimum NGN 30,000, maximum NGN 10,000,000.
    // The maximum is a sanity cap, not a business rule.
    budget_max: z
      .number({
        required_error: 'budget_max is required',
        invalid_type_error: 'budget_max must be a number',
      })
      .min(30000, 'budget_max must be at least NGN 30,000')
      .max(10000000, 'budget_max must be a realistic amount'),

    budget_min: z.number().min(30000).max(10000000).optional(),

    min_ram_gb: z.number().int().min(1).max(32).optional(),

    requested_brand_name: z.string().trim().min(1).max(80).optional(),

    usage_type: z.enum(
      ['general', 'social', 'gaming', 'photo', 'work', 'student', 'flex'],
      {
        errorMap: () => ({
          message:
            'usage_type must be one of: general, social, gaming, photo, work, student, flex',
        }),
      }
    ),

    priorities: z.object(
      {
        battery: prioritySchema,
        camera: prioritySchema,
        performance: prioritySchema,
        build: prioritySchema,
      },
      {
        required_error: 'priorities object is required',
        invalid_type_error: 'priorities must be an object',
      }
    ),

    ranking_mode: z
      .enum(['best', 'balanced', 'value', 'premium'])
      .default('balanced'),

    is_generic: z.boolean().optional(),
    is_approximate: z.boolean().optional(),
    target_budget: z.number().min(30000).max(10000000).optional(),
  })
  .refine(
    (value) =>
      value.budget_min == null || value.budget_min <= value.budget_max,
    {
      message: 'budget_min must not exceed budget_max',
      path: ['budget_min'],
    }
  )

export type RecommendInput = z.infer<typeof recommendSchema>

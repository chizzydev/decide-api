// decide-api/src/validators/compareValidator.ts
// Validates the POST /api/v1/compare request body.
// Priorities are optional — only provided when the user
// comes directly from the assistant flow.

import { z } from 'zod'

// Reusable priority weight schema.
// Defined once here to keep the priorities shape consistent
// across both the recommend and compare validators.
const priorityWeightsSchema = z.object({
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
})

export const compareSchema = z.object({
  slug_a: z
    .string({
      required_error: 'slug_a is required',
      invalid_type_error: 'slug_a must be a string',
    })
    .min(1, 'slug_a cannot be empty')
    .trim(),

  slug_b: z
    .string({
      required_error: 'slug_b is required',
      invalid_type_error: 'slug_b must be a string',
    })
    .min(1, 'slug_b cannot be empty')
    .trim(),

  // Optional — provided when the user comes from the assistant flow.
  // When present, the comparison table highlights rows relevant
  // to the user's stated priorities.
  priorities: priorityWeightsSchema.optional(),

  left_variant_id: z
    .number({
      invalid_type_error: 'left_variant_id must be a number',
    })
    .int('left_variant_id must be a whole number')
    .positive('left_variant_id must be positive')
    .optional(),

  right_variant_id: z
    .number({
      invalid_type_error: 'right_variant_id must be a number',
    })
    .int('right_variant_id must be a whole number')
    .positive('right_variant_id must be positive')
    .optional(),
})

  // Prevent comparing a phone against itself
  .refine((data) => data.slug_a !== data.slug_b, {
    message: 'slug_a and slug_b must be different phones',
    path: ['slug_b'],
  })

export type CompareInput = z.infer<typeof compareSchema>

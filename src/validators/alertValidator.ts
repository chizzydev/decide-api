// decide-api/src/validators/alertValidator.ts
// Validates POST /api/v1/alerts and DELETE /api/v1/alerts/:id request data.

import { z } from 'zod'

export const createAlertSchema = z.object({
  phone_id: z
    .coerce.number({
      required_error: 'phone_id is required',
      invalid_type_error: 'phone_id must be a number',
    })
    .int('phone_id must be an integer')
    .positive('phone_id must be a positive number'),

  variant_id: z
    .coerce.number({
      invalid_type_error: 'variant_id must be a number',
    })
    .int('variant_id must be an integer')
    .positive('variant_id must be a positive number')
    .optional(),

  email: z
    .string({
      required_error: 'email is required',
      invalid_type_error: 'email must be a string',
    })
    .email('A valid email address is required')
    .toLowerCase()
    .trim(),

  // Target price in Naira - must be a realistic phone price
  target_price: z
    .coerce.number({
      required_error: 'target_price is required',
      invalid_type_error: 'target_price must be a number',
    })
    .int('target_price must be a whole number - no kobo')
    .min(10000, 'target_price must be at least NGN 10,000')
    .max(10000000, 'target_price must be a realistic amount'),

  // Optional - omit for trusted Jumia/Slot alerts; choose jiji for marketplace alerts.
  store: z
    .enum(['jumia', 'slot', 'jiji'], {
      errorMap: () => ({
        message: 'store must be one of: jumia, slot, jiji',
      }),
    })
    .optional(),

  nearby_deals_enabled: z.coerce.boolean().optional(),

  marketplace_alerts_enabled: z.coerce.boolean().optional(),

  max_above_target_percent: z
    .coerce.number({
      invalid_type_error: 'max_above_target_percent must be a number',
    })
    .int('max_above_target_percent must be a whole number')
    .min(0, 'max_above_target_percent cannot be below 0')
    .max(25, 'max_above_target_percent cannot exceed 25')
    .optional(),
})

export const createAuthenticatedAlertSchema = createAlertSchema.omit({
  email: true,
})

// Used to validate the email query param on GET /api/v1/alerts?email=
export const getAlertsSchema = z.object({
  email: z
    .string({
      required_error: 'email query parameter is required',
    })
    .email('A valid email address is required')
    .toLowerCase()
    .trim(),
})

// Used to validate the body on DELETE /api/v1/alerts/:id
export const deleteAlertSchema = z.object({
  email: z
    .string({
      required_error: 'email is required to delete an alert',
    })
    .email('A valid email address is required')
    .toLowerCase()
    .trim(),
})

export type CreateAlertInput = z.infer<typeof createAlertSchema>
export type CreateAuthenticatedAlertInput = z.infer<
  typeof createAuthenticatedAlertSchema
>
export type GetAlertsInput = z.infer<typeof getAlertsSchema>
export type DeleteAlertInput = z.infer<typeof deleteAlertSchema>

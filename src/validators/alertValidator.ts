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

  email: z
    .string({
      required_error: 'email is required',
      invalid_type_error: 'email must be a string',
    })
    .email('A valid email address is required')
    .toLowerCase()
    .trim(),

  // Target price in Naira — must be a realistic phone price
  target_price: z
    .coerce.number({
      required_error: 'target_price is required',
      invalid_type_error: 'target_price must be a number',
    })
    .int('target_price must be a whole number — no kobo')
    .min(10000, 'target_price must be at least ₦10,000')
    .max(10000000, 'target_price must be a realistic amount'),

  // Optional — omit to alert on any store
  store: z
    .enum(['jumia', 'konga', 'slot'], {
      errorMap: () => ({
        message: 'store must be one of: jumia, konga, slot',
      }),
    })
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

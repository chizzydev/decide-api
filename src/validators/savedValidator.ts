import { z } from 'zod'

export const savedPhoneBodySchema = z.object({
  phone_id: z
    .union([z.number(), z.string()])
    .transform((value) => parseInt(String(value), 10))
    .refine((value) => !Number.isNaN(value) && value > 0, {
      message: 'phone_id must be a positive number',
    }),
})

export type SavedPhoneBodyInput = z.infer<typeof savedPhoneBodySchema>

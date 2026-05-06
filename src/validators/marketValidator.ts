import { z } from 'zod'

const marketStoreSchema = z.enum(['jumia', 'slot'], {
  errorMap: () => ({
    message: 'store must be one of: jumia, slot',
  }),
})

export const priceHistoryQuerySchema = z.object({
  days: z
    .union([z.string(), z.number()])
    .optional()
    .transform((value) => {
      if (value === undefined || value === '') return 90
      return Number(value)
    })
    .refine((value) => Number.isFinite(value) && value >= 7 && value <= 365, {
      message: 'days must be between 7 and 365',
    }),
  store: marketStoreSchema.optional(),
  variant_id: z
    .union([z.string(), z.number()])
    .optional()
    .transform((value) => {
      if (value === undefined || value === '') return undefined
      return Number(value)
    })
    .refine(
      (value) =>
        value === undefined ||
        (Number.isInteger(value) && value > 0),
      {
        message: 'variant_id must be a positive integer',
      }
    ),
})

export const priceDropRadarQuerySchema = z.object({
  limit: z
    .union([z.string(), z.number()])
    .optional()
    .transform((value) => {
      if (value === undefined || value === '') return 12
      return Number(value)
    })
    .refine((value) => Number.isFinite(value) && value >= 1 && value <= 50, {
      message: 'limit must be between 1 and 50',
    }),
  os_type: z.enum(['android', 'ios']).optional(),
  brand_slug: z
    .string()
    .trim()
    .min(1, 'brand_slug cannot be empty')
    .optional(),
  max_price: z
    .union([z.string(), z.number()])
    .optional()
    .transform((value) => {
      if (value === undefined || value === '') return undefined
      return Number(value)
    })
    .refine(
      (value) =>
        value === undefined ||
        (Number.isFinite(value) && value >= 30000 && value <= 10000000),
      {
        message: 'max_price must be between NGN 30,000 and NGN 10,000,000',
      }
    ),
  min_drop_ngn: z
    .union([z.string(), z.number()])
    .optional()
    .transform((value) => {
      if (value === undefined || value === '') return 5000
      return Number(value)
    })
    .refine(
      (value) => Number.isFinite(value) && value >= 0 && value <= 10000000,
      {
        message: 'min_drop_ngn must be between NGN 0 and NGN 10,000,000',
      }
    ),
})

export const marketplaceLeadsQuerySchema = z.object({
  limit: z
    .union([z.string(), z.number()])
    .optional()
    .transform((value) => {
      if (value === undefined || value === '') return 12
      return Number(value)
    })
    .refine((value) => Number.isFinite(value) && value >= 1 && value <= 50, {
      message: 'limit must be between 1 and 50',
    }),
})

export type PriceHistoryQuery = z.infer<typeof priceHistoryQuerySchema>
export type PriceDropRadarQuery = z.infer<typeof priceDropRadarQuerySchema>
export type MarketplaceLeadsQuery = z.infer<typeof marketplaceLeadsQuerySchema>

// decide-api/src/validators/authValidator.ts

import { z } from 'zod'

export const registerSchema = z.object({
  email: z
    .string({ required_error: 'Email is required' })
    .email('A valid email address is required')
    .toLowerCase()
    .trim(),

  password: z
    .string({ required_error: 'Password is required' })
    .min(8, 'Password must be at least 8 characters'),

  display_name: z
    .string()
    .min(2, 'Display name must be at least 2 characters')
    .max(50, 'Display name must be under 50 characters')
    .optional(),
})

export const forgotPasswordSchema = z.object({
  email: z
    .string({ required_error: 'Email is required' })
    .email('A valid email address is required')
    .toLowerCase()
    .trim(),
})

export const resendVerificationSchema = z.object({
  email: z
    .string({ required_error: 'Email is required' })
    .email('A valid email address is required')
    .toLowerCase()
    .trim(),
})

export const verifyEmailSchema = z.object({
  token: z
    .string({ required_error: 'Token is required' })
    .min(1, 'Token is required'),
})

export const loginSchema = z.object({
  email: z
    .string({ required_error: 'Email is required' })
    .email('A valid email address is required')
    .toLowerCase()
    .trim(),

  password: z
    .string({ required_error: 'Password is required' })
    .min(1, 'Password is required'),
})

export const resetPasswordSchema = z.object({
  token: z
    .string({ required_error: 'Token is required' })
    .min(1),

  password: z
    .string({ required_error: 'Password is required' })
    .min(8, 'Password must be at least 8 characters'),
})

export const mobileRefreshSchema = z.object({
  refresh_token: z
    .string({ required_error: 'refresh_token is required' })
    .min(1, 'refresh_token is required'),
})

export const googleAuthSchema = z.object({
  id_token: z
    .string({ required_error: 'id_token is required' })
    .min(1, 'id_token is required'),
})

export const updateProfileSchema = z.object({
  display_name: z
    .string({ required_error: 'display_name is required' })
    .min(2, 'Display name must be at least 2 characters')
    .max(50, 'Display name must be under 50 characters'),
})

export const changePasswordSchema = z.object({
  current_password: z
    .string({ required_error: 'Current password is required' })
    .min(1, 'Current password is required'),

  new_password: z
    .string({ required_error: 'New password is required' })
    .min(8, 'New password must be at least 8 characters'),
})

export const deleteAccountSchema = z.object({
  confirmation_text: z
    .string({ required_error: 'confirmation_text is required' })
    .trim()
    .refine((value) => value.toUpperCase() === 'DELETE', {
      message: 'Type DELETE to confirm account deletion.',
    }),

  current_password: z
    .string()
    .min(1, 'Current password is required')
    .optional(),

  google_id_token: z
    .string()
    .min(1, 'google_id_token is required')
    .optional(),
})

export type RegisterInput       = z.infer<typeof registerSchema>
export type LoginInput          = z.infer<typeof loginSchema>
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>
export type ResendVerificationInput = z.infer<typeof resendVerificationSchema>
export type VerifyEmailInput    = z.infer<typeof verifyEmailSchema>
export type ResetPasswordInput  = z.infer<typeof resetPasswordSchema>
export type MobileRefreshInput  = z.infer<typeof mobileRefreshSchema>
export type GoogleAuthInput     = z.infer<typeof googleAuthSchema>
export type UpdateProfileInput  = z.infer<typeof updateProfileSchema>
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>
export type DeleteAccountInput  = z.infer<typeof deleteAccountSchema>

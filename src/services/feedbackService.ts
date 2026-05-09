import { z } from 'zod'
import {
  feedbackQueries,
  type CreateFeedbackInput,
  type FeedbackSubmission,
} from '../db/queries/feedbackQueries'
import { emailService } from './emailService'
import { env } from '../config/env'
import { AppError } from '../utils/AppError'

const feedbackSchema = z.object({
  category: z
    .enum([
      'general',
      'wrong_price',
      'bad_recommendation',
      'missing_phone',
      'app_issue',
      'payment_alert_pro',
      'other',
    ])
    .default('general'),
  message: z.string().trim().min(10).max(3000),
  contact: z.string().trim().max(200).optional().nullable(),
  user_email: z.string().trim().email().optional().nullable(),
  page_url: z.string().trim().max(1000).optional().nullable(),
  source: z.string().trim().max(40).optional().nullable(),
  metadata: z.record(z.string(), z.unknown()).optional(),
})

const cleanOptional = (value: string | null | undefined) => {
  const trimmed = value?.trim()
  return trimmed ? trimmed : null
}

export const feedbackService = {
  create: async (
    rawInput: unknown,
    requestContext: {
      userAgent?: string
      ip?: string
    } = {}
  ): Promise<FeedbackSubmission> => {
    const parsed = feedbackSchema.safeParse(rawInput)

    if (!parsed.success) {
      throw new AppError('Please write at least 10 characters of feedback.', 400)
    }

    const input = parsed.data
    const submissionInput: CreateFeedbackInput = {
      category: input.category,
      message: input.message,
      contact: cleanOptional(input.contact),
      user_email: cleanOptional(input.user_email),
      page_url: cleanOptional(input.page_url),
      user_agent: requestContext.userAgent ?? null,
      source: cleanOptional(input.source) ?? 'web',
      metadata: {
        ...(input.metadata ?? {}),
        ip: requestContext.ip ?? null,
      },
    }

    const submission = await feedbackQueries.create(submissionInput)

    try {
      await emailService.sendFeedbackSubmission({
        to: env.SUPPORT_INBOX_FORWARD_TO,
        submission,
        userAgent: requestContext.userAgent ?? null,
      })
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unknown feedback email error'
      console.warn(`[feedback] stored but email notification failed: ${message}`)
    }

    return submission
  },
}

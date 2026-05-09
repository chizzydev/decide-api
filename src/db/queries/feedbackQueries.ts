import pool from '../../config/db'

export type FeedbackCategory =
  | 'general'
  | 'wrong_price'
  | 'bad_recommendation'
  | 'missing_phone'
  | 'app_issue'
  | 'payment_alert_pro'
  | 'other'

export interface CreateFeedbackInput {
  category: FeedbackCategory
  message: string
  contact?: string | null
  user_email?: string | null
  page_url?: string | null
  user_agent?: string | null
  source?: string | null
  metadata?: Record<string, unknown>
}

export interface FeedbackSubmission {
  id: string
  category: FeedbackCategory
  message: string
  contact: string | null
  user_email: string | null
  page_url: string | null
  source: string
  status: string
  created_at: string
}

export const feedbackQueries = {
  create: async (input: CreateFeedbackInput): Promise<FeedbackSubmission> => {
    const result = await pool.query<FeedbackSubmission>(
      `INSERT INTO feedback_submissions (
         category,
         message,
         contact,
         user_email,
         page_url,
         user_agent,
         source,
         metadata
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb)
       RETURNING
         id,
         category,
         message,
         contact,
         user_email,
         page_url,
         source,
         status,
         created_at`,
      [
        input.category,
        input.message,
        input.contact ?? null,
        input.user_email ?? null,
        input.page_url ?? null,
        input.user_agent ?? null,
        input.source ?? 'web',
        JSON.stringify(input.metadata ?? {}),
      ]
    )

    return result.rows[0]
  },
}

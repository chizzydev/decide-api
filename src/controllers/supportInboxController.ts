import { Request, Response } from 'express'
import { env } from '../config/env'
import { emailService } from '../services/emailService'
import { sendSuccess } from '../utils/apiResponse'
import { AppError } from '../utils/AppError'

interface ResendInboundEmailData {
  email_id?: string
  from?: string
  to?: string | string[]
  subject?: string
  text?: string
  html?: string
}

interface ResendInboundPayload {
  type?: string
  data?: ResendInboundEmailData
}

const normalizeToList = (value: string | string[] | undefined): string[] => {
  if (!value) return []

  if (Array.isArray(value)) {
    return value.map((entry) => entry.trim()).filter(Boolean)
  }

  return value
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean)
}

export const handleSupportInboxWebhook = async (
  req: Request,
  res: Response
): Promise<void> => {
  if (!env.SUPPORT_INBOUND_WEBHOOK_KEY) {
    throw new AppError(
      'Support inbound webhook is not configured. Add SUPPORT_INBOUND_WEBHOOK_KEY.',
      503
    )
  }

  const key =
    typeof req.query.key === 'string' ? req.query.key.trim() : ''

  if (key !== env.SUPPORT_INBOUND_WEBHOOK_KEY) {
    throw new AppError('Unauthorized webhook key.', 401)
  }

  const payload = (req.body ?? {}) as ResendInboundPayload
  const inbound = payload.data ?? {}
  const receivedEmail = inbound.email_id
    ? await emailService.getReceivedEmailContent(inbound.email_id)
    : null

  const originalFrom = (receivedEmail?.from ?? inbound.from ?? '').trim()
  const recipients = normalizeToList(receivedEmail?.to ?? inbound.to)
  const subject = (receivedEmail?.subject ?? inbound.subject ?? '').trim() || '(No subject)'
  const textBody = (receivedEmail?.text ?? inbound.text ?? '').trim()
  const htmlBody =
    typeof receivedEmail?.html === 'string'
      ? receivedEmail.html
      : typeof inbound.html === 'string'
        ? inbound.html
        : null

  if (!originalFrom) {
    throw new AppError('Inbound email payload is missing from.', 400)
  }

  if (recipients.length === 0) {
    throw new AppError('Inbound email payload is missing recipients.', 400)
  }

  const allowedRecipient = env.SUPPORT_INBOX_ALLOWED_TO
  const targetMatched = recipients.some(
    (recipient) => recipient.toLowerCase() === allowedRecipient
  )

  if (!targetMatched) {
    sendSuccess(
      res,
      {
        forwarded: false,
        reason: 'recipient_not_allowed',
        allowed_recipient: allowedRecipient,
      },
      'Inbound email ignored because recipient is not in the allowed list.'
    )
    return
  }

  await emailService.forwardSupportInboxMessage({
    forwardTo: env.SUPPORT_INBOX_FORWARD_TO,
    originalFrom,
    originalTo: recipients.join(', '),
    subject,
    textBody,
    htmlBody,
  })

  sendSuccess(
    res,
    {
      forwarded: true,
      forward_to: env.SUPPORT_INBOX_FORWARD_TO,
      recipient: allowedRecipient,
    },
    'Support inbox email forwarded.'
  )
}

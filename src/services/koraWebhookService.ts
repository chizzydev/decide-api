import crypto from 'crypto'
import { env } from '../config/env'
import { AppError } from '../utils/AppError'

export interface KoraWebhookPayload {
  event?: string
  data?: {
    amount?: number | string
    currency?: string
    status?: string
    reference?: string
    payment_reference?: string
    [key: string]: unknown
  }
}

const getWebhookSecret = (): string => {
  const secret = env.KORA_WEBHOOK_SECRET ?? env.KORA_SECRET_KEY

  if (!secret) {
    throw new AppError(
      'Kora webhook is not configured yet. Add KORA_SECRET_KEY on the API server.',
      503
    )
  }

  return secret
}

const normalizeSignature = (signature: string): string =>
  signature.trim().replace(/^sha256=/i, '').toLowerCase()

export const createKoraWebhookSignature = (data: unknown, secret: string): string =>
  crypto
    .createHmac('sha256', secret)
    .update(JSON.stringify(data))
    .digest('hex')

export const verifyKoraWebhookSignature = (
  payload: KoraWebhookPayload,
  receivedSignature: string | string[] | undefined
): boolean => {
  const signature = Array.isArray(receivedSignature)
    ? receivedSignature[0]
    : receivedSignature

  if (!signature || !payload.data) {
    return false
  }

  const expected = createKoraWebhookSignature(payload.data, getWebhookSecret())
  const received = normalizeSignature(signature)

  if (!/^[a-f0-9]{64}$/.test(received)) {
    return false
  }

  const expectedBuffer = Buffer.from(expected, 'hex')
  const receivedBuffer = Buffer.from(received, 'hex')

  return (
    expectedBuffer.length === receivedBuffer.length &&
    crypto.timingSafeEqual(expectedBuffer, receivedBuffer)
  )
}

export const parseKoraWebhookPayload = (payload: unknown): KoraWebhookPayload => {
  if (!payload || typeof payload !== 'object') {
    throw new AppError('Invalid Kora webhook payload.', 400)
  }

  const candidate = payload as KoraWebhookPayload

  if (!candidate.data || typeof candidate.data !== 'object') {
    throw new AppError('Invalid Kora webhook payload data.', 400)
  }

  return candidate
}

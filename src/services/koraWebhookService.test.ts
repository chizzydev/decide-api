import 'dotenv/config'
import crypto from 'crypto'
import { describe, expect, it } from 'vitest'
import {
  createKoraWebhookSignature,
  verifyKoraWebhookSignature,
  type KoraWebhookPayload,
} from './koraWebhookService'

const secret = process.env.KORA_WEBHOOK_SECRET || process.env.KORA_SECRET_KEY || 'sk_test_unit'

describe('koraWebhookService', () => {
  it('validates the Kora signature over JSON.stringify(payload.data)', () => {
    const payload: KoraWebhookPayload = {
      event: 'charge.success',
      data: {
        fee: 10,
        amount: 500,
        status: 'success',
        currency: 'NGN',
        reference: 'decide_alert_test_ref',
      },
    }

    const signature = createKoraWebhookSignature(payload.data, secret)

    expect(verifyKoraWebhookSignature(payload, signature)).toBe(true)
  })

  it('rejects modified payload data with the original signature', () => {
    const payload: KoraWebhookPayload = {
      event: 'charge.success',
      data: {
        amount: 500,
        status: 'success',
        currency: 'NGN',
        reference: 'decide_alert_test_ref',
      },
    }
    const signature = createKoraWebhookSignature(payload.data, secret)

    expect(
      verifyKoraWebhookSignature(
        {
          ...payload,
          data: {
            ...payload.data,
            amount: 5000,
          },
        },
        signature
      )
    ).toBe(false)
  })

  it('rejects malformed signatures before constant-time comparison', () => {
    const payload: KoraWebhookPayload = {
      event: 'charge.success',
      data: {
        amount: 500,
        status: 'success',
        currency: 'NGN',
        reference: 'decide_alert_test_ref',
      },
    }

    expect(verifyKoraWebhookSignature(payload, 'not-a-hex-signature')).toBe(false)
  })

  it('matches Kora documented HMAC-SHA256 calculation', () => {
    const data = {
      amount: 500,
      status: 'success',
      currency: 'NGN',
      reference: 'decide_alert_test_ref',
    }
    const expected = crypto
      .createHmac('sha256', secret)
      .update(JSON.stringify(data))
      .digest('hex')

    expect(createKoraWebhookSignature(data, secret)).toBe(expected)
  })
})

import express from 'express'
import request from 'supertest'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { handleSupportInboxWebhook } from './supportInboxController'
import { errorHandler } from '../middleware/errorHandler'

const resend = vi.hoisted(() => ({ get: vi.fn(), send: vi.fn() }))
vi.mock('resend', () => ({
  Resend: class {
    emails = { receiving: { get: resend.get }, send: resend.send }
  },
}))
vi.mock('../config/env', () => ({
  env: {
    NODE_ENV: 'production',
    RESEND_API_KEY: 'test-only',
    EMAIL_FROM: 'Decide <support@example.com>',
    SUPPORT_INBOUND_WEBHOOK_KEY: 'test-secret',
    SUPPORT_INBOX_ALLOWED_TO: 'support@example.com',
    SUPPORT_INBOX_FORWARD_TO: 'owner@example.com',
  },
}))

const app = express()
app.use(express.json())
app.post('/resend', handleSupportInboxWebhook)
app.use(errorHandler)
const event = { type: 'email.received', data: { email_id: 'received-email-1' } }

beforeEach(() => {
  resend.get.mockReset().mockResolvedValue({ data: {
    from: 'sender@example.com', to: ['support@example.com'], subject: 'Help', text: 'Question',
  }, error: null })
  resend.send.mockReset().mockResolvedValue({ data: { id: 'forwarded-email' }, error: null })
})

describe('support inbox webhook', () => {
  it('rejects invalid keys before reading or sending mail', async () => {
    const result = await request(app).post('/resend?key=wrong').send(event)
    expect(result.status).toBe(401)
    expect(resend.get).not.toHaveBeenCalled()
    expect(resend.send).not.toHaveBeenCalled()
  })

  it('acknowledges unrelated events without fetching an inbound email', async () => {
    const result = await request(app).post('/resend?key=test-secret')
      .send({ ...event, type: 'email.delivered' })
    expect(result.status).toBe(200)
    expect(result.body.data.reason).toBe('event_not_supported')
    expect(resend.get).not.toHaveBeenCalled()
    expect(resend.send).not.toHaveBeenCalled()
  })

  it('requires an email ID for received events', async () => {
    const result = await request(app).post('/resend?key=test-secret')
      .send({ type: 'email.received', data: {} })
    expect(result.status).toBe(400)
    expect(resend.get).not.toHaveBeenCalled()
  })

  it('uses a stable provider idempotency key when the same delivery is retried', async () => {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const result = await request(app).post('/resend?key=test-secret').send(event)
      expect(result.status).toBe(200)
      expect(result.body.data.forwarded).toBe(true)
    }
    expect(resend.send).toHaveBeenCalledTimes(2)
    for (const [, options] of resend.send.mock.calls) {
      expect(options).toEqual({ idempotencyKey: 'support-forward/received-email-1' })
    }
    expect(resend.send.mock.calls[0][0]).toEqual(expect.objectContaining({
      to: 'owner@example.com', replyTo: 'sender@example.com', subject: '[Decide Support Inbox] Help',
    }))
  })

  it('does not forward mail for other recipients', async () => {
    resend.get.mockResolvedValueOnce({ data: { from: 'sender@example.com', to: ['other@example.com'] } })
    const result = await request(app).post('/resend?key=test-secret').send(event)
    expect(result.status).toBe(200)
    expect(result.body.data.forwarded).toBe(false)
    expect(resend.send).not.toHaveBeenCalled()
  })

  it.each(['read', 'send'])('returns failure when provider %s fails, allowing delivery retry', async (stage) => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      if (stage === 'read') resend.get.mockResolvedValueOnce({ error: { message: 'API key is invalid' } })
      else resend.send.mockResolvedValueOnce({ error: { message: 'Provider unavailable' } })
      const result = await request(app).post('/resend?key=test-secret').send(event)
      expect(result.status).toBe(500)
      expect(result.body.success).toBe(false)
      if (stage === 'read') expect(resend.send).not.toHaveBeenCalled()
    } finally {
      log.mockRestore()
    }
  })
})

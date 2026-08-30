import express from 'express'
import request from 'supertest'
import * as Sentry from '@sentry/node'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { databaseErrorContext } from './databaseErrorContext'
import { errorHandler } from './errorHandler'

vi.mock('../config/db', () => ({
  getDatabasePoolSnapshot: () => ({ max: 5, total: 5, idle: 0, waiting: 7 }),
}))
vi.mock('../config/env', () => ({ env: { NODE_ENV: 'production' } }))
vi.mock('@sentry/node', () => ({ setContext: vi.fn() }))

afterEach(() => {
  vi.restoreAllMocks()
  vi.clearAllMocks()
})

const failingApp = (message: string) => {
  const app = express()
  app.get('/phones/:slug', (_req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=600')
    throw new Error(message)
  })
  app.use(databaseErrorContext)
  app.use(errorHandler)
  return app
}

describe('database failure diagnostics', () => {
  it.each([
    'timeout exceeded when trying to connect',
    'Connection terminated due to connection timeout',
    'Query read timeout',
  ])('reports %s without caching the failed response', async (message) => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const result = await request(failingApp(message)).get('/phones/pixel-9a?key=private-value')
    expect(result.status).toBe(503)
    expect(result.headers['cache-control']).toBe('no-store')
    expect(result.headers['retry-after']).toBe('5')
    expect(result.body.message).not.toContain(message)
    expect(Sentry.setContext).toHaveBeenCalledWith('database_pool', {
      max: 5, total: 5, idle: 0, waiting: 7,
    })
    expect(JSON.stringify(log.mock.calls)).not.toContain('private-value')
  })

  it('keeps unrelated failures as errors instead of treating them as DB timeouts', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const result = await request(failingApp('Resend API key is invalid')).get('/phones/pixel-9a')
    expect(result.status).toBe(500)
    expect(result.headers['cache-control']).toBe('no-store')
    expect(result.headers['retry-after']).toBeUndefined()
    expect(Sentry.setContext).not.toHaveBeenCalled()
  })
})

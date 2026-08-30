import { beforeEach, describe, expect, it, vi } from 'vitest'
import pool from '../../config/db'
import { phoneQueries } from './phoneQueries'
import { priceQueries } from './priceQueries'

vi.mock('../../config/db', () => ({ default: { query: vi.fn() } }))
vi.mock('../../config/env', () => ({
  env: { DATABASE_PUBLIC_READ_TIMEOUT_MS: 8000 },
}))

const query = vi.mocked(pool.query)

beforeEach(() => query.mockReset())

describe('overlapping public database reads', () => {
  it('loads the four phone detail queries once for concurrent callers', async () => {
    const scrapedAt = new Date('2026-08-26T10:00:00Z')
    query
      .mockResolvedValueOnce({ rows: [{ id: 1, slug: 'pixel-9a', name: 'Pixel 9a' }] } as never)
      .mockResolvedValueOnce({ rows: [{ price_ngn: 500000, scraped_at: scrapedAt }] } as never)
      .mockResolvedValueOnce({ rows: [] } as never)
      .mockResolvedValueOnce({ rows: [{ tag: 'camera' }] } as never)

    const phones = await Promise.all(
      Array.from({ length: 6 }, () => phoneQueries.findBySlug('pixel-9a'))
    )

    expect(query).toHaveBeenCalledTimes(4)
    expect(phones[0]?.tags).toEqual(['camera'])
    expect(phones[0]?.prices[0].scraped_at).toEqual(scrapedAt)
    phones[0]!.prices[0].price_ngn = 1
    expect(phones[1]?.prices[0].price_ngn).toBe(500000)
    for (const [config] of query.mock.calls) {
      expect(config).toEqual(expect.objectContaining({ query_timeout: 8000 }))
    }
  })

  it('does not merge different phones or cache missing phones', async () => {
    query.mockResolvedValue({ rows: [] } as never)
    await Promise.all([
      phoneQueries.findBySlug('pixel-9a'),
      phoneQueries.findBySlug('pixel-10'),
    ])
    await phoneQueries.findBySlug('pixel-9a')
    expect(query).toHaveBeenCalledTimes(3)
  })

  it('shares identical history reads but keeps stores, days and variants separate', async () => {
    query.mockResolvedValue({ rows: [] } as never)
    await Promise.all([
      priceQueries.findHistoryByPhoneAndStore(1, 'jumia', 180),
      priceQueries.findHistoryByPhoneAndStore(1, 'jumia', 180, null),
      priceQueries.findHistoryByPhoneAndStore(1, 'slot', 180),
      priceQueries.findHistoryByPhoneAndStore(1, 'jumia', 30),
      priceQueries.findHistoryByPhoneAndStore(1, 'jumia', 180, 203),
      priceQueries.findHistoryByPhoneAndStore(2, 'jumia', 180),
    ])
    expect(query).toHaveBeenCalledTimes(5)
    expect(query).toHaveBeenCalledWith(expect.objectContaining({
      values: [1, 'jumia', 203, 180],
      query_timeout: 8000,
    }))
  })

  it('does not cache history or replay failed reads automatically', async () => {
    const failure = new Error('timeout exceeded when trying to connect')
    query.mockRejectedValueOnce(failure)
    const results = await Promise.allSettled([
      priceQueries.findHistoryByPhoneAndStore(1, 'jumia', 30),
      priceQueries.findHistoryByPhoneAndStore(1, 'jumia', 30),
    ])
    expect(results).toEqual([
      { status: 'rejected', reason: failure },
      { status: 'rejected', reason: failure },
    ])
    expect(query).toHaveBeenCalledTimes(1)

    query.mockResolvedValue({ rows: [] } as never)
    await priceQueries.findHistoryByPhoneAndStore(1, 'jumia', 30)
    await priceQueries.findHistoryByPhoneAndStore(1, 'jumia', 30)
    expect(query).toHaveBeenCalledTimes(3)
  })
})

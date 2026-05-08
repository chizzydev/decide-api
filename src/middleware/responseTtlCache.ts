import { NextFunction, Request, Response } from 'express'

interface ResponseCacheEntry {
  statusCode: number
  body: unknown
  expiresAt: number
}

const responseCache = new Map<string, ResponseCacheEntry>()
const MAX_CACHE_ENTRIES = 200

const pruneExpiredEntries = (now: number) => {
  for (const [key, entry] of responseCache.entries()) {
    if (entry.expiresAt <= now) {
      responseCache.delete(key)
    }
  }

  if (responseCache.size <= MAX_CACHE_ENTRIES) return

  const overflow = responseCache.size - MAX_CACHE_ENTRIES
  const keys = Array.from(responseCache.keys()).slice(0, overflow)
  keys.forEach((key) => responseCache.delete(key))
}

export const responseTtlCache =
  (ttlMs: number) =>
  (req: Request, res: Response, next: NextFunction): void => {
    if (req.method !== 'GET' || ttlMs <= 0) {
      next()
      return
    }

    const key = req.originalUrl
    const now = Date.now()
    const cached = responseCache.get(key)

    if (cached && cached.expiresAt > now) {
      res.setHeader('X-Decide-Cache', 'HIT')
      res.status(cached.statusCode).json(cached.body)
      return
    }

    const originalJson = res.json.bind(res)

    res.json = ((body?: unknown) => {
      if (res.statusCode >= 200 && res.statusCode < 300) {
        responseCache.set(key, {
          statusCode: res.statusCode,
          body,
          expiresAt: Date.now() + ttlMs,
        })
        pruneExpiredEntries(Date.now())
      }

      res.setHeader('X-Decide-Cache', 'MISS')
      return originalJson(body)
    }) as Response['json']

    next()
  }

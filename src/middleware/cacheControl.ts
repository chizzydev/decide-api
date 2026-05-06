import { NextFunction, Request, Response } from 'express'

interface PublicCacheOptions {
  browserSeconds?: number
  edgeSeconds?: number
  staleSeconds?: number
}

export const publicCache =
  ({
    browserSeconds = 30,
    edgeSeconds = 300,
    staleSeconds = 600,
  }: PublicCacheOptions = {}) =>
  (req: Request, res: Response, next: NextFunction): void => {
    if (req.method !== 'GET') {
      next()
      return
    }

    res.setHeader(
      'Cache-Control',
      `public, max-age=${browserSeconds}, s-maxage=${edgeSeconds}, stale-while-revalidate=${staleSeconds}`
    )
    res.setHeader('Vary', 'Accept-Encoding')
    next()
  }

export const catalogCache = publicCache({
  browserSeconds: 30,
  edgeSeconds: 300,
  staleSeconds: 600,
})

export const detailCache = publicCache({
  browserSeconds: 60,
  edgeSeconds: 600,
  staleSeconds: 1200,
})

export const marketCache = publicCache({
  browserSeconds: 20,
  edgeSeconds: 120,
  staleSeconds: 300,
})

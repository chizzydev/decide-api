// decide-api/src/middleware/notFound.ts
// Catches any request that didn't match a registered route.
// Must be registered after all routes in index.ts.

import { Request, Response, NextFunction } from 'express'

export const notFound = (
  req: Request,
  _res: Response,
  next: NextFunction
): void => {
  const error = new Error(`Route not found: ${req.method} ${req.originalUrl}`) as Error & {
    statusCode: number
  }
  error.statusCode = 404
  next(error)
}
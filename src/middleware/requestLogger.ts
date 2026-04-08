// decide-api/src/middleware/requestLogger.ts
// Logs method, path, status code, and response time for every request.
// Only registered in development — see index.ts.

import { Request, Response, NextFunction } from 'express'

export const requestLogger = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const start = Date.now()

  // Hook into the response finish event so we can log the status code
  // after the response is sent — not before.
  res.on('finish', () => {
    const duration = Date.now() - start
    const status = res.statusCode

    // Colour the status code for quick scanning in the terminal
    const colour =
      status >= 500 ? '\x1b[31m' : // red
      status >= 400 ? '\x1b[33m' : // yellow
      '\x1b[32m'                    // green

    const reset = '\x1b[0m'

    console.log(
      `${colour}${status}${reset} ${req.method} ${req.originalUrl} — ${duration}ms`
    )
  })

  next()
}
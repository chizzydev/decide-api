// decide-api/src/middleware/validateRequest.ts
// Generic Zod validation middleware.
// Validates req.body or req.query against a provided Zod schema
// before the request reaches the controller.
// If validation fails, a 400 response is sent immediately with
// clear field-level error messages — the controller is never called.

import { Request, Response, NextFunction } from 'express'
import { ZodSchema, ZodError } from 'zod'

// Extends Express Request to carry parsed query data
declare global {
  namespace Express {
    interface Request {
      parsedQuery?: Record<string, unknown>
    }
  }
}

// Formats Zod's error array into a clean object the frontend can use.
const formatZodErrors = (error: ZodError): Record<string, string> => {
  return error.issues.reduce<Record<string, string>>((acc, issue) => {
    const field = issue.path.join('.')
    acc[field] = issue.message
    return acc
  }, {})
}

// Validates req.body against the provided schema.
export const validateBody = <T>(schema: ZodSchema<T>) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.body)

    if (!result.success) {
      res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors:  formatZodErrors(result.error),
        data:    null,
      })
      return
    }

    req.body = result.data
    next()
  }
}

// Validates req.query against the provided schema.
// Parsed data is attached to req.parsedQuery instead of reassigning
// req.query directly — req.query is a getter-only property in newer
// versions of Express/Node and cannot be reassigned.
export const validateQuery = <T>(schema: ZodSchema<T>) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.query)

    if (!result.success) {
      res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors:  formatZodErrors(result.error),
        data:    null,
      })
      return
    }

    req.parsedQuery = result.data as Record<string, unknown>
    next()
  }
}
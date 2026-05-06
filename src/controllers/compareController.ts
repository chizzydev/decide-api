// decide-api/src/controllers/compareController.ts
// Handles the POST /api/v1/compare request.
// Request body is already validated and typed by validateBody middleware
// before this controller runs.

import { Request, Response, NextFunction } from 'express'
import { compareService } from '../services/compareService'
import { sendSuccess, sendError } from '../utils/apiResponse'
import { asyncHandler } from '../utils/asyncHandler'
import { CompareInput } from '../validators/compareValidator'

const parseVariantId = (
  value: unknown,
  field: 'left_variant_id' | 'right_variant_id'
): number | undefined => {
  if (value == null || value === '') {
    return undefined
  }

  const raw = Array.isArray(value) ? value[0] : value
  const parsed = Number(raw)

  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`${field} must be a positive integer`)
  }

  return parsed
}

// POST /api/v1/compare
export const compare = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
    // req.body is already validated and transformed by validateBody(compareSchema)
    const {
      slug_a,
      slug_b,
      priorities,
      left_variant_id,
      right_variant_id,
    } = req.body as CompareInput

    const result = await compareService.compareTwoPhones(
      slug_a,
      slug_b,
      priorities,
      {
        left_variant_id,
        right_variant_id,
      }
    )

    if (!result) {
      sendError(
        res,
        'One or both phones could not be found. Please check the slugs and try again.',
        404
      )
      return
    }

    sendSuccess(res, result)
  }
)

// GET /api/v1/compare/:slug_a/vs/:slug_b
export const compareBySlug = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
    const { slug_a, slug_b } = req.params as {
      slug_a: string
      slug_b: string
    }
    let left_variant_id: number | undefined
    let right_variant_id: number | undefined

    try {
      left_variant_id = parseVariantId(req.query.left_variant_id, 'left_variant_id')
      right_variant_id = parseVariantId(
        req.query.right_variant_id,
        'right_variant_id'
      )
    } catch (error) {
      sendError(
        res,
        error instanceof Error
          ? error.message
          : 'Variant selection must be a positive integer',
        400
      )
      return
    }

    if (!slug_a?.trim() || !slug_b?.trim()) {
      sendError(res, 'Both slug_a and slug_b are required', 400)
      return
    }

    if (slug_a === slug_b) {
      sendError(res, 'slug_a and slug_b must be different phones', 400)
      return
    }

    const result = await compareService.compareTwoPhones(slug_a, slug_b, undefined, {
      left_variant_id,
      right_variant_id,
    })

    if (!result) {
      sendError(
        res,
        'One or both phones could not be found. Please check the slugs and try again.',
        404
      )
      return
    }

    sendSuccess(res, result)
  }
)

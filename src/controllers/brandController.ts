// decide-api/src/controllers/brandController.ts
// Handles all incoming requests for brand data.
// Reads from req, calls brandService, sends response.
// No business logic lives here.

import { Request, Response, NextFunction } from 'express'
import { brandService } from '../services/brandService'
import { sendSuccess, sendError } from '../utils/apiResponse'
import { asyncHandler } from '../utils/asyncHandler'

// GET /api/v1/brands
// Accepts optional query param: os_type
export const getBrands = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
    const os_type = req.query.os_type as string | undefined

    if (os_type === 'android') {
      const brands = await brandService.getAndroidBrands()
      sendSuccess(res, brands)
      return
    }

    // No os_type filter — return all active brands
    const brands = await brandService.getAllBrands()
    sendSuccess(res, brands)
  }
)

// GET /api/v1/brands/:slug
export const getBrandBySlug = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
    const { slug } = req.params as { slug : string}

    const brand = await brandService.getBrandBySlug(slug)

    if (!brand) {
      sendError(res, `Brand not found: ${slug}`, 404)
      return
    }

    sendSuccess(res, brand)
  }
)
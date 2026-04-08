// decide-api/src/controllers/phoneController.ts
// Handles all incoming requests for phone data.
// Reads from req, calls phoneService, sends response.
// No business logic lives here.

import { Request, Response, NextFunction } from 'express'
import { phoneService } from '../services/phoneService'
import { sendSuccess, sendError } from '../utils/apiResponse'
import { asyncHandler } from '../utils/asyncHandler'
import { PhoneFilters } from '../types'

// GET /api/v1/phones
// Accepts optional query params: os_type, brand_slug, min_price,
// max_price, search, is_featured, limit, offset
export const getPhones = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
    const filters: PhoneFilters = {
      os_type: req.query.os_type as 'android' | 'ios' | undefined,
      brand_slug: req.query.brand_slug as string | undefined,
      min_price: req.query.min_price
        ? parseInt(req.query.min_price as string, 10)
        : undefined,
      max_price: req.query.max_price
        ? parseInt(req.query.max_price as string, 10)
        : undefined,
      search: req.query.search as string | undefined,
      is_featured: req.query.is_featured === 'true' ? true : undefined,
      limit: req.query.limit
        ? parseInt(req.query.limit as string, 10)
        : undefined,
      offset: req.query.offset
        ? parseInt(req.query.offset as string, 10)
        : undefined,
    }

    const phones = await phoneService.getPhones(filters)
    sendSuccess(res, phones)
  }
)

// GET /api/v1/phones/search?q=
export const searchPhones = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
    const query = req.query.q as string | undefined

    if (!query || !query.trim()) {
      sendError(res, 'Search query q is required', 400)
      return
    }

    const phones = await phoneService.searchPhones(query.trim())
    sendSuccess(res, phones)
  }
)

// GET /api/v1/phones/featured
export const getFeaturedPhones = asyncHandler(
  async (_req: Request, res: Response, _next: NextFunction): Promise<void> => {
    const phones = await phoneService.getFeaturedPhones()
    sendSuccess(res, phones)
  }
)

// GET /api/v1/phones/:slug
export const getPhoneBySlug = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
    const { slug } = req.params as { slug: string }

    const phone = await phoneService.getPhoneBySlug(slug)

    if (!phone) {
      sendError(res, `Phone not found: ${slug}`, 404)
      return
    }

    sendSuccess(res, phone)
  }
)
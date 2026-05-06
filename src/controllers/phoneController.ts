// decide-api/src/controllers/phoneController.ts
// Handles all incoming requests for phone data.
// Reads from req, calls phoneService, sends response.
// No business logic lives here.

import { Request, Response, NextFunction } from 'express'
import { phoneService } from '../services/phoneService'
import { marketplaceOfferQueries } from '../db/queries/marketplaceOfferQueries'
import { marketplaceIntelligenceService } from '../services/marketplaceIntelligenceService'
import { sendSuccess, sendError } from '../utils/apiResponse'
import { asyncHandler } from '../utils/asyncHandler'
import { PhoneFilters } from '../types'
import { isNameMatch } from '../utils/phoneNameMatching'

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

// GET /api/v1/phones/:slug/marketplace-offers
export const getMarketplaceOffersBySlug = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
    const { slug } = req.params as { slug: string }

    const phone = await phoneService.getPhoneBySlug(slug)

    if (!phone) {
      sendError(res, `Phone not found: ${slug}`, 404)
      return
    }

    const offers = await marketplaceOfferQueries.findActiveByPhoneId(
      phone.id,
      'jiji',
      50
    )
    const trustedPrices = phone.prices
      .map((price) => price.price_ngn)
      .filter((price) => Number.isFinite(price) && price > 0)
    const trustedPriceNgn =
      trustedPrices.length > 0 ? Math.min(...trustedPrices) : null
    const matchingOffers = offers.filter((offer) =>
      isNameMatch(phone.name, offer.listing_title)
    )
    const enrichedOffers = marketplaceIntelligenceService
      .enrichOffers(matchingOffers, { trustedPriceNgn })
      .slice(0, 3)

    sendSuccess(res, {
      phone_id: phone.id,
      phone_name: phone.name,
      source: 'jiji',
      count: enrichedOffers.length,
      offers: enrichedOffers,
      note:
        'Marketplace offers are buyer-intel signals only. They are not trusted current retail prices or automatic buy signals.',
      safety_note:
        'Use Jiji leads for street-price discovery, then verify seller, device, location, and handoff before paying.',
    })
  }
)

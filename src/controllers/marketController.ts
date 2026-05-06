import { Request, Response, NextFunction } from 'express'
import { marketplaceOfferQueries } from '../db/queries/marketplaceOfferQueries'
import { marketplaceIntelligenceService } from '../services/marketplaceIntelligenceService'
import { priceRadarService } from '../services/priceRadarService'
import { sendError, sendSuccess } from '../utils/apiResponse'
import { asyncHandler } from '../utils/asyncHandler'
import { isNameMatch } from '../utils/phoneNameMatching'
import {
  PriceDropRadarQuery,
  PriceHistoryQuery,
  MarketplaceLeadsQuery,
} from '../validators/marketValidator'

export const getPhonePriceHistory = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
    const { slug } = req.params as { slug: string }
    const query = (req.parsedQuery ?? {}) as PriceHistoryQuery

    const history = await priceRadarService.getPhonePriceHistory(slug, {
      days: query.days,
      store: query.store,
      variant_id: query.variant_id,
    })

    if (!history) {
      sendError(res, `Phone not found: ${slug}`, 404)
      return
    }

    sendSuccess(res, history)
  }
)

export const getPriceDropRadar = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
    const query = (req.parsedQuery ?? {}) as PriceDropRadarQuery

    const radar = await priceRadarService.getPriceDropRadar({
      limit: query.limit,
      os_type: query.os_type,
      brand_slug: query.brand_slug,
      max_price: query.max_price,
      min_drop_ngn: query.min_drop_ngn,
    })

    sendSuccess(res, radar)
  }
)

export const getMarketplaceLeads = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
    const query = (req.parsedQuery ?? {}) as MarketplaceLeadsQuery
    const rows = await marketplaceOfferQueries.findActiveLeads(
      'jiji',
      Math.min(query.limit * 3, 50)
    )
    const matchingRows = rows.filter((row) =>
      isNameMatch(row.phone_name, row.listing_title)
    )
    const enriched = marketplaceIntelligenceService
      .enrichOffers(matchingRows)
    const diversified = marketplaceIntelligenceService.diversifyLeadFeed(
      enriched,
      query.limit
    )

    sendSuccess(res, {
      source: 'jiji',
      generated_at: new Date().toISOString(),
      count: diversified.length,
      summary: marketplaceIntelligenceService.summarizeLeads(diversified),
      offers: diversified,
      note:
        'Jiji marketplace leads are separate buyer-intelligence signals. They are not trusted Jumia or Slot retail prices.',
      safety_note:
        'Use these leads to find possible bargains, then inspect the phone and seller carefully before paying.',
    })
  }
)

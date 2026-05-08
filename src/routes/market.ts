import { Router } from 'express'
import {
  getMarketplaceLeads,
  getPhonePriceHistory,
  getPriceDropRadar,
} from '../controllers/marketController'
import { marketCache } from '../middleware/cacheControl'
import { defaultLimiter } from '../middleware/rateLimiter'
import { responseTtlCache } from '../middleware/responseTtlCache'
import { validateQuery } from '../middleware/validateRequest'
import {
  priceDropRadarQuerySchema,
  priceHistoryQuerySchema,
  marketplaceLeadsQuerySchema,
} from '../validators/marketValidator'

export const marketRoutes = Router()

marketRoutes.use(defaultLimiter)

const marketResponseCache = responseTtlCache(60 * 1000)

marketRoutes.get(
  '/phones/:slug/price-history',
  marketCache,
  validateQuery(priceHistoryQuerySchema),
  marketResponseCache,
  getPhonePriceHistory
)

marketRoutes.get(
  '/deals/radar',
  marketCache,
  validateQuery(priceDropRadarQuerySchema),
  marketResponseCache,
  getPriceDropRadar
)

marketRoutes.get(
  '/marketplace-leads',
  marketCache,
  validateQuery(marketplaceLeadsQuerySchema),
  marketResponseCache,
  getMarketplaceLeads
)

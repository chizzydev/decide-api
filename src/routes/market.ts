import { Router } from 'express'
import {
  getMarketplaceLeads,
  getPhonePriceHistory,
  getPriceDropRadar,
} from '../controllers/marketController'
import { marketCache } from '../middleware/cacheControl'
import { defaultLimiter } from '../middleware/rateLimiter'
import { validateQuery } from '../middleware/validateRequest'
import {
  priceDropRadarQuerySchema,
  priceHistoryQuerySchema,
  marketplaceLeadsQuerySchema,
} from '../validators/marketValidator'

export const marketRoutes = Router()

marketRoutes.use(defaultLimiter)

marketRoutes.get(
  '/phones/:slug/price-history',
  marketCache,
  validateQuery(priceHistoryQuerySchema),
  getPhonePriceHistory
)

marketRoutes.get(
  '/deals/radar',
  marketCache,
  validateQuery(priceDropRadarQuerySchema),
  getPriceDropRadar
)

marketRoutes.get(
  '/marketplace-leads',
  marketCache,
  validateQuery(marketplaceLeadsQuerySchema),
  getMarketplaceLeads
)

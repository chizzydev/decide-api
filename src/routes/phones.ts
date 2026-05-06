// decide-api/src/routes/phones.ts

import { Router } from 'express'
import {
  getPhones,
  getPhoneBySlug,
  getFeaturedPhones,
  getMarketplaceOffersBySlug,
  searchPhones,
} from '../controllers/phoneController'
import { catalogCache, detailCache, marketCache } from '../middleware/cacheControl'
import { defaultLimiter } from '../middleware/rateLimiter'

export const phoneRoutes = Router()

// Apply default rate limiter to all phone routes
phoneRoutes.use(defaultLimiter)

// GET /api/v1/phones
phoneRoutes.get('/', catalogCache, getPhones)

// GET /api/v1/phones/featured
// Must be defined before /:slug to prevent "featured"
// being matched as a slug parameter
phoneRoutes.get('/featured', catalogCache, getFeaturedPhones)

// GET /api/v1/phones/search?q=
// Same reason as above — defined before /:slug
phoneRoutes.get('/search', catalogCache, searchPhones)

// GET /api/v1/phones/:slug/marketplace-offers
// Marketplace signals are separate from trusted current prices.
phoneRoutes.get('/:slug/marketplace-offers', marketCache, getMarketplaceOffersBySlug)

// GET /api/v1/phones/:slug
phoneRoutes.get('/:slug', detailCache, getPhoneBySlug)

// decide-api/src/routes/brands.ts

import { Router } from 'express'
import { getBrands, getBrandBySlug } from '../controllers/brandController'
import { catalogCache, detailCache } from '../middleware/cacheControl'
import { defaultLimiter } from '../middleware/rateLimiter'

export const brandRoutes = Router()

brandRoutes.use(defaultLimiter)

// GET /api/v1/brands
// Accepts optional query param: os_type=android
brandRoutes.get('/', catalogCache, getBrands)

// GET /api/v1/brands/:slug
brandRoutes.get('/:slug', detailCache, getBrandBySlug)

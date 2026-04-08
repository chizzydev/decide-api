// decide-api/src/routes/phones.ts

import { Router } from 'express'
import {
  getPhones,
  getPhoneBySlug,
  getFeaturedPhones,
  searchPhones,
} from '../controllers/phoneController'
import { defaultLimiter } from '../middleware/rateLimiter'

export const phoneRoutes = Router()

// Apply default rate limiter to all phone routes
phoneRoutes.use(defaultLimiter)

// GET /api/v1/phones
phoneRoutes.get('/', getPhones)

// GET /api/v1/phones/featured
// Must be defined before /:slug to prevent "featured"
// being matched as a slug parameter
phoneRoutes.get('/featured', getFeaturedPhones)

// GET /api/v1/phones/search?q=
// Same reason as above — defined before /:slug
phoneRoutes.get('/search', searchPhones)

// GET /api/v1/phones/:slug
phoneRoutes.get('/:slug', getPhoneBySlug)
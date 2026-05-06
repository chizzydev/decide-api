import { Router } from 'express'
import {
  getBuyNowWaitBySlug,
  getStillWorthItBySlug,
} from '../controllers/editorialController'
import { detailCache } from '../middleware/cacheControl'
import { defaultLimiter } from '../middleware/rateLimiter'

export const editorialRoutes = Router()

editorialRoutes.use(defaultLimiter)

editorialRoutes.get('/phones/:slug/buy-now-or-wait', detailCache, getBuyNowWaitBySlug)
editorialRoutes.get('/phones/:slug/still-worth-it', detailCache, getStillWorthItBySlug)

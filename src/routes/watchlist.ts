import { Router } from 'express'
import { getMyWatchlist } from '../controllers/watchlistController'
import { requireMobileAuth } from '../middleware/requireMobileAuth'
import { defaultLimiter } from '../middleware/rateLimiter'

export const watchlistRoutes = Router()

watchlistRoutes.get(
  '/me',
  defaultLimiter,
  requireMobileAuth,
  getMyWatchlist
)

// decide-api/src/routes/index.ts

import { Router } from 'express'
import { phoneRoutes }     from './phones'
import { brandRoutes }     from './brands'
import { recommendRoutes } from './recommend'
import { analyzeRoutes }   from './analyze'
import { compareRoutes }   from './compare'
import { alertRoutes }     from './alerts'
import { adminRoutes }     from './admin'
import { authRoutes }      from './auth'
import { mobileAuthRoutes } from './mobileAuth'
import { reviewRoutes }    from './reviews'
import { savedRoutes }     from './saved'
import { marketRoutes }    from './market'
import { editorialRoutes } from './editorial'
import { watchlistRoutes } from './watchlist'
import { billingRoutes }   from './billing'
import { analyticsRoutes } from './analytics'
import { supportInboxRoutes } from './supportInbox'
import { feedbackRoutes } from './feedback'
import agentRoutes         from './agent'

export const router = Router()

router.use('/phones',    phoneRoutes)
router.use('/brands',    brandRoutes)
router.use('/recommend', recommendRoutes)
router.use('/analyze',   analyzeRoutes)
router.use('/compare',   compareRoutes)
router.use('/alerts',    alertRoutes)
router.use('/admin',     adminRoutes)
router.use('/auth',      authRoutes)
router.use('/mobile-auth', mobileAuthRoutes)
router.use('/reviews',   reviewRoutes)
router.use('/saved',     savedRoutes)
router.use('/watchlist', watchlistRoutes)
router.use('/market',    marketRoutes)
router.use('/editorial', editorialRoutes)
router.use('/billing',   billingRoutes)
router.use('/analytics', analyticsRoutes)
router.use('/inbound', supportInboxRoutes)
router.use('/feedback', feedbackRoutes)

// ✅ Agent route
router.use('/agent', agentRoutes)

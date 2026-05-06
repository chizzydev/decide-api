import { Router } from 'express'
import {
  createAlertPremiumCheckout,
  getMyAlertEntitlement,
  handleAlertPremiumReturn,
  handleKoraBillingWebhook,
  verifyAlertPremiumCheckout,
} from '../controllers/billingController'
import { requireMobileAuth } from '../middleware/requireMobileAuth'
import { accountAlertWriteLimiter, defaultLimiter } from '../middleware/rateLimiter'

export const billingRoutes = Router()

billingRoutes.get('/alerts/me/entitlement', defaultLimiter, requireMobileAuth, getMyAlertEntitlement)
billingRoutes.post(
  '/alerts/premium/checkout',
  requireMobileAuth,
  accountAlertWriteLimiter,
  createAlertPremiumCheckout
)
billingRoutes.get(
  '/alerts/premium/verify/:reference',
  defaultLimiter,
  requireMobileAuth,
  verifyAlertPremiumCheckout
)
billingRoutes.get('/alerts/premium/return', defaultLimiter, handleAlertPremiumReturn)
billingRoutes.post('/kora/webhook', handleKoraBillingWebhook)

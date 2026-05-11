import { Request, Response } from 'express'
import { env } from '../config/env'
import { alertBillingService } from '../services/alertBillingService'
import { AppError } from '../utils/AppError'
import { asyncHandler } from '../utils/asyncHandler'
import { sendSuccess } from '../utils/apiResponse'
import { parseKoraWebhookPayload } from '../services/koraWebhookService'

const getRequiredAuthUser = (req: Request) => {
  if (!req.authUser) {
    throw new AppError('Sign in to manage Decide billing.', 401)
  }

  return req.authUser
}

const getReturnReference = (req: Request): string | null => {
  const candidates = [
    req.query.reference,
    req.query.transaction_reference,
    req.query.trxref,
  ]

  const reference = candidates.find((candidate): candidate is string =>
    typeof candidate === 'string' && candidate.trim().length > 0
  )

  return reference?.trim() ?? null
}

export const getMyAlertEntitlement = asyncHandler(async (req, res) => {
  const user = getRequiredAuthUser(req)
  const entitlement = await alertBillingService.getEntitlement(user.id)

  sendSuccess(res, entitlement, 'Alert entitlement loaded.')
})

export const createAlertPremiumCheckout = asyncHandler(async (req, res) => {
  const user = getRequiredAuthUser(req)
  const checkout = await alertBillingService.createPremiumCheckout(user)

  sendSuccess(res, checkout, 'Alert Pro checkout created.', 201)
})

export const verifyAlertPremiumCheckout = asyncHandler(async (req, res) => {
  const user = getRequiredAuthUser(req)
  const reference = req.params.reference?.trim()

  if (!reference) {
    throw new AppError('Payment reference is required.', 400)
  }

  const result = await alertBillingService.verifyPremiumCheckout(reference, user.id)
  sendSuccess(res, result, 'Alert Pro payment verification complete.')
})

export const handleAlertPremiumReturn = asyncHandler(
  async (req: Request, res: Response) => {
    const reference = getReturnReference(req)

    if (!reference) {
      res.redirect(`${env.PUBLIC_FRONTEND_URL}/alerts?upgrade=missing_reference`)
      return
    }

    try {
      const result = await alertBillingService.verifyPremiumCheckout(reference)
      const status = result.status === 'successful' ? 'success' : 'failed'
      res.redirect(
        `${env.PUBLIC_FRONTEND_URL}/alerts?upgrade=${status}&reference=${encodeURIComponent(reference)}`
      )
    } catch {
      res.redirect(
        `${env.PUBLIC_FRONTEND_URL}/alerts?upgrade=failed&reference=${encodeURIComponent(reference)}`
      )
    }
  }
)

export const handleKoraBillingWebhook = asyncHandler(async (req, res) => {
  const payload = parseKoraWebhookPayload(req.body)
  const result = await alertBillingService.handleKoraWebhook({
    payload,
    signature: req.headers['x-korapay-signature'],
  })

  sendSuccess(res, result, 'Kora webhook received.')
})

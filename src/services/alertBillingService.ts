import { alertPolicy } from '../config/alertPolicy'
import { env } from '../config/env'
import { billingQueries } from '../db/queries/billingQueries'
import type { AlertEntitlement, MobileAuthenticatedUser } from '../types'
import { AppError } from '../utils/AppError'
import { alertEntitlementService } from './alertEntitlementService'
import { koraService } from './koraService'
import type { KoraWebhookPayload } from './koraWebhookService'
import { verifyKoraWebhookSignature } from './koraWebhookService'

const isSuccessfulKoraStatus = (status: string): boolean =>
  ['success', 'successful', 'paid'].includes(status)

const isPendingKoraStatus = (status: string): boolean =>
  ['processing', 'pending', 'ongoing', 'initialized'].includes(status)

const normalizeKoraAmountToNgn = (
  amount: number | null,
  expectedAmountNgn: number
): number | null => {
  if (amount == null || !Number.isFinite(amount)) return null
  if (amount === expectedAmountNgn) return amount

  // Some Kora surfaces and libraries report NGN charges in minor units.
  if (amount === expectedAmountNgn * 100) return expectedAmountNgn

  return amount
}

export const alertBillingService = {
  async getEntitlement(userId: string): Promise<AlertEntitlement> {
    return alertEntitlementService.getForUser(userId)
  },

  async createPremiumCheckout(user: MobileAuthenticatedUser) {
    const amountNgn = env.KORA_ALERT_PREMIUM_AMOUNT_NGN
    const reference = koraService.createReference()
    const checkout = await koraService.initializeAlertPremiumCheckout({
      user,
      reference,
      amountNgn,
    })

    await billingQueries.insertPendingAlertTransaction({
      userId: user.id,
      reference,
      amountNgn,
      checkoutUrl: checkout.checkoutUrl,
      rawResponse: checkout.rawResponse,
    })

    return {
      plan: alertPolicy.premiumPlan,
      label: alertPolicy.getEntitlement(alertPolicy.premiumPlan).label,
      reference,
      checkout_url: checkout.checkoutUrl,
      amount_ngn: amountNgn,
      currency: 'NGN',
      duration_days: env.KORA_ALERT_PREMIUM_DURATION_DAYS,
    }
  },

  async verifyPremiumCheckout(reference: string, expectedUserId?: string) {
    const transaction = await billingQueries.findTransactionByReference(reference)

    if (!transaction) {
      throw new AppError('Payment reference was not found.', 404)
    }

    if (expectedUserId && transaction.user_id !== expectedUserId) {
      throw new AppError('Payment reference does not belong to this account.', 403)
    }

    if (transaction.status === 'successful') {
      return {
        status: transaction.status,
        entitlement: await alertEntitlementService.getForUser(transaction.user_id),
      }
    }

    const verification = await koraService.verifyCharge(reference)
    const verifiedAmountNgn = normalizeKoraAmountToNgn(
      verification.amount,
      transaction.amount_ngn
    )
    const nextStatus = verification.isSuccessful
      ? 'successful'
      : isPendingKoraStatus(verification.providerStatus)
        ? 'pending'
        : 'failed'

    if (!verification.isSuccessful) {
      if (nextStatus !== 'pending') {
        await billingQueries.updateTransactionStatus({
          reference,
          status: nextStatus,
          providerStatus: verification.providerStatus,
          rawResponse: verification.rawResponse,
        })
      }

      return {
        status: nextStatus,
        provider_status: verification.providerStatus,
        entitlement: await alertEntitlementService.getForUser(transaction.user_id),
      }
    }

    if (
      verifiedAmountNgn !== transaction.amount_ngn ||
      verification.currency !== transaction.currency
    ) {
      await billingQueries.updateTransactionStatus({
        reference,
        status: 'failed',
        providerStatus: 'verification_amount_or_currency_mismatch',
        rawResponse: verification.rawResponse,
      })

      throw new AppError('Payment verification did not match this checkout.', 409)
    }

    const applied = await billingQueries.applyKoraAlertWebhook({
      reference,
      status: 'successful',
      providerStatus: verification.providerStatus,
      expectedAmountNgn: transaction.amount_ngn,
      expectedCurrency: transaction.currency,
      durationDays: env.KORA_ALERT_PREMIUM_DURATION_DAYS,
      rawResponse: verification.rawResponse,
    })

    return {
      status: nextStatus,
      provider_status: verification.providerStatus,
      entitlement: alertPolicy.getEntitlement(alertPolicy.premiumPlan),
      expires_at: applied.entitlement?.expires_at?.toISOString(),
    }
  },

  async handleKoraWebhook(input: {
    payload: KoraWebhookPayload
    signature: string | string[] | undefined
  }) {
    if (!verifyKoraWebhookSignature(input.payload, input.signature)) {
      throw new AppError('Invalid Kora webhook signature.', 401)
    }

    const data = input.payload.data
    const event = (input.payload.event ?? '').trim().toLowerCase()
    const providerStatus = (data?.status ?? '').toString().trim().toLowerCase()
    const reference = (data?.reference ?? data?.payment_reference)
      ?.toString()
      .trim()
    const currency = data?.currency?.toString().trim().toUpperCase()
    const amountNgn = Number(data?.amount)
    const isChargeEvent = event === 'charge.success' || event === 'charge.failed'
    const isSuccessful =
      event === 'charge.success' && isSuccessfulKoraStatus(providerStatus)

    if (!data || !isChargeEvent || !reference) {
      return { status: 'ignored' as const }
    }

    if (!Number.isFinite(amountNgn) || !currency) {
      return { status: 'ignored' as const }
    }

    const transaction = await billingQueries.findTransactionByReference(reference)
    const normalizedAmountNgn = normalizeKoraAmountToNgn(
      amountNgn,
      transaction?.amount_ngn ?? amountNgn
    )

    if (!transaction || normalizedAmountNgn == null) {
      return { status: 'ignored' as const }
    }

    if (
      normalizedAmountNgn !== transaction.amount_ngn ||
      currency !== transaction.currency
    ) {
      await billingQueries.updateTransactionStatus({
        reference,
        status: 'failed',
        providerStatus: 'webhook_amount_or_currency_mismatch',
        rawResponse: input.payload,
      })

      return {
        status: 'ignored' as const,
        reference,
        reason: 'amount_or_currency_mismatch' as const,
      }
    }

    let verifiedRawResponse: unknown = null
    let verifiedProviderStatus = providerStatus

    if (isSuccessful) {
      const verification = await koraService.verifyCharge(reference)
      const verifiedAmountNgn = normalizeKoraAmountToNgn(
        verification.amount,
        transaction.amount_ngn
      )

      verifiedRawResponse = verification.rawResponse
      verifiedProviderStatus = verification.providerStatus

      if (
        !verification.isSuccessful ||
        verifiedAmountNgn !== transaction.amount_ngn ||
        verification.currency !== transaction.currency
      ) {
        await billingQueries.updateTransactionStatus({
          reference,
          status: 'failed',
          providerStatus: 'provider_verification_mismatch',
          rawResponse: {
            webhook: input.payload,
            verification: verification.rawResponse,
          },
        })

        return {
          status: 'ignored' as const,
          reference,
          reason: 'provider_verification_mismatch' as const,
        }
      }
    }

    const applied = await billingQueries.applyKoraAlertWebhook({
      reference,
      status: isSuccessful ? 'successful' : 'failed',
      providerStatus: verifiedProviderStatus,
      expectedAmountNgn: transaction.amount_ngn,
      expectedCurrency: transaction.currency,
      durationDays: env.KORA_ALERT_PREMIUM_DURATION_DAYS,
      rawResponse: verifiedRawResponse
        ? {
            webhook: input.payload,
            verification: verifiedRawResponse,
          }
        : input.payload,
    })

    return {
      status: applied.outcome,
      reference,
    }
  },
}

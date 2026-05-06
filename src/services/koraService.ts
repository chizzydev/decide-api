import { randomUUID } from 'crypto'
import axios from 'axios'
import { env } from '../config/env'
import type { MobileAuthenticatedUser } from '../types'
import { AppError } from '../utils/AppError'

interface KoraInitializeResponse {
  status?: boolean
  message?: string
  data?: {
    checkout_url?: string
    payment_url?: string
    reference?: string
  }
}

interface KoraVerifyResponse {
  status?: boolean
  message?: string
  data?: {
    status?: string
    amount?: number | string
    currency?: string
    reference?: string
    transaction_reference?: string
    payment_reference?: string
  }
}

const getApiBaseUrl = (): string =>
  (env.API_PUBLIC_URL ?? `http://localhost:${env.PORT}`).replace(/\/$/, '')

const getHeaders = () => {
  if (!env.KORA_SECRET_KEY) {
    throw new AppError(
      'Kora payment is not configured yet. Add KORA_SECRET_KEY on the API server.',
      503
    )
  }

  return {
    Authorization: `Bearer ${env.KORA_SECRET_KEY}`,
    'Content-Type': 'application/json',
  }
}

const normalizeKoraStatus = (status?: string): string =>
  (status ?? '').trim().toLowerCase()

const parseKoraAmount = (amount: number | string | undefined): number | null => {
  if (amount === undefined || amount === null) return null

  const parsed = Number(amount)
  return Number.isFinite(parsed) ? parsed : null
}

export const koraService = {
  createReference(): string {
    return `decide_alert_${Date.now()}_${randomUUID()
      .replace(/-/g, '')
      .slice(0, 12)}`
  },

  async initializeAlertPremiumCheckout(input: {
    user: MobileAuthenticatedUser
    reference: string
    amountNgn: number
  }): Promise<{ checkoutUrl: string; rawResponse: KoraInitializeResponse }> {
    const redirectUrl = `${getApiBaseUrl()}/api/v1/billing/alerts/premium/return?reference=${encodeURIComponent(
      input.reference
    )}`

    const response = await axios.post<KoraInitializeResponse>(
      `${env.KORA_BASE_URL.replace(/\/$/, '')}/charges/initialize`,
      {
        amount: input.amountNgn,
        currency: 'NGN',
        reference: input.reference,
        redirect_url: redirectUrl,
        customer: {
          email: input.user.email,
          name: input.user.email,
        },
        metadata: {
          product: 'alert_pro',
          user_id: input.user.id,
          source: 'decide_alert_modal',
        },
      },
      { headers: getHeaders(), timeout: 20000 }
    )

    const checkoutUrl =
      response.data.data?.checkout_url ?? response.data.data?.payment_url

    if (!checkoutUrl) {
      throw new AppError(
        response.data.message || 'Kora did not return a checkout link.',
        502
      )
    }

    return {
      checkoutUrl,
      rawResponse: response.data,
    }
  },

  async verifyCharge(reference: string): Promise<{
    isSuccessful: boolean
    providerStatus: string
    amount: number | null
    currency: string | null
    rawResponse: KoraVerifyResponse
  }> {
    const response = await axios.get<KoraVerifyResponse>(
      `${env.KORA_BASE_URL.replace(/\/$/, '')}/charges/${encodeURIComponent(reference)}`,
      { headers: getHeaders(), timeout: 20000 }
    )

    const providerStatus = normalizeKoraStatus(response.data.data?.status)

    return {
      isSuccessful: ['success', 'successful', 'paid'].includes(providerStatus),
      providerStatus,
      amount: parseKoraAmount(response.data.data?.amount),
      currency: response.data.data?.currency?.toUpperCase() ?? null,
      rawResponse: response.data,
    }
  },
}

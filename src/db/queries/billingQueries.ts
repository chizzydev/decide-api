import pool from '../../config/db'
import type { AlertPlan } from '../../types'
import type { PoolClient } from 'pg'

export interface AlertEntitlementRow {
  user_id: string
  plan: AlertPlan
  provider: string | null
  provider_reference: string | null
  status: 'active' | 'expired' | 'cancelled'
  starts_at: Date
  expires_at: Date | null
}

export interface AlertBillingTransactionRow {
  id: number
  user_id: string
  provider: string
  reference: string
  amount_ngn: number
  currency: string
  status: 'pending' | 'successful' | 'failed' | 'abandoned'
  provider_status: string | null
  checkout_url: string | null
  raw_response: unknown
  created_at: Date
  updated_at: Date
}

export const billingQueries = {
  async findActiveAlertEntitlement(userId: string): Promise<AlertEntitlementRow | null> {
    const result = await pool.query<AlertEntitlementRow>(
      `
        SELECT user_id, plan, provider, provider_reference, status, starts_at, expires_at
        FROM alert_entitlements
        WHERE user_id = $1
          AND status = 'active'
          AND plan = 'premium'
          AND (expires_at IS NULL OR expires_at > NOW())
        LIMIT 1
      `,
      [userId]
    )

    return result.rows[0] ?? null
  },

  async insertPendingAlertTransaction(input: {
    userId: string
    reference: string
    amountNgn: number
    checkoutUrl: string
    rawResponse: unknown
  }): Promise<AlertBillingTransactionRow> {
    const result = await pool.query<AlertBillingTransactionRow>(
      `
        INSERT INTO alert_billing_transactions (
          user_id,
          provider,
          reference,
          amount_ngn,
          currency,
          status,
          checkout_url,
          raw_response
        )
        VALUES ($1, 'kora', $2, $3, 'NGN', 'pending', $4, $5::jsonb)
        RETURNING *
      `,
      [
        input.userId,
        input.reference,
        input.amountNgn,
        input.checkoutUrl,
        JSON.stringify(input.rawResponse ?? {}),
      ]
    )

    return result.rows[0]
  },

  async findTransactionByReference(reference: string): Promise<AlertBillingTransactionRow | null> {
    const result = await pool.query<AlertBillingTransactionRow>(
      `
        SELECT *
        FROM alert_billing_transactions
        WHERE reference = $1
        LIMIT 1
      `,
      [reference]
    )

    return result.rows[0] ?? null
  },

  async updateTransactionStatus(input: {
    reference: string
    status: AlertBillingTransactionRow['status']
    providerStatus?: string | null
    rawResponse: unknown
  }): Promise<AlertBillingTransactionRow | null> {
    const result = await pool.query<AlertBillingTransactionRow>(
      `
        UPDATE alert_billing_transactions
        SET
          status = $2,
          provider_status = $3,
          raw_response = $4::jsonb,
          updated_at = NOW()
        WHERE reference = $1
        RETURNING *
      `,
      [
        input.reference,
        input.status,
        input.providerStatus ?? null,
        JSON.stringify(input.rawResponse ?? {}),
      ]
    )

    return result.rows[0] ?? null
  },

  async activatePremiumAlertEntitlement(input: {
    userId: string
    providerReference: string
    expiresAt: Date
  }): Promise<AlertEntitlementRow> {
    const result = await pool.query<AlertEntitlementRow>(
      `
        INSERT INTO alert_entitlements (
          user_id,
          plan,
          provider,
          provider_reference,
          status,
          starts_at,
          expires_at
        )
        VALUES ($1, 'premium', 'kora', $2, 'active', NOW(), $3)
        ON CONFLICT (user_id)
        DO UPDATE SET
          plan = 'premium',
          provider = 'kora',
          provider_reference = EXCLUDED.provider_reference,
          status = 'active',
          starts_at = NOW(),
          expires_at = EXCLUDED.expires_at,
          updated_at = NOW()
        RETURNING user_id, plan, provider, provider_reference, status, starts_at, expires_at
      `,
      [input.userId, input.providerReference, input.expiresAt]
    )

    return result.rows[0]
  },

  async applyKoraAlertWebhook(input: {
    reference: string
    status: 'successful' | 'failed'
    providerStatus: string
    expectedAmountNgn: number
    expectedCurrency: string
    durationDays: number
    rawResponse: unknown
  }): Promise<{
    outcome: 'activated' | 'already_processed' | 'marked_failed' | 'ignored'
    transaction: AlertBillingTransactionRow | null
    entitlement: AlertEntitlementRow | null
  }> {
    const client = await pool.connect()

    try {
      await client.query('BEGIN')

      const transactionResult = await client.query<AlertBillingTransactionRow>(
        `
          SELECT *
          FROM alert_billing_transactions
          WHERE reference = $1
          FOR UPDATE
        `,
        [input.reference]
      )
      const transaction = transactionResult.rows[0] ?? null

      if (!transaction) {
        await client.query('COMMIT')
        return { outcome: 'ignored', transaction: null, entitlement: null }
      }

      if (transaction.status === 'successful') {
        const entitlement = await findActiveAlertEntitlementWithClient(
          client,
          transaction.user_id
        )
        await client.query('COMMIT')
        return { outcome: 'already_processed', transaction, entitlement }
      }

      if (
        transaction.amount_ngn !== input.expectedAmountNgn ||
        transaction.currency !== input.expectedCurrency
      ) {
        await client.query(
          `
            UPDATE alert_billing_transactions
            SET
              status = 'failed',
              provider_status = $2,
              raw_response = $3::jsonb,
              updated_at = NOW()
            WHERE reference = $1
          `,
          [
            input.reference,
            'webhook_amount_or_currency_mismatch',
            JSON.stringify(input.rawResponse ?? {}),
          ]
        )
        await client.query('COMMIT')
        return { outcome: 'ignored', transaction, entitlement: null }
      }

      const updatedTransactionResult = await client.query<AlertBillingTransactionRow>(
        `
          UPDATE alert_billing_transactions
          SET
            status = $2,
            provider_status = $3,
            raw_response = $4::jsonb,
            updated_at = NOW()
          WHERE reference = $1
          RETURNING *
        `,
        [
          input.reference,
          input.status,
          input.providerStatus,
          JSON.stringify(input.rawResponse ?? {}),
        ]
      )
      const updatedTransaction = updatedTransactionResult.rows[0] ?? transaction

      if (input.status !== 'successful') {
        await client.query('COMMIT')
        return {
          outcome: 'marked_failed',
          transaction: updatedTransaction,
          entitlement: null,
        }
      }

      const expiresAt = new Date(
        Date.now() + input.durationDays * 24 * 60 * 60 * 1000
      )
      const entitlementResult = await client.query<AlertEntitlementRow>(
        `
          INSERT INTO alert_entitlements (
            user_id,
            plan,
            provider,
            provider_reference,
            status,
            starts_at,
            expires_at
          )
          VALUES ($1, 'premium', 'kora', $2, 'active', NOW(), $3)
          ON CONFLICT (user_id)
          DO UPDATE SET
            plan = 'premium',
            provider = 'kora',
            provider_reference = EXCLUDED.provider_reference,
            status = 'active',
            starts_at = NOW(),
            expires_at = EXCLUDED.expires_at,
            updated_at = NOW()
          RETURNING user_id, plan, provider, provider_reference, status, starts_at, expires_at
        `,
        [transaction.user_id, input.reference, expiresAt]
      )

      await client.query('COMMIT')
      return {
        outcome: 'activated',
        transaction: updatedTransaction,
        entitlement: entitlementResult.rows[0] ?? null,
      }
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }
  },
}

const findActiveAlertEntitlementWithClient = async (
  client: PoolClient,
  userId: string
): Promise<AlertEntitlementRow | null> => {
  const result = await client.query<AlertEntitlementRow>(
    `
      SELECT user_id, plan, provider, provider_reference, status, starts_at, expires_at
      FROM alert_entitlements
      WHERE user_id = $1
        AND status = 'active'
        AND plan = 'premium'
        AND (expires_at IS NULL OR expires_at > NOW())
      LIMIT 1
    `,
    [userId]
  )

  return result.rows[0] ?? null
}

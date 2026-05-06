-- Paid alert entitlement and Kora checkout records.
-- Free alerts remain account-bound; premium unlocks more alerts and Jiji marketplace alerts.

CREATE TABLE IF NOT EXISTS alert_entitlements (
  user_id UUID PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  plan TEXT NOT NULL CHECK (plan IN ('free', 'premium')),
  provider TEXT,
  provider_reference TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'expired', 'cancelled')),
  starts_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_alert_entitlements_status_expires_at
  ON alert_entitlements (status, expires_at);

CREATE TABLE IF NOT EXISTS alert_billing_transactions (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  provider TEXT NOT NULL DEFAULT 'kora',
  reference TEXT NOT NULL UNIQUE,
  amount_ngn INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'NGN',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'successful', 'failed', 'abandoned')),
  provider_status TEXT,
  checkout_url TEXT,
  raw_response JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_alert_billing_transactions_user_status
  ON alert_billing_transactions (user_id, status, created_at DESC);

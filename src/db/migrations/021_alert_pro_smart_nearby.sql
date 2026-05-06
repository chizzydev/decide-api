-- Alert Pro launch preferences and notification ledger.
-- Smart Nearby/Jiji alerts stay server-enforced so UI changes cannot bypass plan limits.

ALTER TABLE price_alerts
  ADD COLUMN IF NOT EXISTS nearby_deals_enabled BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS marketplace_alerts_enabled BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS max_above_target_percent INTEGER NOT NULL DEFAULT 0;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'price_alerts_max_above_target_percent_check'
  ) THEN
    ALTER TABLE price_alerts
      ADD CONSTRAINT price_alerts_max_above_target_percent_check
      CHECK (max_above_target_percent BETWEEN 0 AND 25)
      NOT VALID;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS alert_notifications (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  alert_id BIGINT NOT NULL REFERENCES price_alerts (id) ON DELETE CASCADE,
  user_id UUID REFERENCES users (id) ON DELETE CASCADE,
  matched_phone_id BIGINT NOT NULL REFERENCES phones (id),
  matched_variant_id BIGINT REFERENCES phone_variants (id),
  source TEXT NOT NULL CHECK (source IN ('jumia', 'slot', 'jiji')),
  alert_kind TEXT NOT NULL CHECK (
    alert_kind IN (
      'exact_trusted',
      'exact_marketplace',
      'nearby_trusted',
      'nearby_marketplace'
    )
  ),
  verdict TEXT NOT NULL CHECK (
    verdict IN (
      'buy_now',
      'wait',
      'risky',
      'better_alternative',
      'marketplace_lead'
    )
  ),
  current_price INTEGER NOT NULL,
  target_price INTEGER NOT NULL,
  store_url TEXT,
  notification_key TEXT NOT NULL,
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_alert_notifications_alert_created
  ON alert_notifications (alert_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_alert_notifications_user_created
  ON alert_notifications (user_id, created_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS idx_alert_notifications_key_unique
  ON alert_notifications (notification_key);

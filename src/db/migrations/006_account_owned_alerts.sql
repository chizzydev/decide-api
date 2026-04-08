-- decide-api/src/db/migrations/006_account_owned_alerts.sql
--
-- Converts price alerts from email-only ownership to account ownership.
-- Existing alerts are backfilled to a matching user where possible so current
-- Decide accounts keep their alert history after the migration.

ALTER TABLE price_alerts
  ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES users (id) ON DELETE CASCADE;

UPDATE price_alerts AS alerts
SET user_id = users.id
FROM users
WHERE alerts.user_id IS NULL
  AND LOWER(alerts.email) = LOWER(users.email);

CREATE INDEX IF NOT EXISTS idx_price_alerts_user_id
  ON price_alerts (user_id);

CREATE INDEX IF NOT EXISTS idx_price_alerts_user_created
  ON price_alerts (user_id, created_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS idx_price_alerts_active_owned_unique
  ON price_alerts (user_id, phone_id, target_price, COALESCE(store, 'any'::text))
  WHERE is_active = true
    AND triggered_at IS NULL
    AND user_id IS NOT NULL;

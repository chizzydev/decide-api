ALTER TABLE price_alerts
  ADD COLUMN IF NOT EXISTS variant_id BIGINT REFERENCES phone_variants (id) ON DELETE SET NULL;

DROP INDEX IF EXISTS idx_price_alerts_active_owned_unique;

CREATE UNIQUE INDEX IF NOT EXISTS idx_price_alerts_active_owned_unique
  ON price_alerts (
    user_id,
    phone_id,
    COALESCE(variant_id, -1),
    target_price,
    COALESCE(store, 'any'::text)
  )
  WHERE is_active = true
    AND triggered_at IS NULL
    AND user_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_price_alerts_phone_variant_active
  ON price_alerts (phone_id, variant_id, is_active);

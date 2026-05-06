-- Preserve real movement for trusted-store and marketplace radar.
-- Prices were originally documented as append-only, but later variant work
-- reintroduced a unique current-row constraint. Drop it so sync can keep
-- meaningful historical snapshots when prices change.

ALTER TABLE prices
  DROP CONSTRAINT IF EXISTS prices_phone_variant_store_key;

DROP INDEX IF EXISTS prices_phone_variant_store_key;

CREATE INDEX IF NOT EXISTS idx_prices_phone_variant_store_scraped
  ON prices (phone_id, variant_id, store, scraped_at DESC);

ALTER TABLE marketplace_offers
  ADD COLUMN IF NOT EXISTS previous_price_ngn INTEGER,
  ADD COLUMN IF NOT EXISTS previous_scraped_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_marketplace_offers_active_movement
  ON marketplace_offers (source, is_active, previous_price_ngn, price_ngn, scraped_at DESC);

COMMENT ON COLUMN marketplace_offers.previous_price_ngn IS
  'Previous observed price for the same marketplace listing URL, used only for marketplace movement signals.';

COMMENT ON COLUMN marketplace_offers.previous_scraped_at IS
  'Timestamp of the previous observed marketplace listing price before the latest refresh.';

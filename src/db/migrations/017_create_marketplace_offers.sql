-- Marketplace offers are buyer-signal data, not trusted current retail prices.
-- Jumia/Slot remain the only stores allowed to power best-price, alerts, deals, and verdict pricing.

CREATE TABLE IF NOT EXISTS marketplace_offers (
  id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  phone_id         BIGINT NOT NULL REFERENCES phones (id) ON DELETE CASCADE,
  variant_id       INTEGER REFERENCES phone_variants (id) ON DELETE SET NULL,
  source           TEXT NOT NULL,
  listing_title    TEXT NOT NULL,
  price_ngn        INTEGER NOT NULL,
  url              TEXT NOT NULL,
  location         TEXT,
  condition_label  TEXT,
  seller_type      TEXT,
  confidence_score INTEGER NOT NULL DEFAULT 0,
  trust_label      TEXT NOT NULL DEFAULT 'marketplace',
  is_active        BOOLEAN NOT NULL DEFAULT true,
  scraped_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS marketplace_offers_source_url_unique
  ON marketplace_offers (source, url);

CREATE INDEX IF NOT EXISTS idx_marketplace_offers_phone_scraped
  ON marketplace_offers (phone_id, scraped_at DESC);

CREATE INDEX IF NOT EXISTS idx_marketplace_offers_variant_scraped
  ON marketplace_offers (variant_id, scraped_at DESC)
  WHERE variant_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_marketplace_offers_active_source
  ON marketplace_offers (source, is_active);

ALTER TABLE marketplace_offers ENABLE ROW LEVEL SECURITY;

COMMENT ON TABLE marketplace_offers IS 'Marketplace/listing signals such as Jiji. Not trusted retail current prices.';
COMMENT ON COLUMN marketplace_offers.trust_label IS 'Always separate from trusted retail prices; use as marketplace or used-price signal only.';

-- High-read public catalog, detail, price-radar, and marketplace lanes.
-- These indexes match existing WHERE/ORDER BY shapes without changing data.

CREATE INDEX IF NOT EXISTS idx_brands_active_slug
  ON brands (is_active, slug);

CREATE INDEX IF NOT EXISTS idx_phones_active_brand_name
  ON phones (is_active, brand_id, name);

CREATE INDEX IF NOT EXISTS idx_phones_active_os_featured_name
  ON phones (is_active, os_type, is_featured DESC, showcase_priority DESC, name);

CREATE INDEX IF NOT EXISTS idx_phones_active_name
  ON phones (name)
  WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_prices_current_lookup
  ON prices (phone_id, store, (COALESCE(variant_id, -1)), scraped_at DESC, price_ngn)
  WHERE price_ngn > 0 AND is_valid = true AND store IN ('jumia', 'slot');

CREATE INDEX IF NOT EXISTS idx_prices_history_lookup
  ON prices (phone_id, store, variant_id, scraped_at)
  WHERE price_ngn > 0 AND is_valid = true;

CREATE INDEX IF NOT EXISTS idx_prices_radar_window
  ON prices (store, phone_id, (COALESCE(variant_id, -1)), scraped_at DESC)
  WHERE price_ngn > 0 AND is_valid = true AND store IN ('jumia', 'slot');

CREATE INDEX IF NOT EXISTS idx_phone_variants_active_phone_sort
  ON phone_variants (phone_id, is_active, is_default DESC, storage_gb, ram_gb, id);

CREATE INDEX IF NOT EXISTS idx_marketplace_offers_active_phone_rank
  ON marketplace_offers (phone_id, source, is_active, confidence_score DESC, price_ngn, scraped_at DESC);

CREATE INDEX IF NOT EXISTS idx_marketplace_offers_active_leads_rank
  ON marketplace_offers (source, is_active, scraped_at DESC, confidence_score DESC, price_ngn)
  WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_audit_events_marketplace_attempts
  ON audit_events (event, created_at DESC)
  WHERE event IN ('marketplace.jiji_sync_completed', 'marketplace.jiji_sync_failed');


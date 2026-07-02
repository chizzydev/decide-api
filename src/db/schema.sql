-- =============================================================
-- decide_db schema
-- PostgreSQL 15+
-- All tables use BIGINT GENERATED ALWAYS AS IDENTITY for PKs
-- Timestamps are always timestamptz (timezone-aware)
-- =============================================================


-- =============================================================
-- BRANDS
-- One row per phone manufacturer we support
-- =============================================================

CREATE TABLE brands (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name        TEXT NOT NULL,                -- e.g. "Samsung"
  slug        TEXT NOT NULL UNIQUE,         -- e.g. "samsung"
  os_type     TEXT NOT NULL,                -- "android" | "ios"
  logo_url    TEXT,                         -- path to SVG in public/images/brands/
  is_active   BOOLEAN NOT NULL DEFAULT true, -- false = hidden from UI
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_brands_slug ON brands (slug);
CREATE INDEX idx_brands_os_type ON brands (os_type);

COMMENT ON TABLE brands IS 'Phone manufacturers supported by Decide';
COMMENT ON COLUMN brands.os_type IS 'android or ios — determines flow path in assistant';
COMMENT ON COLUMN brands.is_active IS 'Set false to hide brand without deleting data';


-- =============================================================
-- PHONES
-- One row per phone model
-- Specs are stored as individual columns — not JSONB —
-- because we query and compare individual specs directly
-- =============================================================

CREATE TABLE phones (
  id                    BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  brand_id              BIGINT NOT NULL REFERENCES brands (id),
  name                  TEXT NOT NULL,          -- e.g. "Samsung Galaxy A55"
  slug                  TEXT NOT NULL UNIQUE,   -- e.g. "samsung-galaxy-a55"
  os_type               TEXT NOT NULL,          -- "android" | "ios"
  os_version            TEXT,                   -- e.g. "Android 14" | "iOS 17"

  -- Display
  display_size_inches   NUMERIC(3, 1),          -- e.g. 6.6
  display_type          TEXT,                   -- e.g. "Super AMOLED"
  display_resolution    TEXT,                   -- e.g. "1080 x 2340"
  refresh_rate_hz       SMALLINT,               -- e.g. 120

  -- Processor
  chipset               TEXT,                   -- e.g. "Exynos 1480"
  cpu_cores             SMALLINT,
  cpu_description       TEXT,                   -- e.g. "Octa-core 2.75GHz"
  gpu                   TEXT,

  -- Memory
  ram_gb                SMALLINT,               -- e.g. 8
  storage_gb            SMALLINT,               -- Base storage option in GB
  has_expandable_storage BOOLEAN DEFAULT false,

  -- Camera
  main_camera_mp        SMALLINT,               -- Main rear camera in MP
  camera_setup          TEXT,                   -- e.g. "Triple 50MP + 12MP + 5MP"
  selfie_camera_mp      SMALLINT,
  has_4k_video          BOOLEAN DEFAULT false,

  -- Battery
  battery_mah           SMALLINT,               -- e.g. 5000
  charging_speed_w      SMALLINT,               -- e.g. 25 (watts)
  has_wireless_charging BOOLEAN DEFAULT false,

  -- Build
  build_material        TEXT,                   -- e.g. "Glass front, aluminum frame"
  weight_grams          SMALLINT,
  has_ip_rating         BOOLEAN DEFAULT false,
  ip_rating             TEXT,                   -- e.g. "IP67" — null if none

  -- Connectivity
  has_5g                BOOLEAN DEFAULT false,
  has_nfc               BOOLEAN DEFAULT false,
  has_dual_sim          BOOLEAN DEFAULT true,

  -- Software support
  android_updates_years SMALLINT,               -- Guaranteed OS update years. null for iOS
  security_updates_years SMALLINT,

  -- Our scoring (1-10) — set manually or via algorithm
  -- These power the recommendation engine
  score_battery         SMALLINT NOT NULL DEFAULT 5,
  score_camera          SMALLINT NOT NULL DEFAULT 5,
  score_performance     SMALLINT NOT NULL DEFAULT 5,
  score_build           SMALLINT NOT NULL DEFAULT 5,
  score_value           SMALLINT NOT NULL DEFAULT 5, -- value for money

  -- Nigerian market context
  gray_market_risk      TEXT NOT NULL DEFAULT 'low', -- "low" | "medium" | "high"
  gray_market_note      TEXT,     -- specific warning e.g. "Unverified units at CV"
  local_support_quality TEXT,     -- "good" | "fair" | "poor"
  local_support_note    TEXT,     -- e.g. "Slot has official service centres"

  -- Meta
  image_url             TEXT,
  is_active             BOOLEAN NOT NULL DEFAULT true,
  is_featured           BOOLEAN NOT NULL DEFAULT false,
  released_year         SMALLINT,
  source_id             TEXT,     -- ID from GSMArena API for sync purposes

  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_phones_slug ON phones (slug);
CREATE INDEX idx_phones_brand_id ON phones (brand_id);
CREATE INDEX idx_phones_os_type ON phones (os_type);
CREATE INDEX idx_phones_is_active ON phones (is_active);
CREATE UNIQUE INDEX idx_phones_active_brand_name_unique
  ON phones (brand_id, LOWER(name))
  WHERE is_active = true;

-- Composite index — most common query pattern in the assistant flow
CREATE INDEX idx_phones_os_active ON phones (os_type, is_active);

COMMENT ON TABLE phones IS 'All phone models tracked by Decide';
COMMENT ON COLUMN phones.score_battery IS '1-10 score set by admin or sync job. Powers recommendation engine';
COMMENT ON COLUMN phones.gray_market_risk IS 'Nigerian market specific — low, medium, or high counterfeit risk';
COMMENT ON COLUMN phones.source_id IS 'GSMArena device ID used to sync and refresh specs';


-- =============================================================
-- PRICES
-- Tracks Nigerian market prices per phone per store
-- Updated by the price scraping cron job every 6 hours
-- Separate table so we keep price history over time
-- =============================================================

CREATE TABLE prices (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  phone_id    BIGINT NOT NULL REFERENCES phones (id),
  store       TEXT NOT NULL,        -- trusted retail source, currently "jumia" | "slot"
  price_ngn   INTEGER NOT NULL,     -- Price in Naira — no decimals for currency
  url         TEXT,                 -- Direct product URL on that store
  in_stock    BOOLEAN NOT NULL DEFAULT true,
  scraped_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_prices_phone_id ON prices (phone_id);
CREATE INDEX idx_prices_store ON prices (store);

-- This index makes "latest price per phone per store" queries fast
CREATE INDEX idx_prices_phone_store_scraped ON prices (phone_id, store, scraped_at DESC);

COMMENT ON TABLE prices IS 'Nigerian store prices scraped every 6 hours. Rows are appended not updated — preserves price history';
COMMENT ON COLUMN prices.price_ngn IS 'Price in Nigerian Naira. Integer — no kobo needed at this scale';


-- =============================================================
-- MARKETPLACE_OFFERS
-- Buyer-signal listings from marketplace sources such as Jiji.
-- Never used as trusted current retail prices.
-- =============================================================

CREATE TABLE marketplace_offers (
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

CREATE UNIQUE INDEX marketplace_offers_source_url_unique
  ON marketplace_offers (source, url);

CREATE INDEX idx_marketplace_offers_phone_scraped
  ON marketplace_offers (phone_id, scraped_at DESC);

CREATE INDEX idx_marketplace_offers_variant_scraped
  ON marketplace_offers (variant_id, scraped_at DESC)
  WHERE variant_id IS NOT NULL;

CREATE INDEX idx_marketplace_offers_active_source
  ON marketplace_offers (source, is_active);

COMMENT ON TABLE marketplace_offers IS 'Marketplace/listing signals such as Jiji. Not trusted retail current prices.';
COMMENT ON COLUMN marketplace_offers.trust_label IS 'Always separate from trusted retail prices; use as marketplace or used-price signal only.';


-- =============================================================
-- PRICE_ALERTS
-- Users set a target price for a phone
-- alertChecker cron job checks this table every 6 hours
-- =============================================================

CREATE TABLE price_alerts (
  id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  phone_id        BIGINT NOT NULL REFERENCES phones (id),
  user_id         UUID REFERENCES users (id) ON DELETE CASCADE,
  email           TEXT NOT NULL,
  target_price    INTEGER NOT NULL,   -- Alert fires when any store hits this price
  store           TEXT,               -- null = any trusted store | "jumia" | "slot" | "jiji" marketplace opt-in
  nearby_deals_enabled BOOLEAN NOT NULL DEFAULT false,
  marketplace_alerts_enabled BOOLEAN NOT NULL DEFAULT false,
  max_above_target_percent INTEGER NOT NULL DEFAULT 0 CHECK (max_above_target_percent BETWEEN 0 AND 25),
  is_active       BOOLEAN NOT NULL DEFAULT true,
  triggered_at    TIMESTAMPTZ,        -- Set when alert fires. null = not yet fired
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_price_alerts_phone_id ON price_alerts (phone_id);
CREATE INDEX idx_price_alerts_email ON price_alerts (email);
CREATE INDEX idx_price_alerts_user_id ON price_alerts (user_id);
CREATE INDEX idx_price_alerts_user_created ON price_alerts (user_id, created_at DESC);

-- Partial index — only index active alerts since that's all we query in the cron job
CREATE INDEX idx_price_alerts_active ON price_alerts (phone_id, target_price)
  WHERE is_active = true;

CREATE UNIQUE INDEX idx_price_alerts_active_owned_unique
  ON price_alerts (user_id, phone_id, target_price, COALESCE(store, 'any'::text))
  WHERE is_active = true
    AND triggered_at IS NULL
    AND user_id IS NOT NULL;

COMMENT ON TABLE price_alerts IS 'User price alert subscriptions. Checked every 6 hours by alertChecker job';
COMMENT ON COLUMN price_alerts.store IS 'null means alert fires when ANY store hits the target price';
COMMENT ON COLUMN price_alerts.triggered_at IS 'Populated when email is sent. Used to avoid duplicate alerts';
COMMENT ON COLUMN price_alerts.user_id IS 'Authenticated Decide account that owns the alert. Null only for legacy rows pending migration.';

CREATE TABLE alert_notifications (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  alert_id BIGINT NOT NULL REFERENCES price_alerts (id) ON DELETE CASCADE,
  user_id UUID REFERENCES users (id) ON DELETE CASCADE,
  matched_phone_id BIGINT NOT NULL REFERENCES phones (id),
  matched_variant_id BIGINT REFERENCES phone_variants (id),
  source TEXT NOT NULL CHECK (source IN ('jumia', 'slot', 'jiji')),
  alert_kind TEXT NOT NULL CHECK (alert_kind IN ('exact_trusted', 'exact_marketplace', 'nearby_trusted', 'nearby_marketplace')),
  verdict TEXT NOT NULL CHECK (verdict IN ('buy_now', 'wait', 'risky', 'better_alternative', 'marketplace_lead')),
  current_price INTEGER NOT NULL,
  target_price INTEGER NOT NULL,
  store_url TEXT,
  notification_key TEXT NOT NULL,
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_alert_notifications_alert_created ON alert_notifications (alert_id, created_at DESC);
CREATE INDEX idx_alert_notifications_user_created ON alert_notifications (user_id, created_at DESC);
CREATE UNIQUE INDEX idx_alert_notifications_key_unique ON alert_notifications (notification_key);


-- =============================================================
-- PHONE_SEARCH_ALIASES
-- Canonical phone names stay seed-authoritative.
-- Store-facing wording differences live here instead.
-- =============================================================

CREATE TABLE phone_search_aliases (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  phone_id    BIGINT NOT NULL REFERENCES phones (id) ON DELETE CASCADE,
  alias       TEXT NOT NULL,
  usage       TEXT NOT NULL DEFAULT 'all'
              CHECK (usage IN ('all', 'price', 'image')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_phone_search_aliases_phone_id ON phone_search_aliases (phone_id);
CREATE INDEX idx_phone_search_aliases_usage ON phone_search_aliases (usage);
CREATE UNIQUE INDEX idx_phone_search_aliases_phone_usage_alias_unique
  ON phone_search_aliases (phone_id, usage, LOWER(alias));

COMMENT ON TABLE phone_search_aliases IS 'Retailer/store search aliases for a phone. Keeps canonical names separate from retailer wording.';
COMMENT ON COLUMN phone_search_aliases.usage IS 'all = shared by price and image scraping, price = price-only, image = image-only';


-- =============================================================
-- PHONE_TAGS
-- Simple tagging system for phones
-- e.g. "Best Battery", "Great Camera", "Budget Pick"
-- Used in result cards and browsing filters
-- =============================================================

CREATE TABLE phone_tags (
  id        BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  phone_id  BIGINT NOT NULL REFERENCES phones (id),
  tag       TEXT NOT NULL
);

CREATE INDEX idx_phone_tags_phone_id ON phone_tags (phone_id);
CREATE INDEX idx_phone_tags_tag ON phone_tags (tag);

COMMENT ON TABLE phone_tags IS 'Display tags shown on result cards. e.g. Best Battery, Gray Market Risk';


-- =============================================================
-- MOBILE_AUTH_SESSIONS
-- Refresh-token-backed mobile sessions
-- Access tokens stay short-lived and signed.
-- Refresh tokens are stored hashed so the raw token never lives in the database.
-- =============================================================

CREATE TABLE IF NOT EXISTS mobile_auth_sessions (
  id                  UUID PRIMARY KEY,
  user_id             UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  refresh_token_hash  TEXT NOT NULL UNIQUE,
  expires_at          TIMESTAMPTZ NOT NULL,
  revoked_at          TIMESTAMPTZ,
  last_used_at        TIMESTAMPTZ,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_mobile_auth_sessions_user_id
  ON mobile_auth_sessions (user_id);

CREATE INDEX IF NOT EXISTS idx_mobile_auth_sessions_expires_at
  ON mobile_auth_sessions (expires_at);

-- =============================================================
-- USERS GOOGLE IDENTITY HARDENING
-- Persist Google's stable subject identifier so provider auth is not matched by email alone.
-- =============================================================

ALTER TABLE IF EXISTS users
  ADD COLUMN IF NOT EXISTS google_sub TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_google_sub_unique
  ON users (google_sub)
  WHERE google_sub IS NOT NULL;

-- =============================================================
-- USERS EMAIL VERIFICATION
-- Brand-new credentials users must verify email before sign-in.
-- Existing users are grandfathered by migration 025.
-- =============================================================

ALTER TABLE IF EXISTS users
  ADD COLUMN IF NOT EXISTS email_verified_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS email_verification_token TEXT,
  ADD COLUMN IF NOT EXISTS email_verification_expires TIMESTAMPTZ;

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_verification_token_unique
  ON users (email_verification_token)
  WHERE email_verification_token IS NOT NULL;

-- =============================================================
-- AUDIT_EVENTS
-- Structured security/event log for account-sensitive actions.
-- =============================================================

CREATE TABLE IF NOT EXISTS audit_events (
  id              UUID PRIMARY KEY,
  level           TEXT NOT NULL,
  event           TEXT NOT NULL,
  actor_user_id   UUID REFERENCES users (id) ON DELETE SET NULL,
  actor_email     TEXT,
  actor_provider  TEXT,
  session_id      UUID,
  request_method  TEXT,
  request_path    TEXT,
  ip_address      TEXT,
  user_agent      TEXT,
  metadata        JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_events_event
  ON audit_events (event);

CREATE INDEX IF NOT EXISTS idx_audit_events_actor_user_id
  ON audit_events (actor_user_id);

CREATE INDEX IF NOT EXISTS idx_audit_events_created_at
  ON audit_events (created_at DESC);

-- =============================================================
-- ANALYTICS_EVENTS
-- Privacy-friendly product analytics without raw IP/user-agent.
-- =============================================================

CREATE TABLE IF NOT EXISTS analytics_events (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  event_name  TEXT NOT NULL,
  path        TEXT,
  referrer    TEXT,
  source      TEXT NOT NULL DEFAULT 'web',
  session_id  TEXT,
  user_id     UUID REFERENCES users (id) ON DELETE SET NULL,
  metadata    JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_analytics_events_created_at
  ON analytics_events (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_analytics_events_event_created_at
  ON analytics_events (event_name, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_analytics_events_session_created_at
  ON analytics_events (session_id, created_at DESC)
  WHERE session_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_analytics_events_path_created_at
  ON analytics_events (path, created_at DESC)
  WHERE path IS NOT NULL;

-- =============================================================
-- FUNCTION: update_updated_at
-- Automatically keeps updated_at current on any row update
-- Applied to brands and phones tables
-- =============================================================

CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

CREATE TRIGGER brands_updated_at
  BEFORE UPDATE ON brands
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER phones_updated_at
  BEFORE UPDATE ON phones
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER phone_search_aliases_updated_at
  BEFORE UPDATE ON phone_search_aliases
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER mobile_auth_sessions_updated_at
  BEFORE UPDATE ON mobile_auth_sessions
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

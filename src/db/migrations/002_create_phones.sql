-- decide-api/src/db/migrations/002_create_phones.sql

CREATE TABLE phones (
  id                      BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  brand_id                BIGINT NOT NULL REFERENCES brands (id),
  name                    TEXT NOT NULL,
  slug                    TEXT NOT NULL UNIQUE,
  os_type                 TEXT NOT NULL,
  os_version              TEXT,

  -- Display
  display_size_inches     NUMERIC(3, 1),
  display_type            TEXT,
  display_resolution      TEXT,
  refresh_rate_hz         SMALLINT,

  -- Processor
  chipset                 TEXT,
  cpu_cores               SMALLINT,
  cpu_description         TEXT,
  gpu                     TEXT,

  -- Memory
  ram_gb                  SMALLINT,
  storage_gb              SMALLINT,
  has_expandable_storage  BOOLEAN DEFAULT false,

  -- Camera
  main_camera_mp          SMALLINT,
  camera_setup            TEXT,
  selfie_camera_mp        SMALLINT,
  has_4k_video            BOOLEAN DEFAULT false,

  -- Battery
  battery_mah             SMALLINT,
  charging_speed_w        SMALLINT,
  has_wireless_charging   BOOLEAN DEFAULT false,

  -- Build
  build_material          TEXT,
  weight_grams            SMALLINT,
  has_ip_rating           BOOLEAN DEFAULT false,
  ip_rating               TEXT,

  -- Connectivity
  has_5g                  BOOLEAN DEFAULT false,
  has_nfc                 BOOLEAN DEFAULT false,
  has_dual_sim            BOOLEAN DEFAULT true,

  -- Software support
  android_updates_years   SMALLINT,
  security_updates_years  SMALLINT,

  -- Scores 1–10
  score_battery           SMALLINT NOT NULL DEFAULT 5,
  score_camera            SMALLINT NOT NULL DEFAULT 5,
  score_performance       SMALLINT NOT NULL DEFAULT 5,
  score_build             SMALLINT NOT NULL DEFAULT 5,
  score_value             SMALLINT NOT NULL DEFAULT 5,

  -- Nigerian market context
  gray_market_risk        TEXT NOT NULL DEFAULT 'low',
  gray_market_note        TEXT,
  local_support_quality   TEXT,
  local_support_note      TEXT,

  -- Meta
  image_url               TEXT,
  is_active               BOOLEAN NOT NULL DEFAULT true,
  is_featured             BOOLEAN NOT NULL DEFAULT false,
  released_year           SMALLINT,
  source_id               TEXT,

  created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_phones_slug ON phones (slug);
CREATE INDEX idx_phones_brand_id ON phones (brand_id);
CREATE INDEX idx_phones_os_type ON phones (os_type);
CREATE INDEX idx_phones_is_active ON phones (is_active);
CREATE INDEX idx_phones_os_active ON phones (os_type, is_active);

COMMENT ON TABLE phones IS 'All phone models tracked by Decide';
COMMENT ON COLUMN phones.score_battery IS '1-10 score set by admin or sync job. Powers recommendation engine';
COMMENT ON COLUMN phones.gray_market_risk IS 'Nigerian market specific — low, medium, or high counterfeit risk';
COMMENT ON COLUMN phones.source_id IS 'GSMArena device ID used to sync and refresh specs';
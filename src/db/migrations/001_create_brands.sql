-- decide-api/src/db/migrations/001_create_brands.sql

CREATE TABLE brands (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name        TEXT NOT NULL,
  slug        TEXT NOT NULL UNIQUE,
  os_type     TEXT NOT NULL,
  logo_url    TEXT,
  is_active   BOOLEAN NOT NULL DEFAULT true,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_brands_slug ON brands (slug);
CREATE INDEX idx_brands_os_type ON brands (os_type);

COMMENT ON TABLE brands IS 'Phone manufacturers supported by Decide';
COMMENT ON COLUMN brands.os_type IS 'android or ios — determines flow path in assistant';
COMMENT ON COLUMN brands.is_active IS 'Set false to hide brand without deleting data';
-- First-class store/search aliases for phones.
-- Canonical phone names stay seed-authoritative; aliases capture retailer wording.

CREATE TABLE IF NOT EXISTS phone_search_aliases (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  phone_id    BIGINT NOT NULL REFERENCES phones (id) ON DELETE CASCADE,
  alias       TEXT NOT NULL,
  usage       TEXT NOT NULL DEFAULT 'all'
              CHECK (usage IN ('all', 'price', 'image')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_phone_search_aliases_phone_id
  ON phone_search_aliases (phone_id);

CREATE INDEX IF NOT EXISTS idx_phone_search_aliases_usage
  ON phone_search_aliases (usage);

CREATE UNIQUE INDEX IF NOT EXISTS idx_phone_search_aliases_phone_usage_alias_unique
  ON phone_search_aliases (phone_id, usage, LOWER(alias));

DROP TRIGGER IF EXISTS phone_search_aliases_updated_at ON phone_search_aliases;

CREATE TRIGGER phone_search_aliases_updated_at
  BEFORE UPDATE ON phone_search_aliases
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

ALTER TABLE phone_search_aliases ENABLE ROW LEVEL SECURITY;

COMMENT ON TABLE phone_search_aliases IS
  'Retailer-facing search aliases for phones. Keeps canonical seed names separate from store wording.';

COMMENT ON COLUMN phone_search_aliases.usage IS
  'all = shared by price and image scraping, price = price-only retry term, image = image-only retry term.';

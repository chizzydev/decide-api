-- decide-api/src/db/migrations/003_create_prices.sql

CREATE TABLE prices (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  phone_id    BIGINT NOT NULL REFERENCES phones (id),
  store       TEXT NOT NULL,
  price_ngn   INTEGER NOT NULL,
  url         TEXT,
  in_stock    BOOLEAN NOT NULL DEFAULT true,
  scraped_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_prices_phone_id ON prices (phone_id);
CREATE INDEX idx_prices_store ON prices (store);
CREATE INDEX idx_prices_phone_store_scraped ON prices (phone_id, store, scraped_at DESC);

COMMENT ON TABLE prices IS 'Nigerian store prices scraped every 6 hours. Rows are appended not updated — preserves price history';
COMMENT ON COLUMN prices.price_ngn IS 'Price in Nigerian Naira. Integer — no kobo needed at this scale';
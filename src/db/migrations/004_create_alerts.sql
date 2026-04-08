-- decide-api/src/db/migrations/004_create_alerts.sql

CREATE TABLE price_alerts (
  id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  phone_id      BIGINT NOT NULL REFERENCES phones (id),
  email         TEXT NOT NULL,
  target_price  INTEGER NOT NULL,
  store         TEXT,
  is_active     BOOLEAN NOT NULL DEFAULT true,
  triggered_at  TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_price_alerts_phone_id ON price_alerts (phone_id);
CREATE INDEX idx_price_alerts_email ON price_alerts (email);
CREATE INDEX idx_price_alerts_active ON price_alerts (phone_id, target_price)
  WHERE is_active = true;

COMMENT ON TABLE price_alerts IS 'User price alert subscriptions. Checked every 6 hours by alertChecker job';
COMMENT ON COLUMN price_alerts.store IS 'null means alert fires when ANY store hits the target price';
COMMENT ON COLUMN price_alerts.triggered_at IS 'Populated when email is sent. Used to avoid duplicate alerts';
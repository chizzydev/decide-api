-- decide-api/src/db/migrations/005_create_tags_and_triggers.sql

CREATE TABLE phone_tags (
  id        BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  phone_id  BIGINT NOT NULL REFERENCES phones (id),
  tag       TEXT NOT NULL
);

CREATE INDEX idx_phone_tags_phone_id ON phone_tags (phone_id);
CREATE INDEX idx_phone_tags_tag ON phone_tags (tag);

COMMENT ON TABLE phone_tags IS 'Display tags shown on result cards. e.g. Best Battery, Gray Market Risk';

-- Automatically keeps updated_at current on any row update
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
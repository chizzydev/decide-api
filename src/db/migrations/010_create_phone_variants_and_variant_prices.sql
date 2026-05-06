CREATE TABLE IF NOT EXISTS phone_variants (
  id SERIAL PRIMARY KEY,
  phone_id INTEGER NOT NULL REFERENCES phones(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  ram_gb INTEGER,
  storage_gb INTEGER,
  is_default BOOLEAN NOT NULL DEFAULT false,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_phone_variants_phone_label
  ON phone_variants (phone_id, label);

CREATE UNIQUE INDEX IF NOT EXISTS idx_phone_variants_default_phone
  ON phone_variants (phone_id)
  WHERE is_default = true;

INSERT INTO phone_variants (phone_id, label, ram_gb, storage_gb, is_default, is_active)
SELECT
  p.id,
  CASE
    WHEN p.storage_gb IS NOT NULL AND p.ram_gb IS NOT NULL THEN p.storage_gb::text || 'GB / ' || p.ram_gb::text || 'GB RAM'
    WHEN p.storage_gb IS NOT NULL THEN p.storage_gb::text || 'GB'
    WHEN p.ram_gb IS NOT NULL THEN p.ram_gb::text || 'GB RAM'
    ELSE 'Default variant'
  END AS label,
  p.ram_gb,
  p.storage_gb,
  true,
  true
FROM phones p
WHERE NOT EXISTS (
  SELECT 1
  FROM phone_variants pv
  WHERE pv.phone_id = p.id
);

ALTER TABLE prices
  ADD COLUMN IF NOT EXISTS variant_id INTEGER REFERENCES phone_variants(id) ON DELETE CASCADE;

UPDATE prices pr
SET variant_id = pv.id
FROM phone_variants pv
WHERE pv.phone_id = pr.phone_id
  AND pv.is_default = true
  AND pr.variant_id IS NULL;

ALTER TABLE prices
  ALTER COLUMN variant_id SET NOT NULL;

ALTER TABLE prices
  DROP CONSTRAINT IF EXISTS prices_phone_id_store_key;

DROP INDEX IF EXISTS idx_prices_phone_store;
DROP INDEX IF EXISTS prices_phone_id_store_idx;
DROP INDEX IF EXISTS prices_phone_store_unique;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'prices_phone_variant_store_key'
      AND conrelid = 'prices'::regclass
  ) THEN
    ALTER TABLE prices
      ADD CONSTRAINT prices_phone_variant_store_key UNIQUE (phone_id, variant_id, store);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_prices_variant_id ON prices (variant_id);

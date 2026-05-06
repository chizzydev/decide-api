ALTER TABLE phones
  ADD COLUMN IF NOT EXISTS manual_image_url TEXT,
  ADD COLUMN IF NOT EXISTS manual_image_note TEXT,
  ADD COLUMN IF NOT EXISTS exclude_from_price_attention BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS price_attention_note TEXT;

CREATE INDEX IF NOT EXISTS idx_phones_price_attention_excluded
  ON phones (is_active, exclude_from_price_attention);

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'phones'
      AND column_name = 'image_source'
  ) THEN
    EXECUTE $sql$
      UPDATE phones
      SET manual_image_url = image_url
      WHERE (manual_image_url IS NULL OR BTRIM(manual_image_url) = '')
        AND image_source = 'manual'
        AND image_url IS NOT NULL
        AND BTRIM(image_url) <> ''
    $sql$;
  END IF;
END $$;

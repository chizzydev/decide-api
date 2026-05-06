-- Prevent two active live phone rows from sharing the same brand + model name.
-- Inactive merged-history rows remain allowed because this index is partial.

CREATE UNIQUE INDEX IF NOT EXISTS idx_phones_active_brand_name_unique
  ON phones (brand_id, LOWER(name))
  WHERE is_active = true;

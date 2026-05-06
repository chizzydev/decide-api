ALTER TABLE phones
ADD COLUMN showcase_priority INTEGER NOT NULL DEFAULT 0;

CREATE INDEX idx_phones_featured_showcase
  ON phones (is_featured, showcase_priority DESC, name ASC);

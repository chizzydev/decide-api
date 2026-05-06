DO $$
DECLARE
  legacy_constraint RECORD;
  legacy_index RECORD;
BEGIN
  FOR legacy_constraint IN
    SELECT c.conname
    FROM pg_constraint c
    WHERE c.conrelid = 'prices'::regclass
      AND c.contype = 'u'
      AND (
        SELECT string_agg(a.attname, ', ' ORDER BY key_cols.ordinality)
        FROM unnest(c.conkey) WITH ORDINALITY AS key_cols(attnum, ordinality)
        JOIN pg_attribute a
          ON a.attrelid = c.conrelid
         AND a.attnum = key_cols.attnum
      ) = 'phone_id, store'
  LOOP
    EXECUTE format(
      'ALTER TABLE prices DROP CONSTRAINT IF EXISTS %I',
      legacy_constraint.conname
    );
  END LOOP;

  FOR legacy_index IN
    SELECT index_class.relname AS index_name
    FROM pg_index idx
    JOIN pg_class table_class
      ON table_class.oid = idx.indrelid
    JOIN pg_namespace table_ns
      ON table_ns.oid = table_class.relnamespace
    JOIN pg_class index_class
      ON index_class.oid = idx.indexrelid
    LEFT JOIN pg_constraint c
      ON c.conindid = idx.indexrelid
    WHERE table_ns.nspname = 'public'
      AND table_class.relname = 'prices'
      AND idx.indisunique = true
      AND c.oid IS NULL
      AND idx.indpred IS NULL
      AND idx.indnkeyatts = 2
      AND (
        SELECT string_agg(a.attname, ', ' ORDER BY key_cols.ordinality)
        FROM unnest(idx.indkey[0:idx.indnkeyatts - 1]) WITH ORDINALITY AS key_cols(attnum, ordinality)
        JOIN pg_attribute a
          ON a.attrelid = table_class.oid
         AND a.attnum = key_cols.attnum
      ) = 'phone_id, store'
  LOOP
    EXECUTE format('DROP INDEX IF EXISTS %I', legacy_index.index_name);
  END LOOP;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'prices_phone_variant_store_key'
      AND conrelid = 'prices'::regclass
  ) THEN
    ALTER TABLE prices
      ADD CONSTRAINT prices_phone_variant_store_key
      UNIQUE (phone_id, variant_id, store);
  END IF;
END $$;

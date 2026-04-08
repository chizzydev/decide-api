ALTER TABLE users
  ADD COLUMN IF NOT EXISTS google_sub TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_google_sub_unique
  ON users (google_sub)
  WHERE google_sub IS NOT NULL;

COMMENT ON COLUMN users.google_sub IS
  'Stable Google subject identifier. Used to bind Google sign-in to provider identity instead of email alone.';

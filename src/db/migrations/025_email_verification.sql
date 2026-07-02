ALTER TABLE IF EXISTS users
  ADD COLUMN IF NOT EXISTS email_verified_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS email_verification_token TEXT,
  ADD COLUMN IF NOT EXISTS email_verification_expires TIMESTAMPTZ;

UPDATE users
SET email_verified_at = COALESCE(email_verified_at, created_at, NOW())
WHERE email_verified_at IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_verification_token_unique
  ON users (email_verification_token)
  WHERE email_verification_token IS NOT NULL;

COMMENT ON COLUMN users.email_verified_at IS
  'Set for verified accounts. Existing users are grandfathered by migration.';

COMMENT ON COLUMN users.email_verification_token IS
  'One-time token for brand-new password account email verification.';

COMMENT ON COLUMN users.email_verification_expires IS
  'Expiry timestamp for the email verification token.';

DROP INDEX IF EXISTS idx_audit_events_marketplace_attempts;

CREATE INDEX IF NOT EXISTS idx_audit_events_marketplace_attempts
  ON audit_events (event, created_at DESC)
  WHERE event IN (
    'marketplace.jiji_sync_completed',
    'marketplace.jiji_sync_failed',
    'marketplace.jiji_browser_sync_completed',
    'marketplace.jiji_browser_sync_failed'
  );

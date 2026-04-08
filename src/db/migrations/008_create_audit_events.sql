CREATE TABLE IF NOT EXISTS audit_events (
  id              UUID PRIMARY KEY,
  level           TEXT NOT NULL,
  event           TEXT NOT NULL,
  actor_user_id   UUID REFERENCES users (id) ON DELETE SET NULL,
  actor_email     TEXT,
  actor_provider  TEXT,
  session_id      UUID,
  request_method  TEXT,
  request_path    TEXT,
  ip_address      TEXT,
  user_agent      TEXT,
  metadata        JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_events_event
  ON audit_events (event);

CREATE INDEX IF NOT EXISTS idx_audit_events_actor_user_id
  ON audit_events (actor_user_id);

CREATE INDEX IF NOT EXISTS idx_audit_events_created_at
  ON audit_events (created_at DESC);

COMMENT ON TABLE audit_events IS
  'Structured audit trail for Decide security-sensitive actions such as auth, alerts, reviews, and account deletion.';

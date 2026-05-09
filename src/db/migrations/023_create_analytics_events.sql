-- 023_create_analytics_events.sql
-- Privacy-friendly first-party analytics for Decide.
-- Stores product behavior signals without raw IP addresses or user agents.

CREATE TABLE IF NOT EXISTS analytics_events (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  event_name  TEXT NOT NULL,
  path        TEXT,
  referrer    TEXT,
  source      TEXT NOT NULL DEFAULT 'web',
  session_id  TEXT,
  user_id     UUID REFERENCES users (id) ON DELETE SET NULL,
  metadata    JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_analytics_events_created_at
  ON analytics_events (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_analytics_events_event_created_at
  ON analytics_events (event_name, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_analytics_events_session_created_at
  ON analytics_events (session_id, created_at DESC)
  WHERE session_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_analytics_events_path_created_at
  ON analytics_events (path, created_at DESC)
  WHERE path IS NOT NULL;

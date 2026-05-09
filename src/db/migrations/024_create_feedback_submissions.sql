CREATE TABLE IF NOT EXISTS feedback_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category TEXT NOT NULL DEFAULT 'general',
  message TEXT NOT NULL,
  contact TEXT,
  user_email TEXT,
  page_url TEXT,
  user_agent TEXT,
  source TEXT NOT NULL DEFAULT 'web',
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'new',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_feedback_submissions_created_at
  ON feedback_submissions (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_feedback_submissions_status_created_at
  ON feedback_submissions (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_feedback_submissions_category_created_at
  ON feedback_submissions (category, created_at DESC);

-- 011_phase8_profile_settings_help.sql
-- Phase 8 (Figma 07 Profile, settings and help):
-- user avatar photo, push notification preference, support tickets, and active_phase = 8.

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS avatar_url TEXT,
  ADD COLUMN IF NOT EXISTS push_notifications_enabled BOOLEAN NOT NULL DEFAULT TRUE;

CREATE TABLE IF NOT EXISTS support_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  topic TEXT NOT NULL,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_support_tickets_user
  ON support_tickets(user_id, created_at DESC);

INSERT INTO app_settings (key, value, updated_at)
VALUES ('active_phase', '8', NOW())
ON CONFLICT (key) DO UPDATE SET value = '8', updated_at = NOW();

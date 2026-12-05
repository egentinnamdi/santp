-- Phase 6 Refinement: Real-Time Presence & Comment-Initiated Chat Request Accept/Reject Flow

-- 1. Track explicit active app presence (flipped false immediately via sendBeacon on app leave)
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS is_online BOOLEAN NOT NULL DEFAULT FALSE;

-- 2. Track DM request approval state & initiator on chat_conversations
ALTER TABLE chat_conversations
  ADD COLUMN IF NOT EXISTS dm_status TEXT NOT NULL DEFAULT 'accepted'
    CHECK (dm_status IN ('pending', 'accepted', 'rejected')),
  ADD COLUMN IF NOT EXISTS initiated_by UUID REFERENCES users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_chat_conversations_dm_status
  ON chat_conversations(conversation_type, dm_status);

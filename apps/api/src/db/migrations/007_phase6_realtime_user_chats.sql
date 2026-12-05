-- Phase 6: Real-Time User-to-User Chats, Comment-to-DM & Strict User Integrity
-- Clears all dummy/seeded comments and chats and enforces NOT NULL user foreign keys.

-- 1. Bump active_phase to 6
INSERT INTO app_settings (key, value)
VALUES ('active_phase', '6')
ON CONFLICT (key) DO UPDATE SET value = '6', updated_at = NOW();

-- 2. Track real user online/active presence
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- 3. Clear all seeded/dummy comments and chats so every record represents a real user
TRUNCATE TABLE news_comment_likes, news_post_comments CASCADE;
TRUNCATE TABLE chat_reads, chat_messages, chat_conversations CASCADE;

-- 4. Enforce strict user ownership on comments and chat messages
ALTER TABLE news_post_comments
  DROP CONSTRAINT IF EXISTS news_post_comments_user_id_fkey,
  ALTER COLUMN user_id SET NOT NULL,
  ADD CONSTRAINT news_post_comments_user_id_fkey
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;

ALTER TABLE chat_messages
  DROP CONSTRAINT IF EXISTS chat_messages_sender_user_id_fkey,
  ALTER COLUMN sender_user_id SET NOT NULL,
  ADD CONSTRAINT chat_messages_sender_user_id_fkey
    FOREIGN KEY (sender_user_id) REFERENCES users(id) ON DELETE CASCADE;

-- 5. Add canonical DM key & chat_participants for real user-to-user DMs
ALTER TABLE chat_conversations
  ADD COLUMN IF NOT EXISTS dm_key TEXT UNIQUE;

CREATE TABLE IF NOT EXISTS chat_participants (
  conversation_id UUID NOT NULL REFERENCES chat_conversations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (conversation_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_chat_participants_user
  ON chat_participants(user_id);

CREATE INDEX IF NOT EXISTS idx_chat_messages_conv_time
  ON chat_messages(conversation_id, created_at DESC);

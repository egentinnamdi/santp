-- Phase 5: Chats (Conversation List, Unread Tracking, Direct & Group Message Threads)
-- Strictly additive migration so rolling back to Phases 1-4 never breaks existing tables.

-- 1. Bump default active_phase to 5
INSERT INTO app_settings (key, value)
VALUES ('active_phase', '5')
ON CONFLICT (key) DO UPDATE SET value = '5', updated_at = NOW();

-- 2. Conversations
CREATE TABLE IF NOT EXISTS chat_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  conversation_type TEXT NOT NULL DEFAULT 'group' CHECK (conversation_type IN ('group', 'dm', 'admin')),
  avatar_initials TEXT NOT NULL DEFAULT 'CH',
  avatar_color TEXT NOT NULL DEFAULT '#0a47c2',
  avatar_url TEXT,
  study_group_slug TEXT,
  last_message_preview TEXT,
  last_message_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Messages
CREATE TABLE IF NOT EXISTS chat_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES chat_conversations(id) ON DELETE CASCADE,
  sender_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  sender_name TEXT NOT NULL,
  is_seed_me BOOLEAN NOT NULL DEFAULT FALSE,
  body TEXT NOT NULL,
  attachment_label TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_chat_messages_conv_created
  ON chat_messages(conversation_id, created_at ASC);

-- 4. Per-User Read Watermarks (powers real unread counts)
CREATE TABLE IF NOT EXISTS chat_reads (
  conversation_id UUID NOT NULL REFERENCES chat_conversations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  last_read_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (conversation_id, user_id)
);

-- 5. Seed the 5 core Figma conversations (+ linked Phase 3 groups)
INSERT INTO chat_conversations (
  slug, title, conversation_type, avatar_initials, avatar_color, avatar_url,
  study_group_slug, last_message_preview, last_message_at
)
VALUES
  (
    'robotics-team',
    'Robotics Team',
    'group',
    'RT',
    '#0a47c2',
    NULL,
    NULL,
    'Kelechi: I’ll bring the sensors',
    NOW() - INTERVAL '18 minutes'
  ),
  (
    'tutor-ada',
    'Tutor Ada',
    'dm',
    'TA',
    '#0a47c2',
    '/assets/learn/tutor-ada.png',
    NULL,
    'See you in class tomorrow',
    NOW() - INTERVAL '2 hours'
  ),
  (
    'study-group',
    'Study group · 12 of 20',
    'group',
    'SG',
    '#071a52',
    NULL,
    'study-group',
    'Mmesoma shared a document',
    NOW() - INTERVAL '1 day'
  ),
  (
    'santp-admin',
    'SANTP Admin',
    'admin',
    'SA',
    '#2e9e2e',
    NULL,
    NULL,
    'Your profile has been confirmed',
    NOW() - INTERVAL '2 days'
  ),
  (
    'ifeanyi',
    'Ifeanyi',
    'dm',
    'IC',
    '#071a52',
    '/assets/learn/avatar-3.png',
    NULL,
    'Thanks for the notes',
    NOW() - INTERVAL '3 days'
  ),
  (
    'kelechi',
    'Kelechi',
    'dm',
    'KO',
    '#0a47c2',
    '/assets/learn/avatar-3.png',
    NULL,
    'Ready for the robotics demo?',
    NOW() - INTERVAL '4 days'
  ),
  (
    'mmesoma',
    'Mmesoma',
    'dm',
    'MI',
    '#ff7a00',
    '/assets/learn/avatar-mmesoma.png',
    NULL,
    'Uploaded the UX research notes!',
    NOW() - INTERVAL '4 days'
  )
ON CONFLICT (slug) DO NOTHING;

-- 6. Seed Messages for Robotics Team (exact Figma 18 Chat thread) & other threads
DO $$
DECLARE
  v_robotics UUID;
  v_ada UUID;
  v_study UUID;
  v_admin UUID;
  v_ifeanyi UUID;
  v_kelechi UUID;
  v_mmesoma UUID;
BEGIN
  SELECT id INTO v_robotics FROM chat_conversations WHERE slug = 'robotics-team';
  IF v_robotics IS NOT NULL AND NOT EXISTS (SELECT 1 FROM chat_messages WHERE conversation_id = v_robotics) THEN
    INSERT INTO chat_messages (conversation_id, sender_name, is_seed_me, body, created_at)
    VALUES
      (v_robotics, 'Kelechi', FALSE, 'The chassis is ready.', NOW() - INTERVAL '52 minutes'),
      (v_robotics, 'Mmesoma', FALSE, 'Nice. Who is handling the wiring?', NOW() - INTERVAL '46 minutes'),
      (v_robotics, 'You', TRUE, 'I can do it on Saturday.', NOW() - INTERVAL '38 minutes'),
      (v_robotics, 'Kelechi', FALSE, 'I’ll bring the sensors.', NOW() - INTERVAL '26 minutes'),
      (v_robotics, 'You', TRUE, 'Perfect. 10 AM at the lab?', NOW() - INTERVAL '18 minutes');
  END IF;

  SELECT id INTO v_ada FROM chat_conversations WHERE slug = 'tutor-ada';
  IF v_ada IS NOT NULL AND NOT EXISTS (SELECT 1 FROM chat_messages WHERE conversation_id = v_ada) THEN
    INSERT INTO chat_messages (conversation_id, sender_name, is_seed_me, body, created_at)
    VALUES
      (v_ada, 'Tutor Ada', FALSE, 'Hi! Great progress on Intro to Product Design so far.', NOW() - INTERVAL '3 hours'),
      (v_ada, 'Tutor Ada', FALSE, 'See you in class tomorrow', NOW() - INTERVAL '2 hours');
  END IF;

  SELECT id INTO v_study FROM chat_conversations WHERE slug = 'study-group';
  IF v_study IS NOT NULL AND NOT EXISTS (SELECT 1 FROM chat_messages WHERE conversation_id = v_study) THEN
    INSERT INTO chat_messages (conversation_id, sender_name, is_seed_me, body, attachment_label, created_at)
    VALUES
      (v_study, 'Tutor Ada', FALSE, 'Welcome everyone! Remember we meet Saturdays at 10 AM in Lab 2.', NULL, NOW() - INTERVAL '2 days'),
      (v_study, 'Mmesoma', FALSE, 'Mmesoma shared a document', 'Week 1 UX Research Template.pdf', NOW() - INTERVAL '1 day');
  END IF;

  SELECT id INTO v_admin FROM chat_conversations WHERE slug = 'santp-admin';
  IF v_admin IS NOT NULL AND NOT EXISTS (SELECT 1 FROM chat_messages WHERE conversation_id = v_admin) THEN
    INSERT INTO chat_messages (conversation_id, sender_name, is_seed_me, body, created_at)
    VALUES
      (v_admin, 'SANTP Admin', FALSE, 'Welcome to SANTP EdTech Academy!', NOW() - INTERVAL '3 days'),
      (v_admin, 'SANTP Admin', FALSE, 'Your profile has been confirmed', NOW() - INTERVAL '2 days');
  END IF;

  SELECT id INTO v_ifeanyi FROM chat_conversations WHERE slug = 'ifeanyi';
  IF v_ifeanyi IS NOT NULL AND NOT EXISTS (SELECT 1 FROM chat_messages WHERE conversation_id = v_ifeanyi) THEN
    INSERT INTO chat_messages (conversation_id, sender_name, is_seed_me, body, created_at)
    VALUES
      (v_ifeanyi, 'Ifeanyi', FALSE, 'Thanks for the notes', NOW() - INTERVAL '3 days');
  END IF;

  SELECT id INTO v_kelechi FROM chat_conversations WHERE slug = 'kelechi';
  IF v_kelechi IS NOT NULL AND NOT EXISTS (SELECT 1 FROM chat_messages WHERE conversation_id = v_kelechi) THEN
    INSERT INTO chat_messages (conversation_id, sender_name, is_seed_me, body, created_at)
    VALUES
      (v_kelechi, 'Kelechi', FALSE, 'Ready for the robotics demo?', NOW() - INTERVAL '4 days');
  END IF;

  SELECT id INTO v_mmesoma FROM chat_conversations WHERE slug = 'mmesoma';
  IF v_mmesoma IS NOT NULL AND NOT EXISTS (SELECT 1 FROM chat_messages WHERE conversation_id = v_mmesoma) THEN
    INSERT INTO chat_messages (conversation_id, sender_name, is_seed_me, body, created_at)
    VALUES
      (v_mmesoma, 'Mmesoma', FALSE, 'Uploaded the UX research notes!', NOW() - INTERVAL '4 days');
  END IF;
END $$;

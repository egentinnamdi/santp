-- Phase 4: News Feed, Story Detail, Likes, Nested Comments & Member Post Submission/Moderation
-- Strictly additive migration so rolling back to Phase 1, 2, or 3 never breaks anything.

-- 1. Bump default active_phase to 4
INSERT INTO app_settings (key, value)
VALUES ('active_phase', '4')
ON CONFLICT (key) DO UPDATE SET value = '4', updated_at = NOW();

-- 2. Extend news_posts additively
ALTER TABLE news_posts
  ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'academy' CHECK (category IN ('academy', 'events', 'christian')),
  ADD COLUMN IF NOT EXISTS body TEXT,
  ADD COLUMN IF NOT EXISTS author_id UUID REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS author_initials TEXT NOT NULL DEFAULT 'SA',
  ADD COLUMN IF NOT EXISTS hero_variant TEXT NOT NULL DEFAULT 'photo' CHECK (hero_variant IN ('expo', 'photo')),
  ADD COLUMN IF NOT EXISTS hero_kicker TEXT,
  ADD COLUMN IF NOT EXISTS is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS seed_likes_count INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'approved' CHECK (status IN ('pending', 'approved', 'rejected'));

CREATE INDEX IF NOT EXISTS idx_news_posts_status_published
  ON news_posts(status, published_at DESC);

-- 3. Post Likes
CREATE TABLE IF NOT EXISTS news_post_likes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID NOT NULL REFERENCES news_posts(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (post_id, user_id)
);

-- 4. Nested Comments & Comment Likes
CREATE TABLE IF NOT EXISTS news_post_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID NOT NULL REFERENCES news_posts(id) ON DELETE CASCADE,
  parent_id UUID REFERENCES news_post_comments(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  author_name TEXT NOT NULL,
  author_avatar_url TEXT,
  is_admin_reply BOOLEAN NOT NULL DEFAULT FALSE,
  body TEXT NOT NULL,
  seed_likes_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_news_comments_post_created
  ON news_post_comments(post_id, created_at ASC);

CREATE TABLE IF NOT EXISTS news_comment_likes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  comment_id UUID NOT NULL REFERENCES news_post_comments(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (comment_id, user_id)
);

-- 5. Update seeded stories with full Phase 4 Figma copy, categories, bodies & thumbnails
UPDATE news_posts
SET
  title = 'Exhibition entries are now open to members',
  category = 'events',
  author_label = 'SANTP Admin',
  author_initials = 'SA',
  hero_variant = 'expo',
  hero_kicker = E'EXPO\n’26',
  is_featured = TRUE,
  seed_likes_count = 48,
  status = 'approved',
  is_approved = TRUE,
  body = E'Show what you have been building. Members can submit projects, designs and inventions for this season’s exhibition.\n\nAdd a title, a short description and clear photos. An admin reviews every entry before it appears.'
WHERE slug = 'exhibition-entries-open';

UPDATE news_posts
SET
  title = 'New study groups start next week',
  category = 'academy',
  author_label = 'Tutor Ada',
  author_initials = 'TA',
  hero_variant = 'photo',
  thumbnail_url = '/assets/news/thumb-study.png',
  seed_likes_count = 23,
  status = 'approved',
  is_approved = TRUE,
  body = E'Small peer-led study circles of up to 20 members kick off across Product Design, Web Development, and Renewable Energy next Monday.\n\nPick a group from the Learning Hub or start your own circle with classmates who share your schedule.'
WHERE slug = 'new-study-groups-next-week';

INSERT INTO news_posts (
  slug, title, summary, body, category, author_label, author_initials,
  thumbnail_url, hero_variant, is_featured, seed_likes_count, is_approved, status, published_at
)
VALUES (
  'this-weeks-word-keep-showing-up',
  'This week’s word: keep showing up',
  'Faithfulness in small daily habits builds the excellence everyone sees later.',
  E'Excellence rarely arrives in one loud moment. It is forged in the quiet mornings when you open your notebook, review one more concept, and encourage a friend who feels like quitting.\n\nKeep showing up with integrity, gratitude, and patience — your steady seeds are already taking root.',
  'christian',
  'Chaplaincy',
  'CH',
  '/assets/news/thumb-chaplaincy.png',
  'photo',
  FALSE,
  34,
  TRUE,
  'approved',
  NOW() - INTERVAL '1 day'
)
ON CONFLICT (slug) DO UPDATE SET
  category = EXCLUDED.category,
  body = EXCLUDED.body,
  thumbnail_url = EXCLUDED.thumbnail_url,
  status = 'approved',
  is_approved = TRUE;

-- 6. Seed Figma Comments & Admin Reply on the lead EXPO '26 story (idempotent)
DO $$
DECLARE
  v_post_id UUID;
  v_ada_comment_id UUID;
BEGIN
  SELECT id INTO v_post_id FROM news_posts WHERE slug = 'exhibition-entries-open' LIMIT 1;
  IF v_post_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM news_post_comments WHERE post_id = v_post_id
  ) THEN
    INSERT INTO news_post_comments (post_id, author_name, author_avatar_url, is_admin_reply, body, seed_likes_count, created_at)
    VALUES (
      v_post_id,
      'Tutor Ada',
      '/assets/learn/tutor-ada.png',
      FALSE,
      'Can groups submit one project together?',
      4,
      NOW() - INTERVAL '90 minutes'
    )
    RETURNING id INTO v_ada_comment_id;

    INSERT INTO news_post_comments (post_id, parent_id, author_name, author_avatar_url, is_admin_reply, body, seed_likes_count, created_at)
    VALUES (
      v_post_id,
      v_ada_comment_id,
      'SANTP Admin',
      NULL,
      TRUE,
      'Yes. List every member in the description.',
      7,
      NOW() - INTERVAL '75 minutes'
    );

    INSERT INTO news_post_comments (post_id, author_name, author_avatar_url, is_admin_reply, body, seed_likes_count, created_at)
    VALUES
      (
        v_post_id,
        'Kelechi',
        '/assets/learn/avatar-3.png',
        FALSE,
        'My robotics team is entering this one.',
        3,
        NOW() - INTERVAL '50 minutes'
      ),
      (
        v_post_id,
        'Mmesoma',
        '/assets/learn/avatar-mmesoma.png',
        FALSE,
        'Please share the deadline when it is fixed.',
        2,
        NOW() - INTERVAL '25 minutes'
      );
  END IF;
END $$;

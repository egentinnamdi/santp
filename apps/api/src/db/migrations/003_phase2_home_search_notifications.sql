-- Phase 2: Home, Search, Notifications & Admin Approvals

CREATE TABLE IF NOT EXISTS announcements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  label TEXT NOT NULL DEFAULT 'IMPORTANT',
  title TEXT NOT NULL,
  target_href TEXT NOT NULL DEFAULT '/notifications',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS trainings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  subtitle TEXT,
  schedule_label TEXT NOT NULL,
  lessons_count INTEGER NOT NULL DEFAULT 6,
  is_free BOOLEAN NOT NULL DEFAULT TRUE,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  thumbnail_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS training_enrollments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  training_id UUID NOT NULL REFERENCES trainings(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (training_id, user_id)
);

CREATE TABLE IF NOT EXISTS news_posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  summary TEXT,
  author_label TEXT NOT NULL,
  thumbnail_url TEXT,
  is_approved BOOLEAN NOT NULL DEFAULT TRUE,
  published_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('approval', 'news', 'chat', 'training', 'social', 'system')),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  target_href TEXT,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_created
  ON notifications(user_id, created_at DESC);

-- Seed initial trainings
INSERT INTO trainings (slug, title, subtitle, schedule_label, lessons_count, is_free, is_featured, thumbnail_url)
VALUES
  ('intro-to-product-design', 'Intro to Product Design', 'Learn UI/UX design fundamentals and prototyping', 'Sat, 12 Dec · 10:00 AM', 6, TRUE, TRUE, '/assets/search/training-product-design.png'),
  ('web-development', 'Web Development', 'Modern HTML, CSS, JavaScript and React essentials', 'Mon, 14 Dec · 4:00 PM', 10, TRUE, FALSE, '/assets/onboarding/learn-bg.png'),
  ('robotics-basics', 'Robotics Basics', 'Arduino, sensors and embedded campus projects', 'Wed, 16 Dec · 2:00 PM', 8, TRUE, FALSE, '/assets/home/news-exhibition.png'),
  ('solar-installation', 'Solar Installation', 'Hands-on renewable energy and inverter wiring', 'Fri, 18 Dec · 11:00 AM', 5, TRUE, FALSE, '/assets/onboarding/trust-bg.png')
ON CONFLICT (slug) DO NOTHING;

-- Seed initial approved news
INSERT INTO news_posts (slug, title, summary, author_label, thumbnail_url, is_approved, published_at)
VALUES
  ('exhibition-entries-open', 'Exhibition entries are now open', 'Submit your campus hardware, software, or product design prototype for the SANTP showcase.', 'Admin approved', '/assets/home/news-exhibition.png', TRUE, NOW() - INTERVAL '2 hours'),
  ('new-study-groups-next-week', 'New study groups start next week', 'Join a study group of 20 learners preparing for upcoming academy trainings and exams.', 'Tutor Ada', '/assets/home/news-study-groups.png', TRUE, NOW() - INTERVAL '5 hours')
ON CONFLICT (slug) DO NOTHING;

-- Seed default announcement if none exists
INSERT INTO announcements (label, title, target_href, is_active)
SELECT 'IMPORTANT', 'New members: confirm your profile', '/pending', TRUE
WHERE NOT EXISTS (SELECT 1 FROM announcements WHERE is_active = TRUE);

-- Promote owner account to admin + approved so temp admin console is immediately accessible
UPDATE users
SET role = 'admin',
    approval_status = 'approved',
    approved_at = COALESCE(approved_at, NOW()),
    email_verified_at = COALESCE(email_verified_at, NOW()),
    updated_at = NOW()
WHERE LOWER(email) = 'egentinnamdi10@gmail.com';

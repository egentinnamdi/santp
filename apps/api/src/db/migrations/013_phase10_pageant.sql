-- Phase 10: Mr & Miss SANTP Academy Pageant (Editions, Contestants, Votes, Awards)

CREATE TABLE IF NOT EXISTS pageant_editions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  season_label TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed', 'archived')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  voting_ends_at TIMESTAMPTZ,
  past_winner_eyebrow TEXT NOT NULL DEFAULT 'LAST SEASON’S WINNER',
  past_winner_title TEXT NOT NULL,
  past_winner_name TEXT NOT NULL,
  past_winner_message TEXT NOT NULL,
  past_winner_photo_url TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS pageant_contestants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  edition_id UUID NOT NULL REFERENCES pageant_editions(id) ON DELETE CASCADE,
  slug TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL CHECK (category IN ('miss', 'mr')),
  contestant_number TEXT NOT NULL,
  display_name TEXT NOT NULL,
  department TEXT NOT NULL,
  level_label TEXT NOT NULL,
  quote TEXT NOT NULL,
  photo_url TEXT NOT NULL,
  votes_count INTEGER NOT NULL DEFAULT 0 CHECK (votes_count >= 0),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (edition_id, category, contestant_number)
);

CREATE INDEX IF NOT EXISTS idx_pageant_contestants_edition_category_sort
  ON pageant_contestants (edition_id, category, sort_order ASC);

CREATE INDEX IF NOT EXISTS idx_pageant_contestants_edition_category_votes
  ON pageant_contestants (edition_id, category, votes_count DESC, sort_order ASC);

CREATE TABLE IF NOT EXISTS pageant_votes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  edition_id UUID NOT NULL REFERENCES pageant_editions(id) ON DELETE CASCADE,
  contestant_id UUID NOT NULL REFERENCES pageant_contestants(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK (category IN ('miss', 'mr')),
  bundle TEXT NOT NULL CHECK (bundle IN ('free', '5', '20', '50')),
  votes_count INTEGER NOT NULL CHECK (votes_count > 0),
  amount_kobo INTEGER NOT NULL DEFAULT 0 CHECK (amount_kobo >= 0),
  payment_reference TEXT UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enforce 1 free vote per user per edition per category at database level
CREATE UNIQUE INDEX IF NOT EXISTS uq_pageant_votes_free_per_category
  ON pageant_votes (edition_id, user_id, category)
  WHERE bundle = 'free';

CREATE INDEX IF NOT EXISTS idx_pageant_votes_contestant
  ON pageant_votes (contestant_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_pageant_votes_user_edition
  ON pageant_votes (user_id, edition_id, category);

CREATE TABLE IF NOT EXISTS pageant_awards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  edition_id UUID NOT NULL REFERENCES pageant_editions(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  recipient_name TEXT NOT NULL,
  badge_color TEXT NOT NULL,
  icon_tone TEXT NOT NULL DEFAULT 'light' CHECK (icon_tone IN ('light', 'dark')),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (edition_id, title)
);

CREATE INDEX IF NOT EXISTS idx_pageant_awards_edition_sort
  ON pageant_awards (edition_id, sort_order ASC);

-- Seed active edition
INSERT INTO pageant_editions (
  slug,
  title,
  season_label,
  status,
  is_active,
  voting_ends_at,
  past_winner_eyebrow,
  past_winner_title,
  past_winner_name,
  past_winner_message,
  past_winner_photo_url
)
VALUES (
  'santp-academy-2026',
  'Mr & Miss SANTP Academy',
  '2026',
  'open',
  TRUE,
  NOW() + INTERVAL '30 days',
  'LAST SEASON’S WINNER',
  'Miss SANTP Academy',
  'Adaeze',
  '“Thank you for every vote. Keep learning, and cheer each other on.”',
  '/assets/pageant/contestant-adaeze.png'
)
ON CONFLICT (slug) DO NOTHING;

-- Seed Miss & Mr contestants
WITH active_edition AS (
  SELECT id FROM pageant_editions WHERE slug = 'santp-academy-2026' LIMIT 1
)
INSERT INTO pageant_contestants (
  edition_id,
  slug,
  category,
  contestant_number,
  display_name,
  department,
  level_label,
  quote,
  photo_url,
  votes_count,
  sort_order
)
SELECT
  active_edition.id,
  v.slug,
  v.category,
  v.contestant_number,
  v.display_name,
  v.department,
  v.level_label,
  v.quote,
  v.photo_url,
  v.votes_count,
  v.sort_order
FROM active_edition
CROSS JOIN (
  VALUES
    (
      'adaeze',
      'miss',
      '01',
      'Adaeze',
      'Computer Science',
      '300 level',
      'I want every student to feel confident enough to build and show their ideas.',
      '/assets/pageant/contestant-adaeze.png',
      1240,
      1
    ),
    (
      'chiamaka',
      'miss',
      '02',
      'Chiamaka',
      'Mass Comm',
      '300 level',
      'Stories connect campuses. I want every student voice to be heard clearly.',
      '/assets/pageant/contestant-chiamaka.png',
      980,
      2
    ),
    (
      'ifunanya',
      'miss',
      '03',
      'Ifunanya',
      'Biochemistry',
      '200 level',
      'Curiosity and kindness make great leaders inside and outside the lab.',
      '/assets/pageant/contestant-ifunanya.png',
      765,
      3
    ),
    (
      'somto',
      'miss',
      '04',
      'Somto',
      'Economics',
      '400 level',
      'Smart financial habits start in school, and I love helping peers plan ahead.',
      '/assets/pageant/contestant-somto.png',
      512,
      4
    ),
    (
      'nkechi',
      'miss',
      '05',
      'Nkechi',
      'Microbiology',
      '200 level',
      'Every small step in learning builds the confidence to lead tomorrow.',
      '/assets/pageant/contestant-chiamaka.png',
      388,
      5
    ),
    (
      'amara',
      'miss',
      '06',
      'Amara',
      'Architecture',
      '300 level',
      'Good design brings people together and turns ideas into lasting spaces.',
      '/assets/pageant/contestant-ifunanya.png',
      240,
      6
    ),
    (
      'obinna',
      'mr',
      '01',
      'Obinna',
      'Mechanical Eng',
      '400 level',
      'I believe practical engineering and teamwork can solve everyday campus problems.',
      '/assets/pageant/contestant-obinna.png',
      1120,
      1
    ),
    (
      'tobenna',
      'mr',
      '02',
      'Tobenna',
      'Electrical Eng',
      '300 level',
      'Energy, culture, and innovation belong together in every student community.',
      '/assets/pageant/contestant-tobenna.png',
      895,
      2
    ),
    (
      'kamsi',
      'mr',
      '03',
      'Kamsi',
      'Architecture',
      '300 level',
      'Great spaces inspire great thinking — I want to design for student life.',
      '/assets/pageant/contestant-kamsi.png',
      680,
      3
    ),
    (
      'ebuka',
      'mr',
      '04',
      'Ebuka',
      'Statistics',
      '200 level',
      'Clear numbers tell honest stories and help students make better choices.',
      '/assets/pageant/contestant-ebuka.png',
      490,
      4
    )
) AS v(slug, category, contestant_number, display_name, department, level_label, quote, photo_url, votes_count, sort_order)
ON CONFLICT (slug) DO NOTHING;

-- Seed recognition awards
WITH active_edition AS (
  SELECT id FROM pageant_editions WHERE slug = 'santp-academy-2026' LIMIT 1
)
INSERT INTO pageant_awards (
  edition_id,
  title,
  recipient_name,
  badge_color,
  icon_tone,
  sort_order
)
SELECT
  active_edition.id,
  a.title,
  a.recipient_name,
  a.badge_color,
  a.icon_tone,
  a.sort_order
FROM active_edition
CROSS JOIN (
  VALUES
    ('Best Innovator', 'Robotics Team', '#0a47c2', 'light', 1),
    ('Most Helpful Tutor', 'Tutor Ada', '#ff7a00', 'dark', 2),
    ('Rising Talent', 'To be announced', '#7a54c7', 'light', 3)
) AS a(title, recipient_name, badge_color, icon_tone, sort_order)
ON CONFLICT (edition_id, title) DO NOTHING;

-- 016_phase13_health_sports.sql
-- Phase 13 (Figma 12 Health and sports): sports_teams, team_join_requests,
-- fixtures, fitness_challenges, challenge_participants, health_bookings
-- with exact Figma seed data.

CREATE TABLE IF NOT EXISTS sports_teams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  schedule_label TEXT NOT NULL,
  description TEXT NOT NULL,
  venue TEXT NOT NULL,
  coach_name TEXT NOT NULL DEFAULT 'To be announced',
  next_match_label TEXT NOT NULL,
  image_url TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 100,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sports_teams_sort
  ON sports_teams(sort_order ASC, created_at ASC);

CREATE TABLE IF NOT EXISTS team_join_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id UUID NOT NULL REFERENCES sports_teams(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  note TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'declined')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (team_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_team_join_requests_user
  ON team_join_requests(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS fixtures (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  team_id UUID REFERENCES sports_teams(id) ON DELETE SET NULL,
  team_slug TEXT,
  day_number TEXT NOT NULL,
  month_short TEXT NOT NULL,
  title TEXT NOT NULL,
  meta_label TEXT NOT NULL,
  badge_bg TEXT NOT NULL DEFAULT '#0a47c2',
  badge_text_color TEXT NOT NULL DEFAULT '#ffffff',
  match_date DATE,
  sort_order INTEGER NOT NULL DEFAULT 100,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_fixtures_sort
  ON fixtures(sort_order ASC, match_date ASC, created_at ASC);

CREATE TABLE IF NOT EXISTS fitness_challenges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  safety_note TEXT NOT NULL,
  duration_days INTEGER NOT NULL DEFAULT 30 CHECK (duration_days > 0),
  hero_image_url TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS challenge_participants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  challenge_id UUID NOT NULL REFERENCES fitness_challenges(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  current_day INTEGER NOT NULL DEFAULT 1 CHECK (current_day >= 1),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_logged_at TIMESTAMPTZ,
  UNIQUE (challenge_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_challenge_participants_user
  ON challenge_participants(user_id, joined_at DESC);

CREATE TABLE IF NOT EXISTS health_bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  check_type TEXT NOT NULL,
  booking_day TEXT NOT NULL,
  booking_time TEXT NOT NULL,
  slot TEXT NOT NULL,
  full_name TEXT NOT NULL,
  phone TEXT,
  status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled', 'completed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_health_bookings_user
  ON health_bookings(user_id, created_at DESC);

-- Seed exact Figma sports teams (69 Sports teams & 70 Team detail)
INSERT INTO sports_teams (
  slug,
  name,
  schedule_label,
  description,
  venue,
  coach_name,
  next_match_label,
  image_url,
  sort_order
)
VALUES
  (
    'football',
    'Football',
    'Trains Tue and Thu · 4 PM',
    'Open to confirmed members of every level. Bring water and sports shoes.',
    'Main pitch (sample)',
    'To be announced',
    'Wed, 16 Dec · 4 PM',
    '/assets/health-sports/photo-football.png',
    1
  ),
  (
    'basketball',
    'Basketball',
    'Trains Mon and Wed · 5 PM',
    'Open to confirmed members of every level. Bring water and sports shoes.',
    'Campus court (sample)',
    'To be announced',
    'Sat, 12 Dec · 9 AM',
    '/assets/health-sports/photo-basketball.png',
    2
  ),
  (
    'athletics',
    'Athletics',
    'Morning runs · Sat 6 AM',
    'Open to confirmed members of every level. Bring water and sports shoes.',
    'Campus track (sample)',
    'To be announced',
    'Sat, 19 Dec · 6 AM',
    '/assets/health-sports/photo-athletics.png',
    3
  )
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  schedule_label = EXCLUDED.schedule_label,
  description = EXCLUDED.description,
  venue = EXCLUDED.venue,
  coach_name = EXCLUDED.coach_name,
  next_match_label = EXCLUDED.next_match_label,
  image_url = EXCLUDED.image_url,
  sort_order = EXCLUDED.sort_order,
  updated_at = NOW();

-- Seed exact Figma fixtures (71 Fixtures)
INSERT INTO fixtures (
  slug,
  team_id,
  team_slug,
  day_number,
  month_short,
  title,
  meta_label,
  badge_bg,
  badge_text_color,
  match_date,
  sort_order
)
VALUES
  (
    'basketball-home-match-12-dec',
    (SELECT id FROM sports_teams WHERE slug = 'basketball' LIMIT 1),
    'basketball',
    '12',
    'DEC',
    'Basketball · Home match',
    'Sat · 9 AM · Campus court',
    '#0a47c2',
    '#ffffff',
    DATE '2026-12-12',
    1
  ),
  (
    'football-friendly-16-dec',
    (SELECT id FROM sports_teams WHERE slug = 'football' LIMIT 1),
    'football',
    '16',
    'DEC',
    'Football · Friendly',
    'Wed · 4 PM · Main pitch',
    '#ff7a00',
    '#111111',
    DATE '2026-12-16',
    2
  ),
  (
    'athletics-time-trial-19-dec',
    (SELECT id FROM sports_teams WHERE slug = 'athletics' LIMIT 1),
    'athletics',
    '19',
    'DEC',
    'Athletics · Time trial',
    'Sat · 6 AM · Track',
    '#071a52',
    '#ffffff',
    DATE '2026-12-19',
    3
  )
ON CONFLICT (slug) DO UPDATE SET
  team_id = EXCLUDED.team_id,
  team_slug = EXCLUDED.team_slug,
  day_number = EXCLUDED.day_number,
  month_short = EXCLUDED.month_short,
  title = EXCLUDED.title,
  meta_label = EXCLUDED.meta_label,
  badge_bg = EXCLUDED.badge_bg,
  badge_text_color = EXCLUDED.badge_text_color,
  match_date = EXCLUDED.match_date,
  sort_order = EXCLUDED.sort_order,
  updated_at = NOW();

-- Seed exact Figma fitness challenge (72 Fitness challenge & 72b Joined)
INSERT INTO fitness_challenges (
  slug,
  title,
  description,
  safety_note,
  duration_days,
  hero_image_url,
  is_active
)
VALUES
  (
    '30-day-move-challenge',
    '30-day move challenge',
    'Walk or jog for 20 minutes a day, at your own pace.',
    'Stop if you feel unwell, and check with a health worker if unsure.',
    30,
    '/assets/health-sports/photo-athletics.png',
    TRUE
  )
ON CONFLICT (slug) DO UPDATE SET
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  safety_note = EXCLUDED.safety_note,
  duration_days = EXCLUDED.duration_days,
  hero_image_url = EXCLUDED.hero_image_url,
  is_active = EXCLUDED.is_active,
  updated_at = NOW();

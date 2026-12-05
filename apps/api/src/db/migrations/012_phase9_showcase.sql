-- 012_phase9_showcase.sql
-- Phase 9 (Figma 08 Innovation showcase and competitions):
-- showcase_projects, project_applause, competitions, and competition_entries.

CREATE TABLE IF NOT EXISTS showcase_projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  creator_label TEXT NOT NULL,
  summary TEXT NOT NULL,
  cover_image_url TEXT NOT NULL,
  hero_image_url TEXT NOT NULL,
  team_members JSONB NOT NULL DEFAULT '[]'::jsonb,
  tags TEXT[] NOT NULL DEFAULT '{}',
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  applause_count INTEGER NOT NULL DEFAULT 0 CHECK (applause_count >= 0),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS project_applause (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES showcase_projects(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (project_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_project_applause_project
  ON project_applause(project_id);

CREATE INDEX IF NOT EXISTS idx_project_applause_user
  ON project_applause(user_id);

CREATE TABLE IF NOT EXISTS competitions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  hero_title_lines TEXT[] NOT NULL DEFAULT '{}',
  subtitle TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('open', 'coming_soon', 'closed')),
  status_label TEXT NOT NULL,
  card_theme TEXT NOT NULL CHECK (card_theme IN ('navy', 'orange', 'muted')),
  steps JSONB NOT NULL DEFAULT '[]'::jsonb,
  eligibility_title TEXT NOT NULL,
  eligibility_subtitle TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS competition_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  competition_id UUID NOT NULL REFERENCES competitions(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Robotics',
  description TEXT NOT NULL,
  project_link TEXT,
  file_label TEXT,
  preview_image_url TEXT,
  photos JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_competition_entries_competition
  ON competition_entries(competition_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_competition_entries_user
  ON competition_entries(user_id, created_at DESC);

-- Seed showcase projects matching Figma screens 26, 27, 27b
INSERT INTO showcase_projects (
  slug, title, category, creator_label, summary,
  cover_image_url, hero_image_url, team_members, tags,
  is_featured, applause_count, sort_order
)
VALUES
  (
    'line-follower-robot',
    'Line follower robot',
    'ROBOTICS',
    'Robotics Team · 4 members',
    'A small robot that follows a marked path using two sensors, built as a starting point for factory delivery carts.',
    '/assets/showcase/cover-robot.png',
    '/assets/showcase/cover-robot-hero.png',
    '[
      {"initials": "KO", "name": "Kelechi O.", "spriteCol": 2, "spriteRow": 0},
      {"initials": "MI", "name": "Miriam I.", "spriteCol": 3, "spriteRow": 0},
      {"initials": "IC", "name": "Ifeanyi C.", "spriteCol": 0, "spriteRow": 1},
      {"initials": "TA", "name": "Tobi A.", "spriteCol": 1, "spriteRow": 0}
    ]'::jsonb,
    ARRAY['Arduino', 'Sensors', '3D print'],
    TRUE,
    32,
    1
  ),
  (
    'solar-study-lamp',
    'Solar study lamp',
    'CLEAN ENERGY',
    'Ifeanyi',
    'A compact rechargeable desk lamp powered by a salvaged 6V solar panel with automatic dusk dimming for night study.',
    '/assets/showcase/cover-solar.png',
    '/assets/showcase/cover-solar.png',
    '[
      {"initials": "IC", "name": "Ifeanyi C.", "spriteCol": 0, "spriteRow": 1},
      {"initials": "KO", "name": "Kelechi O.", "spriteCol": 2, "spriteRow": 0}
    ]'::jsonb,
    ARRAY['Solar', 'LEDs', 'Battery'],
    FALSE,
    19,
    2
  ),
  (
    'tank-level-alarm',
    'Tank level alarm',
    'AUTOMATION',
    'Mmesoma',
    'An ultrasonic water-level monitor that chimes before rooftop storage tanks overflow and cuts off the pump relay safely.',
    '/assets/showcase/cover-water.png',
    '/assets/showcase/cover-water.png',
    '[
      {"initials": "MI", "name": "Mmesoma I.", "spriteCol": 3, "spriteRow": 0},
      {"initials": "TA", "name": "Tobi A.", "spriteCol": 1, "spriteRow": 0}
    ]'::jsonb,
    ARRAY['Sensors', 'Relay', 'IoT'],
    FALSE,
    24,
    3
  )
ON CONFLICT (slug) DO UPDATE SET
  title = EXCLUDED.title,
  category = EXCLUDED.category,
  creator_label = EXCLUDED.creator_label,
  summary = EXCLUDED.summary,
  cover_image_url = EXCLUDED.cover_image_url,
  hero_image_url = EXCLUDED.hero_image_url,
  team_members = EXCLUDED.team_members,
  tags = EXCLUDED.tags,
  is_featured = EXCLUDED.is_featured,
  sort_order = EXCLUDED.sort_order;

-- Seed competitions matching Figma screens 28 & 29
INSERT INTO competitions (
  slug, title, hero_title_lines, subtitle,
  status, status_label, card_theme,
  steps, eligibility_title, eligibility_subtitle, sort_order
)
VALUES
  (
    'engineering-expo-26',
    'Engineering Expo ’26',
    ARRAY['Engineering', 'Expo ’26'],
    'Projects and inventions',
    'open',
    'ENTRIES OPEN',
    'navy',
    '[
      {"number": 1, "title": "Submit your project", "subtitle": "Title, summary and photos"},
      {"number": 2, "title": "Admin review", "subtitle": "Every entry is checked first"},
      {"number": 3, "title": "Show it live", "subtitle": "Present at the exhibition"}
    ]'::jsonb,
    'Open to confirmed members',
    'Dates and prizes to be announced',
    1
  ),
  (
    'talent-night',
    'Talent Night',
    ARRAY['Talent', 'Night'],
    'Music, drama and design',
    'coming_soon',
    'COMING SOON',
    'orange',
    '[
      {"number": 1, "title": "Register your act", "subtitle": "Solo or group showcase"},
      {"number": 2, "title": "Admin review", "subtitle": "Every entry is checked first"},
      {"number": 3, "title": "Perform live", "subtitle": "Take the academy stage"}
    ]'::jsonb,
    'Open to confirmed members',
    'Dates and prizes to be announced',
    2
  ),
  (
    'quiz-league',
    'Quiz League',
    ARRAY['Quiz', 'League'],
    'Teams of three',
    'closed',
    'CLOSED',
    'muted',
    '[
      {"number": 1, "title": "Form a team of three", "subtitle": "Pick your department squad"},
      {"number": 2, "title": "Admin review", "subtitle": "Every entry is checked first"},
      {"number": 3, "title": "Compete in rounds", "subtitle": "Fast-paced live finals"}
    ]'::jsonb,
    'Open to confirmed members',
    'Entries for this season are closed',
    3
  )
ON CONFLICT (slug) DO UPDATE SET
  title = EXCLUDED.title,
  hero_title_lines = EXCLUDED.hero_title_lines,
  subtitle = EXCLUDED.subtitle,
  status = EXCLUDED.status,
  status_label = EXCLUDED.status_label,
  card_theme = EXCLUDED.card_theme,
  steps = EXCLUDED.steps,
  eligibility_title = EXCLUDED.eligibility_title,
  eligibility_subtitle = EXCLUDED.eligibility_subtitle,
  sort_order = EXCLUDED.sort_order;

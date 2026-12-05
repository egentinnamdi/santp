-- Phase 14: Entertainment & Quiz (Figma 13 Entertainment and quiz, screens 76-83b)
-- Tables: campus_events, event_tickets, quizzes, quiz_questions, quiz_attempts, media_tracks

CREATE TABLE IF NOT EXISTS campus_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  date_label TEXT NOT NULL,
  short_date_label TEXT NOT NULL,
  venue TEXT NOT NULL,
  price_kobo INTEGER NOT NULL DEFAULT 0 CHECK (price_kobo >= 0),
  cover_image_url TEXT NOT NULL,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS event_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_code TEXT NOT NULL UNIQUE,
  event_id UUID NOT NULL REFERENCES campus_events(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  holder_name TEXT NOT NULL,
  tier TEXT NOT NULL DEFAULT 'Regular',
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity >= 1 AND quantity <= 10),
  unit_price_kobo INTEGER NOT NULL DEFAULT 0 CHECK (unit_price_kobo >= 0),
  total_kobo INTEGER NOT NULL DEFAULT 0 CHECK (total_kobo >= 0),
  status TEXT NOT NULL DEFAULT 'valid' CHECK (status IN ('valid', 'used', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_event_tickets_user_created
  ON event_tickets (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_event_tickets_event
  ON event_tickets (event_id);

CREATE TABLE IF NOT EXISTS quizzes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS quiz_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quiz_id UUID NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
  question_order INTEGER NOT NULL,
  prompt TEXT NOT NULL,
  options JSONB NOT NULL,
  correct_index INTEGER NOT NULL CHECK (correct_index >= 0),
  explanation TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (quiz_id, question_order)
);

CREATE TABLE IF NOT EXISTS quiz_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quiz_id UUID NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  answers JSONB NOT NULL,
  score INTEGER NOT NULL CHECK (score >= 0),
  total_questions INTEGER NOT NULL CHECK (total_questions > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_quiz_attempts_user_created
  ON quiz_attempts (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS media_tracks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL,
  artist_label TEXT NOT NULL,
  media_type TEXT NOT NULL DEFAULT 'audio' CHECK (media_type IN ('audio', 'video', 'podcast')),
  duration_seconds INTEGER NOT NULL DEFAULT 204 CHECK (duration_seconds > 0),
  duration_label TEXT NOT NULL,
  cover_image_url TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Seed campus events matching Figma 76-80
INSERT INTO campus_events (
  slug, title, description, date_label, short_date_label, venue,
  price_kobo, cover_image_url, is_featured, sort_order
)
VALUES
  (
    'talent-night',
    'Talent Night',
    'Sing, dance, speak or show what you can do. Open to members and guests.',
    'Sat, 19 Dec · 6 PM',
    'Sat, 19 Dec',
    'Main hall',
    50000,
    '/assets/entertainment/talent-night.png',
    TRUE,
    1
  ),
  (
    'open-air-movie',
    'Open-air Movie',
    'Bring a mat and friends for an evening screening under the stars on the campus lawn.',
    'Fri, 8 Jan · 7 PM',
    'Fri, 8 Jan',
    'Campus lawn',
    30000,
    '/assets/entertainment/open-air-movie.png',
    FALSE,
    2
  ),
  (
    'games-evening',
    'Games Evening',
    'Board games, chess, trivia tables and friendly team play across departments.',
    'Sat, 16 Jan · 4 PM',
    'Sat, 16 Jan',
    'Student lounge',
    20000,
    '/assets/entertainment/games-evening.png',
    FALSE,
    3
  )
ON CONFLICT (slug) DO UPDATE SET
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  date_label = EXCLUDED.date_label,
  short_date_label = EXCLUDED.short_date_label,
  venue = EXCLUDED.venue,
  price_kobo = EXCLUDED.price_kobo,
  cover_image_url = EXCLUDED.cover_image_url,
  is_featured = EXCLUDED.is_featured,
  sort_order = EXCLUDED.sort_order;

-- Seed active 5-question campus quiz matching Figma 81, 81b, 82
INSERT INTO quizzes (slug, title, subtitle, is_active)
VALUES (
  'campus-trivia-weekly',
  'Campus quiz',
  'Play and win',
  TRUE
)
ON CONFLICT (slug) DO UPDATE SET
  title = EXCLUDED.title,
  subtitle = EXCLUDED.subtitle,
  is_active = EXCLUDED.is_active;

WITH active_quiz AS (
  SELECT id FROM quizzes WHERE slug = 'campus-trivia-weekly' LIMIT 1
)
INSERT INTO quiz_questions (quiz_id, question_order, prompt, options, correct_index, explanation)
SELECT
  aq.id,
  q.question_order,
  q.prompt,
  q.options::jsonb,
  q.correct_index,
  q.explanation
FROM active_quiz aq
CROSS JOIN (
  VALUES
    (
      1,
      'Which unit is used to measure electrical resistance?',
      '["Volt", "Ohm", "Watt", "Ampere"]',
      1,
      'Electrical resistance is measured in Ohms (Ω).'
    ),
    (
      2,
      'Which language is primarily used to style web pages?',
      '["Python", "CSS", "SQL", "C++"]',
      1,
      'Cascading Style Sheets (CSS) controls layout, colors, and typography on the web.'
    ),
    (
      3,
      'What does HTTP stand for on the internet?',
      '["HyperText Transfer Protocol", "High Text Transfer Port", "Host Tool Transfer Path", "Hyperlink Terminal Process"]',
      0,
      'HTTP stands for HyperText Transfer Protocol.'
    ),
    (
      4,
      'Which planet in our solar system is known as the Red Planet?',
      '["Venus", "Jupiter", "Mars", "Saturn"]',
      2,
      'Iron oxide dust on the surface gives Mars its reddish color.'
    ),
    (
      5,
      'In binary, what decimal number does 1010 represent?',
      '["8", "10", "12", "14"]',
      1,
      '1×8 + 0×4 + 1×2 + 0×1 equals 10.'
    )
) AS q(question_order, prompt, options, correct_index, explanation)
ON CONFLICT (quiz_id, question_order) DO UPDATE SET
  prompt = EXCLUDED.prompt,
  options = EXCLUDED.options,
  correct_index = EXCLUDED.correct_index,
  explanation = EXCLUDED.explanation;

-- Seed campus music & media tracks matching Figma 83 & 83b
INSERT INTO media_tracks (
  slug, title, subtitle, artist_label, media_type,
  duration_seconds, duration_label, cover_image_url, sort_order
)
VALUES
  (
    'campus-mix',
    'Campus Mix',
    'Playlist · 12 tracks',
    'Campus Radio',
    'audio',
    204,
    '3:24',
    '/assets/entertainment/campus-mix.png',
    1
  ),
  (
    'talent-night-highlights',
    'Talent Night highlights',
    'Video · 4 min',
    'SANTP Media',
    'video',
    240,
    '4:00',
    '/assets/entertainment/talent-night.png',
    2
  ),
  (
    'movie-night-recap',
    'Movie night recap',
    'Gallery video · 2 min',
    'SANTP Media',
    'video',
    120,
    '2:00',
    '/assets/entertainment/open-air-movie.png',
    3
  ),
  (
    'games-evening',
    'Games evening',
    'Video · 3 min',
    'SANTP Media',
    'video',
    180,
    '3:00',
    '/assets/entertainment/games-evening.png',
    4
  )
ON CONFLICT (slug) DO UPDATE SET
  title = EXCLUDED.title,
  subtitle = EXCLUDED.subtitle,
  artist_label = EXCLUDED.artist_label,
  media_type = EXCLUDED.media_type,
  duration_seconds = EXCLUDED.duration_seconds,
  duration_label = EXCLUDED.duration_label,
  cover_image_url = EXCLUDED.cover_image_url,
  sort_order = EXCLUDED.sort_order;

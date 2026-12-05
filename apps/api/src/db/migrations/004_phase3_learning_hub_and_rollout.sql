-- Phase 3: Learning Hub, Study Groups, Personal Tutors & Runtime Phase Rollout Control
-- Strictly additive migration so rolling back to Phase 1 or Phase 2 never breaks existing tables.

-- 1. Runtime App Settings (controls live active_phase for instant rollback / roll-forward)
CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO app_settings (key, value)
VALUES ('active_phase', '3')
ON CONFLICT (key) DO NOTHING;

-- 2. Extend trainings table additively for Learning Hub tabs & detail view
ALTER TABLE trainings
  ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'free' CHECK (category IN ('free', 'upcoming', 'certificate')),
  ADD COLUMN IF NOT EXISTS level TEXT NOT NULL DEFAULT 'Beginner',
  ADD COLUMN IF NOT EXISTS meta_label TEXT,
  ADD COLUMN IF NOT EXISTS badge_label TEXT NOT NULL DEFAULT 'FREE',
  ADD COLUMN IF NOT EXISTS instructor_name TEXT NOT NULL DEFAULT 'Tutor Ada',
  ADD COLUMN IF NOT EXISTS instructor_role TEXT NOT NULL DEFAULT 'Your instructor',
  ADD COLUMN IF NOT EXISTS instructor_avatar_url TEXT DEFAULT '/assets/learn/tutor-ada.png',
  ADD COLUMN IF NOT EXISTS hero_image_url TEXT DEFAULT '/assets/learn/course-hero.png',
  ADD COLUMN IF NOT EXISTS seats_count INTEGER;

-- 3. Lessons & Per-User Lesson Progress
CREATE TABLE IF NOT EXISTS training_lessons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  training_id UUID NOT NULL REFERENCES trainings(id) ON DELETE CASCADE,
  lesson_order INTEGER NOT NULL,
  title TEXT NOT NULL,
  duration_minutes INTEGER NOT NULL DEFAULT 12,
  content TEXT NOT NULL,
  takeaway TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (training_id, lesson_order)
);

CREATE TABLE IF NOT EXISTS lesson_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lesson_id UUID NOT NULL REFERENCES training_lessons(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (lesson_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_lesson_progress_user ON lesson_progress(user_id);

-- 4. Study, Training & Tutorial Groups
CREATE TABLE IF NOT EXISTS study_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  group_type TEXT NOT NULL CHECK (group_type IN ('study', 'training', 'tutorial')),
  max_members INTEGER NOT NULL DEFAULT 20,
  seed_members_count INTEGER NOT NULL DEFAULT 0,
  meeting_schedule TEXT NOT NULL,
  next_meeting_label TEXT NOT NULL,
  topic TEXT NOT NULL,
  accent_color TEXT NOT NULL DEFAULT '#ff7a00',
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS study_group_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES study_groups(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('leader', 'member')),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (group_id, user_id)
);

CREATE TABLE IF NOT EXISTS study_group_files (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES study_groups(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  file_type TEXT NOT NULL DEFAULT 'PDF',
  file_size_label TEXT NOT NULL DEFAULT '1.4 MB',
  shared_by_name TEXT NOT NULL,
  shared_by_avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Personal Tutor Requests
CREATE TABLE IF NOT EXISTS tutor_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tutor_name TEXT NOT NULL DEFAULT 'Tutor Ada',
  course_title TEXT NOT NULL,
  preferred_time TEXT NOT NULL,
  help_topic TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'completed', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tutor_requests_user ON tutor_requests(user_id, created_at DESC);

-- 6. Seed / Update Learning Hub Trainings (Free, Upcoming, Certificate)
UPDATE trainings
SET
  category = 'free',
  level = 'Beginner',
  meta_label = '6 lessons · Beginner',
  badge_label = 'FREE',
  thumbnail_url = '/assets/learn/course-product-design.png',
  hero_image_url = '/assets/learn/course-hero.png',
  instructor_name = 'Tutor Ada',
  instructor_role = 'Your instructor',
  instructor_avatar_url = '/assets/learn/tutor-ada.png'
WHERE slug = 'intro-to-product-design';

UPDATE trainings
SET
  title = 'Web Development Basics',
  category = 'free',
  level = 'Beginner',
  meta_label = '10 lessons · Beginner',
  badge_label = 'FREE',
  thumbnail_url = '/assets/learn/course-web-dev.png',
  hero_image_url = '/assets/learn/course-hero.png',
  instructor_name = 'Tutor Chidi',
  instructor_role = 'Frontend mentor',
  instructor_avatar_url = '/assets/learn/tutor-ada.png'
WHERE slug = 'web-development';

UPDATE trainings
SET
  category = 'upcoming',
  level = 'Hands-on',
  meta_label = 'Starts 9 Jan · 30 seats',
  badge_label = 'UPCOMING',
  seats_count = 30,
  is_free = TRUE,
  thumbnail_url = '/assets/learn/course-web-dev.png',
  hero_image_url = '/assets/learn/course-hero.png',
  instructor_name = 'Engr. Emeka',
  instructor_role = 'Energy systems lead',
  instructor_avatar_url = '/assets/learn/tutor-ada.png'
WHERE slug = 'solar-installation';

INSERT INTO trainings (
  slug, title, subtitle, schedule_label, lessons_count, is_free, is_featured,
  category, level, meta_label, badge_label, seats_count,
  thumbnail_url, hero_image_url, instructor_name, instructor_role, instructor_avatar_url
)
VALUES
  (
    'ui-design-bootcamp',
    'UI Design Bootcamp',
    'Design responsive mobile apps and design systems from scratch',
    'Starts 14 Dec · 40 seats',
    8, TRUE, FALSE,
    'upcoming', 'Intermediate', 'Starts 14 Dec · 40 seats', 'UPCOMING', 40,
    '/assets/learn/course-product-design.png', '/assets/learn/course-hero.png',
    'Tutor Ada', 'Lead product designer', '/assets/learn/tutor-ada.png'
  ),
  (
    'data-analysis',
    'Data Analysis',
    'Master spreadsheets, SQL, and dashboards for real campus datasets',
    '8 weeks · Self-paced + Live labs',
    8, FALSE, FALSE,
    'certificate', 'Certificate', 'Certificate · 8 weeks', 'CERT', 60,
    '/assets/learn/course-product-design.png', '/assets/learn/course-hero.png',
    'Dr. Nkechi', 'Data & analytics lead', '/assets/learn/tutor-ada.png'
  ),
  (
    'project-management',
    'Project Management',
    'Plan sprints, lead student teams, and ship capstone projects on time',
    '6 weeks · Cohort certificate',
    6, FALSE, FALSE,
    'certificate', 'Certificate', 'Certificate · 6 weeks', 'CERT', 50,
    '/assets/learn/course-web-dev.png', '/assets/learn/course-hero.png',
    'Tutor Obi', 'Agile & delivery coach', '/assets/learn/tutor-ada.png'
  )
ON CONFLICT (slug) DO UPDATE SET
  category = EXCLUDED.category,
  meta_label = EXCLUDED.meta_label,
  badge_label = EXCLUDED.badge_label,
  thumbnail_url = EXCLUDED.thumbnail_url,
  hero_image_url = EXCLUDED.hero_image_url;

-- 7. Seed Lessons for Courses (matching Figma screen 53 & 53b)
INSERT INTO training_lessons (training_id, lesson_order, title, duration_minutes, content, takeaway)
SELECT t.id, v.ord, v.title, v.mins, v.content, v.takeaway
FROM trainings t
JOIN (
  VALUES
    ('intro-to-product-design', 1, 'What product design is', 12,
      'Product design means solving a real problem for real people. Pick one daily frustration and write down who has it and when.',
      'Write a 2-sentence problem statement about one everyday student pain point on campus.'),
    ('intro-to-product-design', 2, 'Understanding users', 18,
      'Great products start with listening, not guessing. Interview three classmates about how they currently solve the problem and notice where they hesitate or improvise.',
      'List 3 real quotes from classmates describing their current workaround.'),
    ('intro-to-product-design', 3, 'Sketching screens', 15,
      'Before opening any design tool, grab a pen and sketch 4 quick phone frames. Focus on clarity: one primary action per screen and obvious navigation.',
      'Sketch a 3-step flow on paper and test if a friend understands it in 10 seconds.'),
    ('intro-to-product-design', 4, 'Designing in Figma', 24,
      'Turn your best paper sketch into a clean mobile frame using auto-layout, consistent spacing (8px grid), and accessible contrast between text and backgrounds.',
      'Build a clickable 2-screen prototype and share it in your study group for feedback.'),

    ('web-development', 1, 'How the web works', 10,
      'Every website is a conversation between your browser and a server. Learn how HTML gives structure, CSS adds style, and JavaScript brings pages to life.',
      'Inspect any webpage using DevTools and identify its header, main content, and links.'),
    ('web-development', 2, 'Semantic HTML & forms', 16,
      'Use meaningful tags like header, main, nav, and button so your pages work smoothly for keyboards, screen readers, and mobile autofill.',
      'Build a clean signup form with accessible labels and native validation.'),
    ('web-development', 3, 'Mobile-first CSS layouts', 20,
      'Start styling for a 390px phone screen first using Flexbox and CSS Grid, then scale up gracefully for tablets and desktops.',
      'Create a responsive 2-column Explore grid that adapts cleanly on phones.'),
    ('web-development', 4, 'Interactive UI with JavaScript', 22,
      'Handle taps, toggle tabs, validate inputs, and fetch live JSON from an API without reloading the page.',
      'Wire a live search filter that updates results as the user types.'),

    ('ui-design-bootcamp', 1, 'Visual hierarchy & typography', 15,
      'Guide the eye with intentional font weight, size contrast, and generous whitespace so screens feel calm and scannable on small displays.',
      'Audit one app screen and simplify it down to 3 text sizes.'),
    ('ui-design-bootcamp', 2, 'Color systems & contrast', 18,
      'Pair a deep brand primary with a single high-energy accent color and neutral surfaces that pass WCAG AA readability.',
      'Create a 6-token color palette for your bootcamp project.'),
    ('ui-design-bootcamp', 3, 'Component libraries', 20,
      'Design reusable buttons, cards, and inputs once so every screen across your app stays consistent and effortless to maintain.',
      'Build button and input variants with default, focus, and disabled states.'),
    ('ui-design-bootcamp', 4, 'Interactive prototyping', 22,
      'Connect screens with realistic transitions and test your prototype on an actual phone screen.',
      'Run a 5-minute usability test with two peers.'),

    ('solar-installation', 1, 'Load sizing fundamentals', 16,
      'Calculate daily watt-hours for lights, fans, laptops, and routers before selecting panels, batteries, or an inverter.',
      'Build a complete power audit table for a student room.'),
    ('solar-installation', 2, 'Panel wiring: series vs parallel', 18,
      'Understand how series wiring increases voltage while parallel wiring increases current, and how to match your MPPT charge controller.',
      'Diagram a 24V 2-panel array with fuse protection.'),
    ('solar-installation', 3, 'Battery bank safety & care', 14,
      'Compare lithium LiFePO4 and deep-cycle tubular batteries, depth-of-discharge limits, and safe ventilation.',
      'Calculate usable backup hours for a 200Ah battery bank.'),
    ('solar-installation', 4, 'Commissioning & testing', 20,
      'Verify polarity, open-circuit voltage, grounding, and load handover with a digital multimeter before powering appliances.',
      'Complete the 8-point safety checklist.'),

    ('data-analysis', 1, 'Framing analytical questions', 14,
      'Strong analysis begins with a sharp question and clear metrics before you touch a single spreadsheet row.',
      'Define 3 KPIs for a student organization.'),
    ('data-analysis', 2, 'Cleaning messy datasets', 20,
      'Standardize dates, remove duplicates, and handle missing values systematically so your conclusions hold up.',
      'Clean a sample attendance CSV without losing source records.'),
    ('data-analysis', 3, 'SQL queries for real insights', 24,
      'Use SELECT, WHERE, GROUP BY, and JOINs to summarize thousands of records in seconds.',
      'Write a query ranking top departments by participation.'),
    ('data-analysis', 4, 'Building clear dashboards', 18,
      'Choose the right chart for every comparison and highlight the single decision your audience needs to make.',
      'Assemble a 1-page executive summary visual.'),

    ('project-management', 1, 'Scoping a deliverable cleanly', 12,
      'Turn vague goals into clear milestones, owners, and a realistic definition of done.',
      'Write a 1-page project brief for a 2-week sprint.'),
    ('project-management', 2, 'Breaking work into sprints', 16,
      'Sequence dependencies so critical blockers are solved in week one instead of the night before demo day.',
      'Split one feature into 5 testable tasks.'),
    ('project-management', 3, 'Running crisp standups', 14,
      'Keep team syncs under 10 minutes: what shipped, what is next, and what is blocked.',
      'Facilitate one async check-in with your study circle.'),
    ('project-management', 4, 'Retrospectives & handoff', 16,
      'Review outcomes honestly, document lessons learned, and hand off clean artifacts.',
      'Publish a short release summary with next steps.')
) AS v(slug, ord, title, mins, content, takeaway)
  ON t.slug = v.slug
ON CONFLICT (training_id, lesson_order) DO NOTHING;

-- 8. Seed Study / Training / Tutorial Groups (matching Figma 03 & 54)
INSERT INTO study_groups (
  slug, name, group_type, max_members, seed_members_count,
  meeting_schedule, next_meeting_label, topic, accent_color
)
VALUES
  (
    'training-group',
    'Training group',
    'training',
    50,
    32,
    'Meets Wednesdays · 4 PM',
    'Wed, 16 Dec · ICT Hall A',
    'Product Design & Web Dev labs',
    '#0a47c2'
  ),
  (
    'tutorial-class',
    'Tutorial class',
    'tutorial',
    100,
    74,
    'Meets Fridays · 2 PM',
    'Fri, 18 Dec · Lecture Theatre 1',
    'Core engineering & exam prep',
    '#071a52'
  ),
  (
    'study-group',
    'Study group',
    'study',
    20,
    12,
    'Meets Saturdays · 10 AM',
    'Sat, 12 Dec · Lab 2',
    'Peer review, design critiques & coding practice',
    '#ff7a00'
  )
ON CONFLICT (slug) DO NOTHING;

-- 9. Seed Shared Files for Groups (matching Figma 54 Group detail)
INSERT INTO study_group_files (group_id, title, file_type, file_size_label, shared_by_name, shared_by_avatar_url, created_at)
SELECT g.id, f.title, f.ftype, f.fsize, f.author, f.avatar, NOW() - f.age
FROM study_groups g
JOIN (
  VALUES
    ('study-group', 'Week 1 UX Research Template.pdf', 'PDF', '1.8 MB', 'Mmesoma', '/assets/learn/avatar-mmesoma.png', INTERVAL '1 day'),
    ('study-group', 'Mobile Grid & Spacing Cheatsheet.pdf', 'PDF', '940 KB', 'Tutor Ada', '/assets/learn/tutor-ada.png', INTERVAL '3 days'),
    ('study-group', 'Lab 2 Wireframe Exercises.fig', 'FIG', '3.2 MB', 'Chinedu', '/assets/learn/avatar-3.png', INTERVAL '5 days'),
    ('study-group', 'Saturday Study Circle Notes.docx', 'DOC', '420 KB', 'Amaka', '/assets/learn/avatar-1.png', INTERVAL '7 days'),
    ('training-group', 'Cohort 2 Training Syllabus.pdf', 'PDF', '2.1 MB', 'Tutor Ada', '/assets/learn/tutor-ada.png', INTERVAL '2 days'),
    ('training-group', 'HTML & CSS Starter Kit.zip', 'ZIP', '1.1 MB', 'Tutor Chidi', '/assets/learn/avatar-3.png', INTERVAL '4 days'),
    ('tutorial-class', 'Past Questions & Solutions Pack.pdf', 'PDF', '4.5 MB', 'Dr. Nkechi', '/assets/learn/avatar-4.png', INTERVAL '2 days')
) AS f(gslug, title, ftype, fsize, author, avatar, age)
  ON g.slug = f.gslug
WHERE NOT EXISTS (
  SELECT 1 FROM study_group_files existing
  WHERE existing.group_id = g.id AND existing.title = f.title
);

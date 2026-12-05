-- 015_phase12_careers.sql
-- Phase 12 (Figma 11 Careers): job_listings, job_applications, talent_profiles
-- with exact Figma seed data for Jobs, IT placements, and Skills for hire.

CREATE TABLE IF NOT EXISTS job_listings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  listing_type TEXT NOT NULL CHECK (listing_type IN ('job', 'it_placement')),
  title TEXT NOT NULL,
  company TEXT NOT NULL,
  location TEXT NOT NULL,
  compensation_label TEXT NOT NULL DEFAULT 'Entry level',
  work_mode TEXT NOT NULL,
  summary TEXT NOT NULL,
  requirements JSONB NOT NULL DEFAULT '[]'::jsonb,
  logo_initials TEXT NOT NULL DEFAULT 'JB',
  logo_bg TEXT NOT NULL DEFAULT '#0a47c2',
  logo_text_color TEXT NOT NULL DEFAULT '#ffffff',
  posted_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'pending', 'closed')),
  sort_order INTEGER NOT NULL DEFAULT 100,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_job_listings_type_status
  ON job_listings(listing_type, status, sort_order ASC, created_at DESC);

CREATE TABLE IF NOT EXISTS job_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id UUID NOT NULL REFERENCES job_listings(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  portfolio_url TEXT,
  note TEXT NOT NULL,
  cv_label TEXT,
  status TEXT NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted', 'reviewed', 'shortlisted', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (job_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_job_applications_user
  ON job_applications(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS talent_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  full_name TEXT NOT NULL,
  role_title TEXT NOT NULL,
  profile_subtitle TEXT NOT NULL,
  department TEXT,
  rate_label TEXT NOT NULL DEFAULT 'Available for hire',
  bio TEXT NOT NULL,
  skills JSONB NOT NULL DEFAULT '[]'::jsonb,
  recent_work_urls JSONB NOT NULL DEFAULT '[]'::jsonb,
  avatar_url TEXT NOT NULL,
  is_available BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 100,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_talent_profiles_available
  ON talent_profiles(is_available, sort_order ASC, created_at DESC);

-- Seed exact Figma Jobs (45 Careers · Jobs) & IT placements (45b Careers · IT placements)
INSERT INTO job_listings (
  slug,
  listing_type,
  title,
  company,
  location,
  compensation_label,
  work_mode,
  summary,
  requirements,
  logo_initials,
  logo_bg,
  logo_text_color,
  status,
  sort_order
)
VALUES
  (
    'solar-installer-trainee',
    'job',
    'Solar installer trainee',
    'Solar Works',
    'Enugu',
    'Entry level',
    'Part time',
    'Support the team on home installations, learn wiring and testing, and keep a record of each job.',
    '["Basic electrical knowledge", "Safety awareness", "Available on weekends"]'::jsonb,
    'SW',
    '#ff7a00',
    '#111111',
    'open',
    1
  ),
  (
    'graphics-designer',
    'job',
    'Graphics designer',
    'PrintHub',
    'Nsukka',
    'Entry level',
    'Contract',
    'Design event flyers, campus posters, and print-ready brand materials for local clients and student businesses.',
    '["Strong Figma or CorelDraw skills", "Good eye for colour and layout", "Portfolio of 3+ designs"]'::jsonb,
    'PX',
    '#0a47c2',
    '#ffffff',
    'open',
    2
  ),
  (
    'network-support-assistant',
    'job',
    'Network support assistant',
    'NetBridge',
    'Remote',
    'Entry level',
    'Part time',
    'Help monitor small office networks, troubleshoot router and Wi-Fi issues, and document customer support tickets.',
    '["Basic networking fundamentals", "Clear written communication", "Reliable laptop and internet"]'::jsonb,
    'NB',
    '#071a52',
    '#ffffff',
    'open',
    3
  ),
  (
    'electrical-it-student',
    'it_placement',
    'Electrical IT student',
    'Volt Tech',
    'Enugu',
    'IT placement',
    '6 months',
    'Work alongside field engineers on inverter setups, panel wiring, load testing, and weekly maintenance inspections.',
    '["Studying Electrical or Electronic Engineering", "Valid SIWES introduction letter", "Safety boots and willingness to learn"]'::jsonb,
    'VT',
    '#0a47c2',
    '#ffffff',
    'open',
    1
  ),
  (
    'civil-engineering-intern',
    'it_placement',
    'Civil engineering intern',
    'BuildLab',
    'Nsukka',
    'IT placement',
    '6 months',
    'Assist site supervisors with material checks, CAD drawing updates, measurement logs, and daily progress reports.',
    '["Civil Engineering student (300L/400L)", "Basic AutoCAD familiarity", "Available Monday to Friday"]'::jsonb,
    'BL',
    '#2e9e2e',
    '#ffffff',
    'open',
    2
  ),
  (
    'software-it-placement',
    'it_placement',
    'Software IT placement',
    'CodeDen',
    'Remote',
    'IT placement',
    '3 months',
    'Join a product squad building web and mobile tools, fix UI bugs, write tests, and ship features with mentor code reviews.',
    '["Comfortable with HTML, CSS and JavaScript", "Active GitHub profile", "Available 20+ hours weekly"]'::jsonb,
    'CD',
    '#7a54c7',
    '#ffffff',
    'open',
    3
  )
ON CONFLICT (slug) DO UPDATE SET
  listing_type = EXCLUDED.listing_type,
  title = EXCLUDED.title,
  company = EXCLUDED.company,
  location = EXCLUDED.location,
  compensation_label = EXCLUDED.compensation_label,
  work_mode = EXCLUDED.work_mode,
  summary = EXCLUDED.summary,
  requirements = EXCLUDED.requirements,
  logo_initials = EXCLUDED.logo_initials,
  logo_bg = EXCLUDED.logo_bg,
  logo_text_color = EXCLUDED.logo_text_color,
  status = EXCLUDED.status,
  sort_order = EXCLUDED.sort_order,
  updated_at = NOW();

-- Seed exact Figma Talent Profiles (49 Skills for hire & 50 Talent profile)
INSERT INTO talent_profiles (
  slug,
  full_name,
  role_title,
  profile_subtitle,
  department,
  rate_label,
  bio,
  skills,
  recent_work_urls,
  avatar_url,
  is_available,
  sort_order
)
VALUES
  (
    'ada-o',
    'Ada O.',
    'UI design',
    'UI designer · Available for hire',
    'Computer Science',
    'Available for hire',
    'Product and visual designer crafting clean mobile apps, Figma component kits, and crisp event posters for campus founders.',
    '["Mobile apps", "Figma", "Posters"]'::jsonb,
    '["/assets/careers/work-1.png", "/assets/careers/work-2.png", "/assets/careers/work-3.png"]'::jsonb,
    '/assets/careers/avatar-ada.png',
    TRUE,
    1
  ),
  (
    'kelechi-n',
    'Kelechi N.',
    'Electrical wiring',
    'Electrical technician · Available for hire',
    'Electrical Engineering',
    'Available for hire',
    'Hands-on electrical student handling neat domestic wiring, inverter setups, fault diagnosis, and solar backup installations.',
    '["House wiring", "Solar setup", "Fault fixes"]'::jsonb,
    '["/assets/careers/work-2.png", "/assets/careers/work-3.png", "/assets/careers/work-1.png"]'::jsonb,
    '/assets/careers/avatar-kelechi.png',
    TRUE,
    2
  ),
  (
    'mmesoma-u',
    'Mmesoma U.',
    'Fashion design',
    'Fashion designer · Available for hire',
    'Fine & Applied Arts',
    'Available for hire',
    'Custom tailoring and contemporary outfits for graduation, dinner nights, and campus showcases with reliable turnaround.',
    '["Bespoke wear", "Alterations", "Styling"]'::jsonb,
    '["/assets/careers/work-2.png", "/assets/careers/work-1.png", "/assets/careers/work-3.png"]'::jsonb,
    '/assets/careers/avatar-mmesoma.png',
    TRUE,
    3
  ),
  (
    'ifeanyi-e',
    'Ifeanyi E.',
    'Photography',
    'Event photographer · Available for hire',
    'Mass Communication',
    'Available for hire',
    'Portrait, graduation, and event photographer delivering colour-graded galleries within 48 hours across Nsukka and Enugu.',
    '["Portraits", "Events", "Retouching"]'::jsonb,
    '["/assets/careers/work-3.png", "/assets/careers/work-1.png", "/assets/careers/work-2.png"]'::jsonb,
    '/assets/careers/avatar-ifeanyi.png',
    TRUE,
    4
  )
ON CONFLICT (slug) DO UPDATE SET
  full_name = EXCLUDED.full_name,
  role_title = EXCLUDED.role_title,
  profile_subtitle = EXCLUDED.profile_subtitle,
  department = EXCLUDED.department,
  rate_label = EXCLUDED.rate_label,
  bio = EXCLUDED.bio,
  skills = EXCLUDED.skills,
  recent_work_urls = EXCLUDED.recent_work_urls,
  avatar_url = EXCLUDED.avatar_url,
  is_available = EXCLUDED.is_available,
  sort_order = EXCLUDED.sort_order;

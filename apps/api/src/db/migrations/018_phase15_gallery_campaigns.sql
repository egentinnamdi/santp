-- 018_phase15_gallery_campaigns.sql
-- Phase 15 (Figma 14 Gallery, campaigns and adverts):
-- gallery_photos, campaigns, campaign_supporters, advert_placements, adverts.

CREATE TABLE IF NOT EXISTS gallery_photos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  caption TEXT NOT NULL,
  credit TEXT NOT NULL DEFAULT 'SANTP Media',
  image_url TEXT NOT NULL,
  layout_slot INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_gallery_photos_sort
  ON gallery_photos (sort_order ASC, created_at DESC);

CREATE TABLE IF NOT EXISTS campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  goal_count INTEGER NOT NULL DEFAULT 200 CHECK (goal_count > 0),
  goal_note TEXT NOT NULL DEFAULT 'Sample figures',
  supporters_count INTEGER NOT NULL DEFAULT 0 CHECK (supporters_count >= 0),
  image_url TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_campaigns_sort
  ON campaigns (sort_order ASC, created_at DESC);

CREATE TABLE IF NOT EXISTS campaign_supporters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (campaign_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_campaign_supporters_campaign
  ON campaign_supporters (campaign_id);

CREATE INDEX IF NOT EXISTS idx_campaign_supporters_user
  ON campaign_supporters (user_id);

CREATE TABLE IF NOT EXISTS advert_placements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  label TEXT NOT NULL,
  description TEXT NOT NULL,
  amount_kobo INTEGER NOT NULL CHECK (amount_kobo >= 0),
  duration_days INTEGER NOT NULL CHECK (duration_days > 0),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS adverts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  placement_slug TEXT NOT NULL,
  placement_label TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  target_url TEXT,
  image_url TEXT,
  amount_kobo INTEGER NOT NULL CHECK (amount_kobo >= 0),
  duration_days INTEGER NOT NULL CHECK (duration_days > 0),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_adverts_user_created
  ON adverts (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_adverts_status
  ON adverts (status, created_at DESC);

-- Seed 8 gallery photos matching Figma 84 Gallery & 85 Photo viewer
INSERT INTO gallery_photos (
  slug, title, caption, credit, image_url, layout_slot, sort_order
)
VALUES
  (
    'talent-night',
    'Talent Night',
    'Sample caption · Photo credit to be added',
    'SANTP Media',
    '/assets/gallery/photo-1.png',
    1,
    1
  ),
  (
    'outdoor-cinema-night',
    'Outdoor Cinema Night',
    'Evening movie screening with academy members on the courtyard lawn.',
    'SANTP Media',
    '/assets/gallery/photo-2.png',
    2,
    2
  ),
  (
    'board-game-social',
    'Board Game Social',
    'Weekend games night at the student lounge.',
    'SANTP Media',
    '/assets/gallery/photo-3.png',
    3,
    3
  ),
  (
    'campus-sound-night',
    'Campus Sound Night',
    'Student DJ session closing out the academy social.',
    'SANTP Media',
    '/assets/gallery/photo-4.png',
    4,
    4
  ),
  (
    'five-a-side-football',
    'Inter-Department Football',
    'Friendly five-a-side match on the academy sports field.',
    'Sports Committee',
    '/assets/gallery/photo-5.png',
    5,
    5
  ),
  (
    'morning-track-run',
    'Morning Fitness Run',
    'Saturday morning track session with the running club.',
    'Sports Committee',
    '/assets/gallery/photo-6.png',
    6,
    6
  ),
  (
    'academy-hoops-cup',
    'Academy Hoops Cup',
    'Campus basketball tournament semi-final on the outdoor court.',
    'Sports Committee',
    '/assets/gallery/photo-7.png',
    7,
    7
  ),
  (
    'campus-health-outreach',
    'Health Check Outreach',
    'Free wellness checks and blood pressure screening for members.',
    'Health & Welfare',
    '/assets/gallery/photo-8.png',
    8,
    8
  )
ON CONFLICT (slug) DO UPDATE SET
  title = EXCLUDED.title,
  caption = EXCLUDED.caption,
  credit = EXCLUDED.credit,
  image_url = EXCLUDED.image_url,
  layout_slot = EXCLUDED.layout_slot,
  sort_order = EXCLUDED.sort_order;

-- Seed student campaigns matching Figma 86 Campaigns, 87 Campaign detail & 87b Supported
INSERT INTO campaigns (
  slug, title, description, goal_count, goal_note, supporters_count, image_url, sort_order
)
VALUES
  (
    'solar-lamps-night-study',
    'Solar lamps for night study',
    'Help members study after dark with shared solar lamps.',
    200,
    'Sample figures',
    128,
    '/assets/gallery/campaign-solar.png',
    1
  ),
  (
    'library-book-drive',
    'Library book drive',
    'Stock the shared reading room with textbooks and past question guides for every department.',
    200,
    'Sample figures',
    76,
    '/assets/gallery/campaign-library.png',
    2
  )
ON CONFLICT (slug) DO UPDATE SET
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  goal_count = EXCLUDED.goal_count,
  goal_note = EXCLUDED.goal_note,
  image_url = EXCLUDED.image_url,
  sort_order = EXCLUDED.sort_order;

-- Seed advert placement options matching Figma 88 Advertise
INSERT INTO advert_placements (
  slug, label, description, amount_kobo, duration_days, sort_order
)
VALUES
  (
    'home-banner',
    'Home banner',
    'Top of Home · 7 days',
    250000,
    7,
    1
  ),
  (
    'news-feed-spot',
    'News feed spot',
    'Between stories · 7 days',
    150000,
    7,
    2
  ),
  (
    'campaign-boost',
    'Campaign boost',
    'Pinned in Campaigns · 3 days',
    100000,
    3,
    3
  )
ON CONFLICT (slug) DO UPDATE SET
  label = EXCLUDED.label,
  description = EXCLUDED.description,
  amount_kobo = EXCLUDED.amount_kobo,
  duration_days = EXCLUDED.duration_days,
  sort_order = EXCLUDED.sort_order;

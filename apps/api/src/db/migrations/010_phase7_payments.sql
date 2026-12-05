-- 010_phase7_payments.sql
-- Phase 7 (Figma 06 Payments): payment catalog items, user transactions,
-- receipts, Paystack adapter metadata, and rollout active_phase = 7.

CREATE TABLE IF NOT EXISTS payment_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL CHECK (category IN ('votes', 'seller', 'adverts', 'campaigns')),
  title TEXT NOT NULL,
  short_title TEXT NOT NULL,
  subtitle TEXT NOT NULL,
  amount_kobo INTEGER NOT NULL CHECK (amount_kobo > 0),
  service_charge_kobo INTEGER NOT NULL DEFAULT 0 CHECK (service_charge_kobo >= 0),
  is_default_due BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS payment_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  item_id UUID REFERENCES payment_items(id) ON DELETE SET NULL,
  category TEXT NOT NULL CHECK (category IN ('votes', 'seller', 'adverts', 'campaigns')),
  title TEXT NOT NULL,
  short_title TEXT NOT NULL,
  amount_kobo INTEGER NOT NULL CHECK (amount_kobo > 0),
  service_charge_kobo INTEGER NOT NULL DEFAULT 0 CHECK (service_charge_kobo >= 0),
  total_kobo INTEGER NOT NULL CHECK (total_kobo > 0),
  method TEXT NOT NULL CHECK (method IN ('card', 'bank_transfer', 'ussd')),
  status TEXT NOT NULL CHECK (status IN ('pending', 'successful', 'failed')),
  reference TEXT NOT NULL UNIQUE,
  provider TEXT NOT NULL DEFAULT 'santp_checkout',
  provider_reference TEXT,
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payment_tx_user_created
  ON payment_transactions(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_payment_tx_reference
  ON payment_transactions(reference);

INSERT INTO payment_items (
  slug, category, title, short_title, subtitle, amount_kobo, service_charge_kobo, is_default_due, sort_order
)
VALUES
  (
    'home-banner-7d',
    'adverts',
    'Home banner · 7 days',
    'Home banner',
    'Advert placement · Home banner',
    250000,
    0,
    TRUE,
    1
  ),
  (
    'paid-votes-20',
    'votes',
    '20 votes',
    '20 votes',
    'Pageant voting bundle · 20 votes',
    100000,
    0,
    FALSE,
    2
  ),
  (
    'seller-fee',
    'seller',
    'Seller fee',
    'Seller fee',
    'Verified campus seller registration',
    300000,
    0,
    FALSE,
    3
  ),
  (
    'campaign-boost',
    'campaigns',
    'Campaign boost',
    'Campaign boost',
    'Featured student campaign promotion',
    150000,
    0,
    FALSE,
    4
  )
ON CONFLICT (slug) DO UPDATE SET
  category = EXCLUDED.category,
  title = EXCLUDED.title,
  short_title = EXCLUDED.short_title,
  subtitle = EXCLUDED.subtitle,
  amount_kobo = EXCLUDED.amount_kobo,
  service_charge_kobo = EXCLUDED.service_charge_kobo,
  is_default_due = EXCLUDED.is_default_due,
  sort_order = EXCLUDED.sort_order;

INSERT INTO app_settings (key, value, updated_at)
VALUES ('active_phase', '7', NOW())
ON CONFLICT (key) DO UPDATE SET value = '7', updated_at = NOW();

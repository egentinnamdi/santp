import { query } from "../config/db.js";

export interface PhaseDefinition {
  phase: number;
  title: string;
  summary: string;
  gitTag: string;
  routes: string[];
}

export const MAX_IMPLEMENTED_PHASE = 8;

export const PHASE_CATALOG: PhaseDefinition[] = [
  {
    phase: 1,
    title: "Onboarding & Auth",
    summary:
      "Splash, onboarding sliders, role selection, signup, email OTP verification, login, pending approval, password recovery",
    gitTag: "phase-1",
    routes: [
      "/",
      "/onboarding",
      "/choose-role",
      "/signup",
      "/verify-email",
      "/login",
      "/pending",
      "/approved",
      "/forgot-password",
      "/reset-password",
    ],
  },
  {
    phase: 2,
    title: "Home, Search & Notifications",
    summary:
      "Main home dashboard, announcements, Explore grid, global search (trainings/news/people), and notifications inbox",
    gitTag: "phase-2",
    routes: ["/home", "/search", "/notifications"],
  },
  {
    phase: 3,
    title: "Learning Hub & Study Groups",
    summary:
      "Free/Upcoming/Certificate courses, course detail & lessons with progress tracking, study/training/tutorial groups, and personal tutor requests",
    gitTag: "phase-3",
    routes: [
      "/learn",
      "/learn/courses/[slug]",
      "/learn/courses/[slug]/lessons/[order]",
      "/learn/groups/[slug]",
      "/learn/groups/new",
      "/learn/tutor",
      "/learn/tutor/sent",
    ],
  },
  {
    phase: 4,
    title: "News & Posts",
    summary:
      "Categorized News feed, story detail with likes & share sheet, threaded comments, member post composer, and admin post moderation",
    gitTag: "phase-4",
    routes: [
      "/news",
      "/news/[slug]",
      "/news/[slug]/comments",
      "/news/new",
      "/news/submitted",
    ],
  },
  {
    phase: 5,
    title: "Chats",
    summary:
      "Conversation list with Active Now strip & unread badges, real-time group and direct chat threads with optimistic sending & attachments",
    gitTag: "phase-5",
    routes: ["/chats", "/chats/[slug]"],
  },
  {
    phase: 6,
    title: "Real-Time User Chats",
    summary:
      "Real-time SSE chats with doodle wallpaper, timestamps, long-press edit/delete, WhatsApp sent/delivered/seen ticks, typing indicator, Web Push alerts, active-in-app presence & comment-to-DM accept/reject",
    gitTag: "phase-6",
    routes: ["/chats", "/chats/[slug]", "/news/[slug]/comments", "/search"],
  },
  {
    phase: 7,
    title: "Payments",
    summary:
      "Centralized Payments hub (Due now, Paid votes, Seller fee, Adverts, Campaigns), Card/Bank transfer/USSD checkout, Paystack-ready verification, monthly history & shareable/downloadable receipts",
    gitTag: "phase-7",
    routes: [
      "/payments",
      "/payments/checkout",
      "/payments/success/[reference]",
      "/payments/history",
      "/payments/receipt/[reference]",
    ],
  },
  {
    phase: 8,
    title: "Profile, Settings & Help",
    summary:
      "Member profile with live stats & photo upload, Settings with Web Push toggle & logout, Edit profile, Change password with strength meter, and Help & direct Admin support chat",
    gitTag: "phase-8",
    routes: [
      "/profile",
      "/profile/settings",
      "/profile/edit",
      "/profile/password",
      "/profile/help",
    ],
  },
];

let cachedPhase: { value: number; expiresAt: number } | null = null;
const CACHE_TTL_MS = 5_000;

function clampPhase(raw: number): number {
  if (!Number.isFinite(raw)) return MAX_IMPLEMENTED_PHASE;
  return Math.max(1, Math.min(MAX_IMPLEMENTED_PHASE, Math.floor(raw)));
}

export const SystemModel = {
  getEnvOverride(): number | null {
    const raw = process.env.FORCE_ACTIVE_PHASE;
    if (!raw) return null;
    const parsed = Number.parseInt(raw, 10);
    if (!Number.isFinite(parsed)) return null;
    return clampPhase(parsed);
  },

  invalidateCache(): void {
    cachedPhase = null;
  },

  async getActivePhase(): Promise<number> {
    const envOverride = this.getEnvOverride();
    if (envOverride !== null) {
      return envOverride;
    }

    const now = Date.now();
    if (cachedPhase && cachedPhase.expiresAt > now) {
      return cachedPhase.value;
    }

    try {
      const result = await query<{ value: string }>(
        `SELECT value FROM app_settings WHERE key = 'active_phase' LIMIT 1`
      );
      const dbValue = result.rows[0]?.value;
      const phase = dbValue
        ? clampPhase(Number.parseInt(dbValue, 10))
        : MAX_IMPLEMENTED_PHASE;

      cachedPhase = { value: phase, expiresAt: now + CACHE_TTL_MS };
      return phase;
    } catch {
      return MAX_IMPLEMENTED_PHASE;
    }
  },

  async setActivePhase(phase: number, updatedBy: string): Promise<number> {
    const clamped = clampPhase(phase);
    await query(
      `INSERT INTO app_settings (key, value, updated_by, updated_at)
       VALUES ('active_phase', $1, $2, NOW())
       ON CONFLICT (key)
       DO UPDATE SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by, updated_at = NOW()`,
      [String(clamped), updatedBy]
    );
    cachedPhase = { value: clamped, expiresAt: Date.now() + CACHE_TTL_MS };
    return clamped;
  },

  async getPhaseState() {
    const activePhase = await this.getActivePhase();
    const envOverride = this.getEnvOverride();
    return {
      activePhase,
      maxImplementedPhase: MAX_IMPLEMENTED_PHASE,
      envLocked: envOverride !== null,
      phases: PHASE_CATALOG.map((item) => ({
        ...item,
        enabled: item.phase <= activePhase,
      })),
    };
  },
};

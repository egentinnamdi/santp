import { query } from "../config/db.js";

export interface PhaseDefinition {
  phase: number;
  title: string;
  summary: string;
  gitTag: string;
  routes: string[];
}

export const MAX_IMPLEMENTED_PHASE = 15;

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
  {
    phase: 9,
    title: "Innovation Showcase & Competitions",
    summary:
      "Student project gallery, project detail with live applause toggle, competitions hub, entry submission with full-screen work preview, and submission receipt",
    gitTag: "phase-9",
    routes: [
      "/showcase",
      "/showcase/projects/[slug]",
      "/showcase/competitions",
      "/showcase/competitions/[slug]",
      "/showcase/competitions/[slug]/submit",
      "/showcase/submitted",
    ],
  },
  {
    phase: 10,
    title: "Pageant",
    summary:
      "Miss & Mr SANTP Academy contestants, atomic 1-free-vote-per-category enforcement + paid vote bundles, live leaderboard podium, and awards archive",
    gitTag: "phase-10",
    routes: [
      "/pageant",
      "/pageant/contestants/[slug]",
      "/pageant/contestants/[slug]/vote",
      "/pageant/voted",
      "/pageant/leaderboard",
      "/pageant/awards",
    ],
  },
  {
    phase: 11,
    title: "Marketplace",
    summary:
      "Campus items & accommodation listings with search, item/lodge detail views, seller verification application, and new listing creation with photo uploads",
    gitTag: "phase-11",
    routes: [
      "/marketplace",
      "/marketplace/items/[slug]",
      "/marketplace/lodges/[slug]",
      "/marketplace/seller",
      "/marketplace/seller/pending",
      "/marketplace/new",
    ],
  },
  {
    phase: 12,
    title: "Careers",
    summary:
      "Jobs, IT placements, and Skills for hire directory, in-app job applications, student talent profiles, and post-a-job workflow",
    gitTag: "phase-12",
    routes: [
      "/careers",
      "/careers/jobs/[slug]",
      "/careers/jobs/[slug]/apply",
      "/careers/applied",
      "/careers/talent/[slug]",
      "/careers/post",
    ],
  },
  {
    phase: 13,
    title: "Health & Sports",
    summary:
      "Campus sports teams & join requests, match fixtures, 30-day fitness challenge enrollment, and health outreach checkup booking",
    gitTag: "phase-13",
    routes: [
      "/health-sports",
      "/health-sports/teams",
      "/health-sports/teams/[slug]",
      "/health-sports/fixtures",
      "/health-sports/challenge",
      "/health-sports/outreach",
      "/health-sports/outreach/book",
      "/health-sports/outreach/booked",
    ],
  },
  {
    phase: 14,
    title: "Entertainment & Quiz",
    summary:
      "Campus events & QR ticket issuance, server-graded interactive campus quiz with results, and campus music/media player",
    gitTag: "phase-14",
    routes: [
      "/entertainment",
      "/entertainment/events",
      "/entertainment/events/[slug]",
      "/entertainment/events/[slug]/ticket",
      "/entertainment/tickets/[code]",
      "/entertainment/quiz",
      "/entertainment/quiz/result",
      "/entertainment/media",
    ],
  },
  {
    phase: 15,
    title: "Gallery, Campaigns & Adverts",
    summary:
      "Campus photo gallery & fullscreen viewer, student campaigns with live support pledges, self-serve advert placements & My Adverts tracking",
    gitTag: "phase-15",
    routes: [
      "/gallery",
      "/gallery/photos/[id]",
      "/gallery/campaigns",
      "/gallery/campaigns/[slug]",
      "/gallery/advertise",
      "/gallery/advertise/new",
      "/gallery/advertise/submitted",
      "/gallery/advertise/mine",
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

import crypto from "node:crypto";
import { query } from "../config/db.js";

export type JobListingType = "job" | "it_placement";
export type JobListingStatus = "open" | "pending" | "closed";
export type JobApplicationStatus =
  | "submitted"
  | "reviewed"
  | "shortlisted"
  | "rejected";

export interface JobListingItem {
  id: string;
  slug: string;
  listingType: JobListingType;
  title: string;
  company: string;
  location: string;
  compensationLabel: string;
  workMode: string;
  summary: string;
  requirements: string[];
  logoInitials: string;
  logoBg: string;
  logoTextColor: string;
  postedByUserId: string | null;
  status: JobListingStatus;
  hasApplied: boolean;
  createdAt: string;
}

export interface JobApplicationRecord {
  id: string;
  jobId: string;
  userId: string;
  fullName: string;
  email: string;
  phone: string | null;
  portfolioUrl: string | null;
  note: string;
  cvLabel: string | null;
  status: JobApplicationStatus;
  createdAt: string;
}

export interface TalentProfileItem {
  id: string;
  slug: string;
  userId: string | null;
  fullName: string;
  roleTitle: string;
  profileSubtitle: string;
  department: string | null;
  rateLabel: string;
  bio: string;
  skills: string[];
  recentWorkUrls: string[];
  avatarUrl: string;
  isAvailable: boolean;
  createdAt: string;
}

interface JobListingRow {
  id: string;
  slug: string;
  listing_type: JobListingType;
  title: string;
  company: string;
  location: string;
  compensation_label: string;
  work_mode: string;
  summary: string;
  requirements: unknown;
  logo_initials: string;
  logo_bg: string;
  logo_text_color: string;
  posted_by_user_id: string | null;
  status: JobListingStatus;
  has_applied?: boolean;
  created_at: Date;
}

interface JobApplicationRow {
  id: string;
  job_id: string;
  user_id: string;
  full_name: string;
  email: string;
  phone: string | null;
  portfolio_url: string | null;
  note: string;
  cv_label: string | null;
  status: JobApplicationStatus;
  created_at: Date;
}

interface TalentProfileRow {
  id: string;
  slug: string;
  user_id: string | null;
  full_name: string;
  role_title: string;
  profile_subtitle: string;
  department: string | null;
  rate_label: string;
  bio: string;
  skills: unknown;
  recent_work_urls: unknown;
  avatar_url: string;
  is_available: boolean;
  created_at: Date;
}

function parseStringArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .map((item) => (typeof item === "string" ? item.trim() : ""))
      .filter((item) => item.length > 0);
  }
  return [];
}

function toJobListingItem(row: JobListingRow): JobListingItem {
  return {
    id: row.id,
    slug: row.slug,
    listingType: row.listing_type,
    title: row.title,
    company: row.company,
    location: row.location,
    compensationLabel: row.compensation_label,
    workMode: row.work_mode,
    summary: row.summary,
    requirements: parseStringArray(row.requirements),
    logoInitials: row.logo_initials,
    logoBg: row.logo_bg,
    logoTextColor: row.logo_text_color,
    postedByUserId: row.posted_by_user_id,
    status: row.status,
    hasApplied: Boolean(row.has_applied),
    createdAt: row.created_at.toISOString(),
  };
}

function toJobApplicationRecord(row: JobApplicationRow): JobApplicationRecord {
  return {
    id: row.id,
    jobId: row.job_id,
    userId: row.user_id,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone,
    portfolioUrl: row.portfolio_url,
    note: row.note,
    cvLabel: row.cv_label,
    status: row.status,
    createdAt: row.created_at.toISOString(),
  };
}

function toTalentProfileItem(row: TalentProfileRow): TalentProfileItem {
  return {
    id: row.id,
    slug: row.slug,
    userId: row.user_id,
    fullName: row.full_name,
    roleTitle: row.role_title,
    profileSubtitle: row.profile_subtitle,
    department: row.department,
    rateLabel: row.rate_label,
    bio: row.bio,
    skills: parseStringArray(row.skills),
    recentWorkUrls: parseStringArray(row.recent_work_urls),
    avatarUrl: row.avatar_url,
    isAvailable: row.is_available,
    createdAt: row.created_at.toISOString(),
  };
}

const BADGE_PALETTE: Array<{ bg: string; text: string }> = [
  { bg: "#ff7a00", text: "#111111" },
  { bg: "#0a47c2", text: "#ffffff" },
  { bg: "#071a52", text: "#ffffff" },
  { bg: "#2e9e2e", text: "#ffffff" },
  { bg: "#7a54c7", text: "#ffffff" },
];

function buildSlug(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  const suffix = crypto.randomBytes(3).toString("hex");
  return `${base || "role"}-${suffix}`;
}

function buildInitials(company: string): string {
  const words = company
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0);
  if (words.length >= 2) {
    return `${words[0]![0] ?? ""}${words[1]![0] ?? ""}`.toUpperCase();
  }
  const single = words[0] ?? "JB";
  return single.slice(0, 2).toUpperCase();
}

function pickPalette(seed: string): { bg: string; text: string } {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return BADGE_PALETTE[hash % BADGE_PALETTE.length]!;
}

export const CareersModel = {
  async listJobs(options: {
    type?: JobListingType;
    q?: string;
    userId?: string;
  }): Promise<JobListingItem[]> {
    const conditions: string[] = ["jl.status = 'open'"];
    const params: unknown[] = [];

    if (options.type) {
      params.push(options.type);
      conditions.push(`jl.listing_type = $${params.length}`);
    }

    if (options.q && options.q.trim().length > 0) {
      params.push(`%${options.q.trim()}%`);
      const idx = params.length;
      conditions.push(
        `(jl.title ILIKE $${idx} OR jl.company ILIKE $${idx} OR jl.location ILIKE $${idx} OR jl.work_mode ILIKE $${idx})`
      );
    }

    let appliedSelect = "FALSE AS has_applied";
    if (options.userId) {
      params.push(options.userId);
      const userIdx = params.length;
      appliedSelect = `EXISTS (
        SELECT 1 FROM job_applications ja
        WHERE ja.job_id = jl.id AND ja.user_id = $${userIdx}
      ) AS has_applied`;
    }

    const result = await query<JobListingRow>(
      `SELECT jl.*, ${appliedSelect}
       FROM job_listings jl
       WHERE ${conditions.join(" AND ")}
       ORDER BY jl.sort_order ASC, jl.created_at DESC
       LIMIT 100`,
      params
    );

    return result.rows.map(toJobListingItem);
  },

  async getJobBySlug(
    slug: string,
    userId?: string
  ): Promise<JobListingItem | null> {
    const params: unknown[] = [slug];
    let appliedSelect = "FALSE AS has_applied";
    if (userId) {
      params.push(userId);
      appliedSelect = `EXISTS (
        SELECT 1 FROM job_applications ja
        WHERE ja.job_id = jl.id AND ja.user_id = $2
      ) AS has_applied`;
    }

    const result = await query<JobListingRow>(
      `SELECT jl.*, ${appliedSelect}
       FROM job_listings jl
       WHERE jl.slug = $1
       LIMIT 1`,
      params
    );

    const row = result.rows[0];
    return row ? toJobListingItem(row) : null;
  },

  async createApplication(input: {
    jobId: string;
    userId: string;
    fullName: string;
    email: string;
    phone?: string | null;
    portfolioUrl?: string | null;
    note: string;
    cvLabel?: string | null;
  }): Promise<{ application: JobApplicationRecord; alreadyApplied: boolean }> {
    const existing = await query<JobApplicationRow>(
      `SELECT *
       FROM job_applications
       WHERE job_id = $1 AND user_id = $2
       LIMIT 1`,
      [input.jobId, input.userId]
    );

    if (existing.rows[0]) {
      return {
        application: toJobApplicationRecord(existing.rows[0]),
        alreadyApplied: true,
      };
    }

    const result = await query<JobApplicationRow>(
      `INSERT INTO job_applications (
         job_id, user_id, full_name, email, phone, portfolio_url, note, cv_label
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [
        input.jobId,
        input.userId,
        input.fullName,
        input.email,
        input.phone ?? null,
        input.portfolioUrl ?? null,
        input.note,
        input.cvLabel ?? null,
      ]
    );

    return {
      application: toJobApplicationRecord(result.rows[0]!),
      alreadyApplied: false,
    };
  },

  async createJobListing(input: {
    listingType: JobListingType;
    title: string;
    company: string;
    location: string;
    workMode: string;
    compensationLabel?: string;
    summary: string;
    requirements?: string[];
    postedByUserId: string;
    status: JobListingStatus;
  }): Promise<JobListingItem> {
    const slug = buildSlug(input.title);
    const initials = buildInitials(input.company);
    const palette = pickPalette(input.company);
    const compLabel =
      input.compensationLabel?.trim() ||
      (input.listingType === "it_placement" ? "IT placement" : "Entry level");
    const reqList =
      input.requirements && input.requirements.length > 0
        ? input.requirements
        : [
            "Relevant practical interest",
            "Good communication and teamwork",
            "Reliable availability",
          ];

    const result = await query<JobListingRow>(
      `INSERT INTO job_listings (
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
         posted_by_user_id,
         status,
         sort_order
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10, $11, $12, $13, $14, 50)
       RETURNING *, FALSE AS has_applied`,
      [
        slug,
        input.listingType,
        input.title.trim(),
        input.company.trim(),
        input.location.trim(),
        compLabel,
        input.workMode.trim(),
        input.summary.trim(),
        JSON.stringify(reqList),
        initials,
        palette.bg,
        palette.text,
        input.postedByUserId,
        input.status,
      ]
    );

    return toJobListingItem(result.rows[0]!);
  },

  async listTalents(q?: string): Promise<TalentProfileItem[]> {
    const params: unknown[] = [];
    const conditions: string[] = ["is_available = TRUE"];

    if (q && q.trim().length > 0) {
      params.push(`%${q.trim()}%`);
      const idx = params.length;
      conditions.push(
        `(full_name ILIKE $${idx} OR role_title ILIKE $${idx} OR COALESCE(department, '') ILIKE $${idx} OR bio ILIKE $${idx} OR skills::text ILIKE $${idx})`
      );
    }

    const result = await query<TalentProfileRow>(
      `SELECT *
       FROM talent_profiles
       WHERE ${conditions.join(" AND ")}
       ORDER BY sort_order ASC, created_at DESC
       LIMIT 100`,
      params
    );

    return result.rows.map(toTalentProfileItem);
  },

  async getTalentBySlug(slug: string): Promise<TalentProfileItem | null> {
    const result = await query<TalentProfileRow>(
      `SELECT *
       FROM talent_profiles
       WHERE slug = $1
       LIMIT 1`,
      [slug]
    );

    const row = result.rows[0];
    return row ? toTalentProfileItem(row) : null;
  },
};

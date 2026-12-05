import { ApiError, apiRequest } from "./api";

export { ApiError };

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

export interface ApplyJobPayload {
  fullName?: string;
  email?: string;
  phone?: string;
  portfolioUrl?: string;
  note: string;
  cvLabel?: string;
}

export interface CreateJobPayload {
  title: string;
  company: string;
  location: string;
  workMode: string;
  listingType?: JobListingType;
  compensationLabel?: string;
  summary: string;
  requirements?: string[];
}

export const careersApi = {
  listJobs(options: { type?: JobListingType; q?: string } = {}) {
    const params = new URLSearchParams();
    if (options.type) params.set("type", options.type);
    if (options.q?.trim()) params.set("q", options.q.trim());
    const qs = params.toString();

    return apiRequest<{
      success: true;
      type: JobListingType | "all";
      jobs: JobListingItem[];
    }>(`/careers/jobs${qs ? `?${qs}` : ""}`, {
      method: "GET",
      cache: "no-store",
    });
  },

  getJob(slug: string) {
    return apiRequest<{
      success: true;
      job: JobListingItem;
    }>(`/careers/jobs/${encodeURIComponent(slug)}`, {
      method: "GET",
      cache: "no-store",
    });
  },

  applyToJob(slug: string, data: ApplyJobPayload) {
    return apiRequest<{
      success: true;
      message: string;
      application: JobApplicationRecord;
      job: {
        slug: string;
        title: string;
        company: string;
      };
    }>(`/careers/jobs/${encodeURIComponent(slug)}/apply`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  createJob(data: CreateJobPayload) {
    return apiRequest<{
      success: true;
      message: string;
      job: JobListingItem;
    }>("/careers/jobs", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  listTalents(q?: string) {
    const params = new URLSearchParams();
    if (q?.trim()) params.set("q", q.trim());
    const qs = params.toString();

    return apiRequest<{
      success: true;
      talents: TalentProfileItem[];
    }>(`/careers/talents${qs ? `?${qs}` : ""}`, {
      method: "GET",
      cache: "no-store",
    });
  },

  getTalent(slug: string) {
    return apiRequest<{
      success: true;
      talent: TalentProfileItem;
    }>(`/careers/talents/${encodeURIComponent(slug)}`, {
      method: "GET",
      cache: "no-store",
    });
  },
};

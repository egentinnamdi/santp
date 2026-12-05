import { ApiError, apiRequest } from "./api";

export { ApiError };

export interface TeamMemberAvatar {
  initials: string;
  name: string;
  spriteCol: number;
  spriteRow: number;
}

export interface ShowcaseProjectRecord {
  id: string;
  slug: string;
  title: string;
  category: string;
  creatorLabel: string;
  summary: string;
  coverImageUrl: string;
  heroImageUrl: string;
  teamMembers: TeamMemberAvatar[];
  tags: string[];
  isFeatured: boolean;
  applauseCount: number;
  isApplauded: boolean;
  sortOrder: number;
  createdAt: string;
}

export type CompetitionStatus = "open" | "coming_soon" | "closed";
export type CompetitionCardTheme = "navy" | "orange" | "muted";

export interface CompetitionStep {
  number: number;
  title: string;
  subtitle: string;
}

export interface CompetitionRecord {
  id: string;
  slug: string;
  title: string;
  heroTitleLines: string[];
  subtitle: string;
  status: CompetitionStatus;
  statusLabel: string;
  cardTheme: CompetitionCardTheme;
  steps: CompetitionStep[];
  eligibilityTitle: string;
  eligibilitySubtitle: string;
  sortOrder: number;
  createdAt: string;
}

export type EntryStatus = "pending" | "approved" | "rejected";

export interface CompetitionEntryRecord {
  id: string;
  competitionId: string;
  competitionSlug: string;
  competitionTitle: string;
  userId: string;
  submitterName: string;
  title: string;
  category: string;
  description: string;
  link: string | null;
  fileLabel: string | null;
  previewImageUrl: string | null;
  photos: string[];
  status: EntryStatus;
  createdAt: string;
}

export interface SubmitCompetitionEntryPayload {
  title: string;
  category?: string;
  description: string;
  link?: string | null;
  fileLabel?: string | null;
  previewImageUrl?: string | null;
  photos?: string[];
}

export const showcaseApi = {
  getOverview() {
    return apiRequest<{
      success: true;
      featuredProject: ShowcaseProjectRecord | null;
      moreProjects: ShowcaseProjectRecord[];
      projects: ShowcaseProjectRecord[];
      featuredCompetitions: CompetitionRecord[];
    }>("/showcase");
  },

  getProject(slug: string) {
    return apiRequest<{
      success: true;
      project: ShowcaseProjectRecord;
    }>(`/showcase/projects/${encodeURIComponent(slug)}`);
  },

  toggleApplause(slug: string) {
    return apiRequest<{
      success: true;
      projectSlug: string;
      isApplauded: boolean;
      applauseCount: number;
    }>(`/showcase/projects/${encodeURIComponent(slug)}/applaud`, {
      method: "POST",
    });
  },

  listCompetitions() {
    return apiRequest<{
      success: true;
      competitions: CompetitionRecord[];
    }>("/showcase/competitions");
  },

  getCompetition(slug: string) {
    return apiRequest<{
      success: true;
      competition: CompetitionRecord;
      userEntryCount: number;
    }>(`/showcase/competitions/${encodeURIComponent(slug)}`);
  },

  submitEntry(slug: string, payload: SubmitCompetitionEntryPayload) {
    return apiRequest<{
      success: true;
      entry: CompetitionEntryRecord;
    }>(`/showcase/competitions/${encodeURIComponent(slug)}/entries`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
};

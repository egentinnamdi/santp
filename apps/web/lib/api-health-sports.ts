import { ApiError, apiRequest } from "./api";

export { ApiError };

export type TeamJoinRequestStatus = "pending" | "approved" | "declined";
export type HealthBookingStatus = "confirmed" | "cancelled" | "completed";

export interface SportsTeamItem {
  id: string;
  slug: string;
  name: string;
  scheduleLabel: string;
  description: string;
  venue: string;
  coachName: string;
  nextMatchLabel: string;
  imageUrl: string;
  hasRequested: boolean;
  requestStatus: TeamJoinRequestStatus | null;
  createdAt: string;
}

export interface TeamJoinRequestRecord {
  id: string;
  teamId: string;
  userId: string;
  note: string | null;
  status: TeamJoinRequestStatus;
  createdAt: string;
}

export interface FixtureItem {
  id: string;
  slug: string;
  teamId: string | null;
  teamSlug: string | null;
  dayNumber: string;
  monthShort: string;
  title: string;
  metaLabel: string;
  badgeBg: string;
  badgeTextColor: string;
  matchDate: string | null;
}

export interface FitnessChallengeItem {
  id: string;
  slug: string;
  title: string;
  description: string;
  safetyNote: string;
  durationDays: number;
  heroImageUrl: string;
  isActive: boolean;
  hasJoined: boolean;
  currentDay: number;
  participantCount: number;
  joinedAt: string | null;
}

export interface OutreachServiceItem {
  id: string;
  title: string;
  durationLabel: string;
}

export interface HealthBookingRecord {
  id: string;
  userId: string;
  checkType: string;
  bookingDay: string;
  bookingTime: string;
  slot: string;
  fullName: string;
  phone: string | null;
  status: HealthBookingStatus;
  createdAt: string;
}

export interface OutreachDetails {
  title: string;
  description: string;
  heroImageUrl: string;
  emergencyNote: string;
  services: OutreachServiceItem[];
  availableDays: string[];
  availableTimes: string[];
  myBookings: HealthBookingRecord[];
}

export interface HealthSportsOverviewData {
  teamsCount: number;
  fixturesCount: number;
  teams: SportsTeamItem[];
  upcomingFixtures: FixtureItem[];
  activeChallenge: FitnessChallengeItem | null;
  outreach: OutreachDetails;
}

export interface CreateHealthBookingPayload {
  checkType: string;
  day?: string;
  time?: string;
  slot?: string;
  fullName?: string;
  phone?: string;
}

export const healthSportsApi = {
  getOverview() {
    return apiRequest<{
      success: true;
      data: HealthSportsOverviewData;
    }>("/health-sports", {
      method: "GET",
      cache: "no-store",
    });
  },

  listTeams() {
    return apiRequest<{
      success: true;
      teams: SportsTeamItem[];
    }>("/health-sports/teams", {
      method: "GET",
      cache: "no-store",
    });
  },

  getTeam(slug: string) {
    return apiRequest<{
      success: true;
      team: SportsTeamItem;
    }>(`/health-sports/teams/${encodeURIComponent(slug)}`, {
      method: "GET",
      cache: "no-store",
    });
  },

  joinTeam(slug: string, note?: string) {
    return apiRequest<{
      success: true;
      alreadyRequested: boolean;
      message: string;
      request: TeamJoinRequestRecord;
      team: SportsTeamItem;
    }>(`/health-sports/teams/${encodeURIComponent(slug)}/join`, {
      method: "POST",
      body: JSON.stringify(note ? { note } : {}),
    });
  },

  listFixtures() {
    return apiRequest<{
      success: true;
      fixtures: FixtureItem[];
    }>("/health-sports/fixtures", {
      method: "GET",
      cache: "no-store",
    });
  },

  getChallenge() {
    return apiRequest<{
      success: true;
      challenge: FitnessChallengeItem;
    }>("/health-sports/challenge", {
      method: "GET",
      cache: "no-store",
    });
  },

  joinChallenge(slug: string) {
    return apiRequest<{
      success: true;
      alreadyJoined: boolean;
      message: string;
      challenge: FitnessChallengeItem;
    }>(`/health-sports/challenge/${encodeURIComponent(slug)}/join`, {
      method: "POST",
    });
  },

  getOutreach() {
    return apiRequest<{
      success: true;
      outreach: OutreachDetails;
    }>("/health-sports/outreach", {
      method: "GET",
      cache: "no-store",
    });
  },

  createBooking(data: CreateHealthBookingPayload) {
    return apiRequest<{
      success: true;
      message: string;
      booking: HealthBookingRecord;
    }>("/health-sports/outreach/bookings", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },
};

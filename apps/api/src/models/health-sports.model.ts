import { query } from "../config/db.js";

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

interface SportsTeamRow {
  id: string;
  slug: string;
  name: string;
  schedule_label: string;
  description: string;
  venue: string;
  coach_name: string;
  next_match_label: string;
  image_url: string;
  has_requested?: boolean;
  request_status?: TeamJoinRequestStatus | null;
  created_at: Date;
}

interface TeamJoinRequestRow {
  id: string;
  team_id: string;
  user_id: string;
  note: string | null;
  status: TeamJoinRequestStatus;
  created_at: Date;
}

interface FixtureRow {
  id: string;
  slug: string;
  team_id: string | null;
  team_slug: string | null;
  day_number: string;
  month_short: string;
  title: string;
  meta_label: string;
  badge_bg: string;
  badge_text_color: string;
  match_date: Date | string | null;
}

interface FitnessChallengeRow {
  id: string;
  slug: string;
  title: string;
  description: string;
  safety_note: string;
  duration_days: number;
  hero_image_url: string;
  is_active: boolean;
  has_joined?: boolean;
  current_day?: number | null;
  participant_count?: string | number;
  joined_at?: Date | null;
}

interface HealthBookingRow {
  id: string;
  user_id: string;
  check_type: string;
  booking_day: string;
  booking_time: string;
  slot: string;
  full_name: string;
  phone: string | null;
  status: HealthBookingStatus;
  created_at: Date;
}

function toSportsTeamItem(row: SportsTeamRow): SportsTeamItem {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    scheduleLabel: row.schedule_label,
    description: row.description,
    venue: row.venue,
    coachName: row.coach_name,
    nextMatchLabel: row.next_match_label,
    imageUrl: row.image_url,
    hasRequested: Boolean(row.has_requested),
    requestStatus: row.request_status ?? null,
    createdAt: row.created_at.toISOString(),
  };
}

function toTeamJoinRequestRecord(
  row: TeamJoinRequestRow
): TeamJoinRequestRecord {
  return {
    id: row.id,
    teamId: row.team_id,
    userId: row.user_id,
    note: row.note,
    status: row.status,
    createdAt: row.created_at.toISOString(),
  };
}

function toFixtureItem(row: FixtureRow): FixtureItem {
  let matchDate: string | null = null;
  if (row.match_date instanceof Date) {
    matchDate = row.match_date.toISOString().slice(0, 10);
  } else if (typeof row.match_date === "string") {
    matchDate = row.match_date.slice(0, 10);
  }
  return {
    id: row.id,
    slug: row.slug,
    teamId: row.team_id,
    teamSlug: row.team_slug,
    dayNumber: row.day_number,
    monthShort: row.month_short,
    title: row.title,
    metaLabel: row.meta_label,
    badgeBg: row.badge_bg,
    badgeTextColor: row.badge_text_color,
    matchDate,
  };
}

function toFitnessChallengeItem(
  row: FitnessChallengeRow
): FitnessChallengeItem {
  const hasJoined = Boolean(row.has_joined);
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    description: row.description,
    safetyNote: row.safety_note,
    durationDays: Number(row.duration_days),
    heroImageUrl: row.hero_image_url,
    isActive: Boolean(row.is_active),
    hasJoined,
    currentDay: hasJoined ? Math.max(1, Number(row.current_day ?? 1)) : 0,
    participantCount: Number(row.participant_count ?? 0),
    joinedAt: row.joined_at ? row.joined_at.toISOString() : null,
  };
}

function toHealthBookingRecord(row: HealthBookingRow): HealthBookingRecord {
  return {
    id: row.id,
    userId: row.user_id,
    checkType: row.check_type,
    bookingDay: row.booking_day,
    bookingTime: row.booking_time,
    slot: row.slot,
    fullName: row.full_name,
    phone: row.phone,
    status: row.status,
    createdAt: row.created_at.toISOString(),
  };
}

export const OUTREACH_SERVICES: OutreachServiceItem[] = [
  {
    id: "blood-pressure",
    title: "Blood pressure",
    durationLabel: "About 5 minutes",
  },
  {
    id: "weight-and-height",
    title: "Weight and height",
    durationLabel: "About 5 minutes",
  },
  {
    id: "talk-to-a-nurse",
    title: "Talk to a nurse",
    durationLabel: "Private, 10 minutes",
  },
];

export const OUTREACH_DAYS: string[] = [
  "Friday, 18 Dec",
  "Monday, 21 Dec",
  "Wednesday, 23 Dec",
];

export const OUTREACH_TIMES: string[] = [
  "9:00 AM",
  "10:00 AM",
  "11:00 AM",
  "2:00 PM",
  "3:00 PM",
];

export const HealthSportsModel = {
  async listTeams(userId?: string): Promise<SportsTeamItem[]> {
    if (userId) {
      const result = await query<SportsTeamRow>(
        `SELECT
           st.*,
           (tjr.id IS NOT NULL) AS has_requested,
           tjr.status AS request_status
         FROM sports_teams st
         LEFT JOIN team_join_requests tjr
           ON tjr.team_id = st.id AND tjr.user_id = $1
         ORDER BY st.sort_order ASC, st.created_at ASC`,
        [userId]
      );
      return result.rows.map(toSportsTeamItem);
    }

    const result = await query<SportsTeamRow>(
      `SELECT
         st.*,
         FALSE AS has_requested,
         NULL::text AS request_status
       FROM sports_teams st
       ORDER BY st.sort_order ASC, st.created_at ASC`
    );
    return result.rows.map(toSportsTeamItem);
  },

  async getTeamBySlug(
    slug: string,
    userId?: string
  ): Promise<SportsTeamItem | null> {
    if (userId) {
      const result = await query<SportsTeamRow>(
        `SELECT
           st.*,
           (tjr.id IS NOT NULL) AS has_requested,
           tjr.status AS request_status
         FROM sports_teams st
         LEFT JOIN team_join_requests tjr
           ON tjr.team_id = st.id AND tjr.user_id = $2
         WHERE st.slug = $1
         LIMIT 1`,
        [slug, userId]
      );
      const row = result.rows[0];
      return row ? toSportsTeamItem(row) : null;
    }

    const result = await query<SportsTeamRow>(
      `SELECT
         st.*,
         FALSE AS has_requested,
         NULL::text AS request_status
       FROM sports_teams st
       WHERE st.slug = $1
       LIMIT 1`,
      [slug]
    );
    const row = result.rows[0];
    return row ? toSportsTeamItem(row) : null;
  },

  async createTeamJoinRequest(input: {
    teamId: string;
    userId: string;
    note?: string | null;
  }): Promise<{
    request: TeamJoinRequestRecord;
    alreadyRequested: boolean;
  }> {
    const existing = await query<TeamJoinRequestRow>(
      `SELECT *
       FROM team_join_requests
       WHERE team_id = $1 AND user_id = $2
       LIMIT 1`,
      [input.teamId, input.userId]
    );

    if (existing.rows[0]) {
      return {
        request: toTeamJoinRequestRecord(existing.rows[0]),
        alreadyRequested: true,
      };
    }

    const inserted = await query<TeamJoinRequestRow>(
      `INSERT INTO team_join_requests (team_id, user_id, note)
       VALUES ($1, $2, $3)
       ON CONFLICT (team_id, user_id) DO UPDATE SET note = COALESCE(EXCLUDED.note, team_join_requests.note)
       RETURNING *`,
      [input.teamId, input.userId, input.note ?? null]
    );

    return {
      request: toTeamJoinRequestRecord(inserted.rows[0]!),
      alreadyRequested: false,
    };
  },

  async listFixtures(): Promise<FixtureItem[]> {
    const result = await query<FixtureRow>(
      `SELECT *
       FROM fixtures
       ORDER BY sort_order ASC, match_date ASC NULLS LAST, created_at ASC
       LIMIT 50`
    );
    return result.rows.map(toFixtureItem);
  },

  async getActiveChallenge(
    userId?: string
  ): Promise<FitnessChallengeItem | null> {
    if (userId) {
      const result = await query<FitnessChallengeRow>(
        `SELECT
           fc.*,
           (cp.id IS NOT NULL) AS has_joined,
           cp.current_day,
           cp.joined_at,
           (
             SELECT COUNT(*)::int
             FROM challenge_participants cp_all
             WHERE cp_all.challenge_id = fc.id
           ) AS participant_count
         FROM fitness_challenges fc
         LEFT JOIN challenge_participants cp
           ON cp.challenge_id = fc.id AND cp.user_id = $1
         WHERE fc.is_active = TRUE
         ORDER BY fc.created_at DESC
         LIMIT 1`,
        [userId]
      );
      const row = result.rows[0];
      return row ? toFitnessChallengeItem(row) : null;
    }

    const result = await query<FitnessChallengeRow>(
      `SELECT
         fc.*,
         FALSE AS has_joined,
         NULL::int AS current_day,
         NULL::timestamptz AS joined_at,
         (
           SELECT COUNT(*)::int
           FROM challenge_participants cp_all
           WHERE cp_all.challenge_id = fc.id
         ) AS participant_count
       FROM fitness_challenges fc
       WHERE fc.is_active = TRUE
       ORDER BY fc.created_at DESC
       LIMIT 1`
    );
    const row = result.rows[0];
    return row ? toFitnessChallengeItem(row) : null;
  },

  async getChallengeBySlug(
    slug: string,
    userId?: string
  ): Promise<FitnessChallengeItem | null> {
    if (userId) {
      const result = await query<FitnessChallengeRow>(
        `SELECT
           fc.*,
           (cp.id IS NOT NULL) AS has_joined,
           cp.current_day,
           cp.joined_at,
           (
             SELECT COUNT(*)::int
             FROM challenge_participants cp_all
             WHERE cp_all.challenge_id = fc.id
           ) AS participant_count
         FROM fitness_challenges fc
         LEFT JOIN challenge_participants cp
           ON cp.challenge_id = fc.id AND cp.user_id = $2
         WHERE fc.slug = $1
         LIMIT 1`,
        [slug, userId]
      );
      const row = result.rows[0];
      return row ? toFitnessChallengeItem(row) : null;
    }

    const result = await query<FitnessChallengeRow>(
      `SELECT
         fc.*,
         FALSE AS has_joined,
         NULL::int AS current_day,
         NULL::timestamptz AS joined_at,
         (
           SELECT COUNT(*)::int
           FROM challenge_participants cp_all
           WHERE cp_all.challenge_id = fc.id
         ) AS participant_count
       FROM fitness_challenges fc
       WHERE fc.slug = $1
       LIMIT 1`,
      [slug]
    );
    const row = result.rows[0];
    return row ? toFitnessChallengeItem(row) : null;
  },

  async joinChallenge(input: {
    challengeId: string;
    challengeSlug: string;
    userId: string;
  }): Promise<{ challenge: FitnessChallengeItem; alreadyJoined: boolean }> {
    const existing = await query<{ id: string }>(
      `SELECT id
       FROM challenge_participants
       WHERE challenge_id = $1 AND user_id = $2
       LIMIT 1`,
      [input.challengeId, input.userId]
    );

    const alreadyJoined = Boolean(existing.rows[0]);

    if (!alreadyJoined) {
      await query(
        `INSERT INTO challenge_participants (challenge_id, user_id, current_day)
         VALUES ($1, $2, 1)
         ON CONFLICT (challenge_id, user_id) DO NOTHING`,
        [input.challengeId, input.userId]
      );
    }

    const updated = await this.getChallengeBySlug(
      input.challengeSlug,
      input.userId
    );
    return {
      challenge: updated!,
      alreadyJoined,
    };
  },

  async listUserBookings(userId: string): Promise<HealthBookingRecord[]> {
    const result = await query<HealthBookingRow>(
      `SELECT *
       FROM health_bookings
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 20`,
      [userId]
    );
    return result.rows.map(toHealthBookingRecord);
  },

  async getOutreachDetails(userId?: string): Promise<OutreachDetails> {
    const myBookings = userId ? await this.listUserBookings(userId) : [];
    return {
      title: "Campus health outreach",
      description:
        "Free basic checks for members. Dates are samples until the academy confirms.",
      heroImageUrl: "/assets/health-sports/photo-outreach.png",
      emergencyNote: "This is not for emergencies. Go to a clinic right away.",
      services: OUTREACH_SERVICES,
      availableDays: OUTREACH_DAYS,
      availableTimes: OUTREACH_TIMES,
      myBookings,
    };
  },

  async createHealthBooking(input: {
    userId: string;
    checkType: string;
    bookingDay: string;
    bookingTime: string;
    slot: string;
    fullName: string;
    phone?: string | null;
  }): Promise<HealthBookingRecord> {
    const result = await query<HealthBookingRow>(
      `INSERT INTO health_bookings (
         user_id, check_type, booking_day, booking_time, slot, full_name, phone
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [
        input.userId,
        input.checkType,
        input.bookingDay,
        input.bookingTime,
        input.slot,
        input.fullName,
        input.phone ?? null,
      ]
    );

    return toHealthBookingRecord(result.rows[0]!);
  },
};

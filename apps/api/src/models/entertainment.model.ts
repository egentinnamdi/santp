import crypto from "crypto";
import { query } from "../config/db.js";

export type TicketTier = "Regular" | "VIP";
export type TicketStatus = "valid" | "used" | "cancelled";
export type MediaType = "audio" | "video" | "podcast";

export interface CampusEventRecord {
  id: string;
  slug: string;
  title: string;
  description: string;
  dateLabel: string;
  shortDateLabel: string;
  venue: string;
  priceKobo: number;
  coverImageUrl: string;
  isFeatured: boolean;
  sortOrder: number;
  createdAt: string;
}

export interface EventTicketRecord {
  id: string;
  ticketCode: string;
  eventId: string;
  eventSlug: string;
  eventTitle: string;
  eventDateLabel: string;
  eventVenue: string;
  eventCoverImageUrl: string;
  userId: string;
  holderName: string;
  tier: string;
  quantity: number;
  unitPriceKobo: number;
  totalKobo: number;
  status: TicketStatus;
  createdAt: string;
}

export interface QuizQuestionRecord {
  id: string;
  quizId: string;
  questionOrder: number;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string | null;
}

export interface QuizRecord {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  isActive: boolean;
  questionsCount: number;
  createdAt: string;
}

export interface QuizWithQuestions extends QuizRecord {
  questions: QuizQuestionRecord[];
}

export interface QuizAnswerBreakdownItem {
  questionId: string;
  questionOrder: number;
  prompt: string;
  selectedIndex: number;
  correctIndex: number;
  isCorrect: boolean;
  explanation: string | null;
}

export interface QuizAttemptRecord {
  id: string;
  quizId: string;
  quizSlug: string;
  userId: string;
  score: number;
  totalQuestions: number;
  breakdown: QuizAnswerBreakdownItem[];
  createdAt: string;
}

export interface MediaTrackRecord {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  artistLabel: string;
  mediaType: MediaType;
  durationSeconds: number;
  durationLabel: string;
  coverImageUrl: string;
  sortOrder: number;
  createdAt: string;
}

interface EventRow {
  id: string;
  slug: string;
  title: string;
  description: string;
  date_label: string;
  short_date_label: string;
  venue: string;
  price_kobo: number;
  cover_image_url: string;
  is_featured: boolean;
  sort_order: number;
  created_at: Date;
}

interface TicketJoinedRow {
  id: string;
  ticket_code: string;
  event_id: string;
  event_slug: string;
  event_title: string;
  event_date_label: string;
  event_venue: string;
  event_cover_image_url: string;
  user_id: string;
  holder_name: string;
  tier: string;
  quantity: number;
  unit_price_kobo: number;
  total_kobo: number;
  status: TicketStatus;
  created_at: Date;
}

interface QuizRow {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  is_active: boolean;
  questions_count: number;
  created_at: Date;
}

interface QuizQuestionRow {
  id: string;
  quiz_id: string;
  question_order: number;
  prompt: string;
  options: string[];
  correct_index: number;
  explanation: string | null;
}

interface QuizAttemptRow {
  id: string;
  quiz_id: string;
  quiz_slug: string;
  user_id: string;
  score: number;
  total_questions: number;
  answers: QuizAnswerBreakdownItem[];
  created_at: Date;
}

interface MediaTrackRow {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  artist_label: string;
  media_type: MediaType;
  duration_seconds: number;
  duration_label: string;
  cover_image_url: string;
  sort_order: number;
  created_at: Date;
}

function mapEvent(r: EventRow): CampusEventRecord {
  return {
    id: r.id,
    slug: r.slug,
    title: r.title,
    description: r.description,
    dateLabel: r.date_label,
    shortDateLabel: r.short_date_label,
    venue: r.venue,
    priceKobo: r.price_kobo,
    coverImageUrl: r.cover_image_url,
    isFeatured: r.is_featured,
    sortOrder: r.sort_order,
    createdAt: r.created_at.toISOString(),
  };
}

function mapTicket(r: TicketJoinedRow): EventTicketRecord {
  return {
    id: r.id,
    ticketCode: r.ticket_code,
    eventId: r.event_id,
    eventSlug: r.event_slug,
    eventTitle: r.event_title,
    eventDateLabel: r.event_date_label,
    eventVenue: r.event_venue,
    eventCoverImageUrl: r.event_cover_image_url,
    userId: r.user_id,
    holderName: r.holder_name,
    tier: r.tier,
    quantity: r.quantity,
    unitPriceKobo: r.unit_price_kobo,
    totalKobo: r.total_kobo,
    status: r.status,
    createdAt: r.created_at.toISOString(),
  };
}

function mapQuiz(r: QuizRow): QuizRecord {
  return {
    id: r.id,
    slug: r.slug,
    title: r.title,
    subtitle: r.subtitle,
    isActive: r.is_active,
    questionsCount: r.questions_count,
    createdAt: r.created_at.toISOString(),
  };
}

function mapQuestion(r: QuizQuestionRow): QuizQuestionRecord {
  return {
    id: r.id,
    quizId: r.quiz_id,
    questionOrder: r.question_order,
    prompt: r.prompt,
    options: Array.isArray(r.options) ? r.options : [],
    correctIndex: r.correct_index,
    explanation: r.explanation,
  };
}

function mapAttempt(r: QuizAttemptRow): QuizAttemptRecord {
  return {
    id: r.id,
    quizId: r.quiz_id,
    quizSlug: r.quiz_slug,
    userId: r.user_id,
    score: r.score,
    totalQuestions: r.total_questions,
    breakdown: Array.isArray(r.answers) ? r.answers : [],
    createdAt: r.created_at.toISOString(),
  };
}

function mapTrack(r: MediaTrackRow): MediaTrackRecord {
  return {
    id: r.id,
    slug: r.slug,
    title: r.title,
    subtitle: r.subtitle,
    artistLabel: r.artist_label,
    mediaType: r.media_type,
    durationSeconds: r.duration_seconds,
    durationLabel: r.duration_label,
    coverImageUrl: r.cover_image_url,
    sortOrder: r.sort_order,
    createdAt: r.created_at.toISOString(),
  };
}

export function generateTicketCode(): string {
  const num = crypto.randomInt(1000, 9999);
  const hex = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `SANTP-${num}-${hex}`;
}

export const EntertainmentModel = {
  async listEvents(): Promise<CampusEventRecord[]> {
    const res = await query<EventRow>(
      `SELECT id, slug, title, description, date_label, short_date_label,
              venue, price_kobo, cover_image_url, is_featured, sort_order, created_at
       FROM campus_events
       ORDER BY sort_order ASC, created_at ASC`
    );
    return res.rows.map(mapEvent);
  },

  async getFeaturedEvent(): Promise<CampusEventRecord | null> {
    const res = await query<EventRow>(
      `SELECT id, slug, title, description, date_label, short_date_label,
              venue, price_kobo, cover_image_url, is_featured, sort_order, created_at
       FROM campus_events
       ORDER BY is_featured DESC, sort_order ASC
       LIMIT 1`
    );
    return res.rows[0] ? mapEvent(res.rows[0]) : null;
  },

  async getEventBySlug(slug: string): Promise<CampusEventRecord | null> {
    const res = await query<EventRow>(
      `SELECT id, slug, title, description, date_label, short_date_label,
              venue, price_kobo, cover_image_url, is_featured, sort_order, created_at
       FROM campus_events
       WHERE slug = $1
       LIMIT 1`,
      [slug]
    );
    return res.rows[0] ? mapEvent(res.rows[0]) : null;
  },

  async createTicket(input: {
    event: CampusEventRecord;
    userId: string;
    holderName: string;
    tier: TicketTier;
    quantity: number;
  }): Promise<EventTicketRecord> {
    const ticketCode = generateTicketCode();
    const unitPriceKobo =
      input.tier === "VIP"
        ? Math.round(input.event.priceKobo * 2)
        : input.event.priceKobo;
    const totalKobo = unitPriceKobo * input.quantity;

    const res = await query<TicketJoinedRow>(
      `WITH ins AS (
        INSERT INTO event_tickets (
          ticket_code, event_id, user_id, holder_name, tier,
          quantity, unit_price_kobo, total_kobo, status
        )
        VALUES ($1, $2::uuid, $3::uuid, $4, $5, $6, $7, $8, 'valid')
        RETURNING *
      )
      SELECT ins.id, ins.ticket_code, ins.event_id,
             e.slug AS event_slug, e.title AS event_title,
             e.date_label AS event_date_label, e.venue AS event_venue,
             e.cover_image_url AS event_cover_image_url,
             ins.user_id, ins.holder_name, ins.tier, ins.quantity,
             ins.unit_price_kobo, ins.total_kobo, ins.status, ins.created_at
      FROM ins
      INNER JOIN campus_events e ON e.id = ins.event_id`,
      [
        ticketCode,
        input.event.id,
        input.userId,
        input.holderName,
        input.tier,
        input.quantity,
        unitPriceKobo,
        totalKobo,
      ]
    );
    return mapTicket(res.rows[0]);
  },

  async getTicketByCodeForUser(
    code: string,
    userId: string
  ): Promise<EventTicketRecord | null> {
    const res = await query<TicketJoinedRow>(
      `SELECT t.id, t.ticket_code, t.event_id,
              e.slug AS event_slug, e.title AS event_title,
              e.date_label AS event_date_label, e.venue AS event_venue,
              e.cover_image_url AS event_cover_image_url,
              t.user_id, t.holder_name, t.tier, t.quantity,
              t.unit_price_kobo, t.total_kobo, t.status, t.created_at
       FROM event_tickets t
       INNER JOIN campus_events e ON e.id = t.event_id
       WHERE t.ticket_code = $1 AND t.user_id = $2::uuid
       LIMIT 1`,
      [code, userId]
    );
    return res.rows[0] ? mapTicket(res.rows[0]) : null;
  },

  async getLatestTicketForEventAndUser(
    eventId: string,
    userId: string
  ): Promise<EventTicketRecord | null> {
    const res = await query<TicketJoinedRow>(
      `SELECT t.id, t.ticket_code, t.event_id,
              e.slug AS event_slug, e.title AS event_title,
              e.date_label AS event_date_label, e.venue AS event_venue,
              e.cover_image_url AS event_cover_image_url,
              t.user_id, t.holder_name, t.tier, t.quantity,
              t.unit_price_kobo, t.total_kobo, t.status, t.created_at
       FROM event_tickets t
       INNER JOIN campus_events e ON e.id = t.event_id
       WHERE t.event_id = $1::uuid AND t.user_id = $2::uuid
       ORDER BY t.created_at DESC
       LIMIT 1`,
      [eventId, userId]
    );
    return res.rows[0] ? mapTicket(res.rows[0]) : null;
  },

  async countUserTickets(userId: string): Promise<number> {
    const res = await query<{ count: number }>(
      `SELECT COUNT(*)::int AS count
       FROM event_tickets
       WHERE user_id = $1::uuid`,
      [userId]
    );
    return res.rows[0]?.count ?? 0;
  },

  async getActiveQuiz(): Promise<QuizWithQuestions | null> {
    const quizRes = await query<QuizRow>(
      `SELECT q.id, q.slug, q.title, q.subtitle, q.is_active,
              (SELECT COUNT(*)::int FROM quiz_questions qq WHERE qq.quiz_id = q.id) AS questions_count,
              q.created_at
       FROM quizzes q
       WHERE q.is_active = TRUE
       ORDER BY q.created_at DESC
       LIMIT 1`
    );
    const quizRow = quizRes.rows[0];
    if (!quizRow) return null;

    const questionsRes = await query<QuizQuestionRow>(
      `SELECT id, quiz_id, question_order, prompt, options, correct_index, explanation
       FROM quiz_questions
       WHERE quiz_id = $1::uuid
       ORDER BY question_order ASC`,
      [quizRow.id]
    );

    return {
      ...mapQuiz(quizRow),
      questions: questionsRes.rows.map(mapQuestion),
    };
  },

  async getQuizBySlug(slug: string): Promise<QuizWithQuestions | null> {
    const quizRes = await query<QuizRow>(
      `SELECT q.id, q.slug, q.title, q.subtitle, q.is_active,
              (SELECT COUNT(*)::int FROM quiz_questions qq WHERE qq.quiz_id = q.id) AS questions_count,
              q.created_at
       FROM quizzes q
       WHERE q.slug = $1
       LIMIT 1`,
      [slug]
    );
    const quizRow = quizRes.rows[0];
    if (!quizRow) return null;

    const questionsRes = await query<QuizQuestionRow>(
      `SELECT id, quiz_id, question_order, prompt, options, correct_index, explanation
       FROM quiz_questions
       WHERE quiz_id = $1::uuid
       ORDER BY question_order ASC`,
      [quizRow.id]
    );

    return {
      ...mapQuiz(quizRow),
      questions: questionsRes.rows.map(mapQuestion),
    };
  },

  async createQuizAttempt(input: {
    quizId: string;
    quizSlug: string;
    userId: string;
    breakdown: QuizAnswerBreakdownItem[];
    score: number;
    totalQuestions: number;
  }): Promise<QuizAttemptRecord> {
    const res = await query<QuizAttemptRow>(
      `WITH ins AS (
        INSERT INTO quiz_attempts (quiz_id, user_id, answers, score, total_questions)
        VALUES ($1::uuid, $2::uuid, $3::jsonb, $4, $5)
        RETURNING *
      )
      SELECT ins.id, ins.quiz_id, $6::text AS quiz_slug, ins.user_id,
             ins.score, ins.total_questions, ins.answers, ins.created_at
      FROM ins`,
      [
        input.quizId,
        input.userId,
        JSON.stringify(input.breakdown),
        input.score,
        input.totalQuestions,
        input.quizSlug,
      ]
    );
    return mapAttempt(res.rows[0]);
  },

  async getLatestAttemptForUser(
    quizId: string,
    userId: string
  ): Promise<QuizAttemptRecord | null> {
    const res = await query<QuizAttemptRow>(
      `SELECT a.id, a.quiz_id, q.slug AS quiz_slug, a.user_id,
              a.score, a.total_questions, a.answers, a.created_at
       FROM quiz_attempts a
       INNER JOIN quizzes q ON q.id = a.quiz_id
       WHERE a.quiz_id = $1::uuid AND a.user_id = $2::uuid
       ORDER BY a.created_at DESC
       LIMIT 1`,
      [quizId, userId]
    );
    return res.rows[0] ? mapAttempt(res.rows[0]) : null;
  },

  async listMediaTracks(): Promise<MediaTrackRecord[]> {
    const res = await query<MediaTrackRow>(
      `SELECT id, slug, title, subtitle, artist_label, media_type,
              duration_seconds, duration_label, cover_image_url, sort_order, created_at
       FROM media_tracks
       ORDER BY sort_order ASC, created_at ASC`
    );
    return res.rows.map(mapTrack);
  },
};

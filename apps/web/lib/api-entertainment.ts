import { ApiError, apiRequest, formatNaira } from "./api";

export { ApiError, formatNaira };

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

export interface QuizWithQuestions {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  isActive: boolean;
  questionsCount: number;
  createdAt: string;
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

export interface EntertainmentOverviewData {
  featuredEvent: CampusEventRecord | null;
  eventsCount: number;
  activeQuiz: {
    id: string;
    slug: string;
    title: string;
    subtitle: string;
    questionsCount: number;
  } | null;
  mediaCount: number;
  myTicketsCount: number;
}

export interface StoredQuizResult {
  quizSlug: string;
  score: number;
  total: number;
  savedToServer: boolean;
  completedAt: string;
}

const QUIZ_RESULT_STORAGE_KEY = "santp_entertainment_last_quiz_result";

export function saveLastQuizResult(result: StoredQuizResult): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(
      QUIZ_RESULT_STORAGE_KEY,
      JSON.stringify(result)
    );
  } catch {
    // Ignore storage errors
  }
}

export function readLastQuizResult(): StoredQuizResult | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(QUIZ_RESULT_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as StoredQuizResult;
  } catch {
    return null;
  }
}

export const entertainmentApi = {
  getOverview() {
    return apiRequest<{ success: true } & EntertainmentOverviewData>(
      "/entertainment",
      {
        method: "GET",
        cache: "no-store",
      }
    );
  },

  listEvents() {
    return apiRequest<{ success: true; events: CampusEventRecord[] }>(
      "/entertainment/events",
      {
        method: "GET",
        cache: "no-store",
      }
    );
  },

  getEvent(slug: string) {
    return apiRequest<{
      success: true;
      event: CampusEventRecord;
      myTicket: EventTicketRecord | null;
    }>(`/entertainment/events/${encodeURIComponent(slug)}`, {
      method: "GET",
      cache: "no-store",
    });
  },

  issueTicket(
    slug: string,
    data: { quantity?: number; tier?: TicketTier } = {}
  ) {
    return apiRequest<{ success: true; ticket: EventTicketRecord }>(
      `/entertainment/events/${encodeURIComponent(slug)}/tickets`,
      {
        method: "POST",
        body: JSON.stringify(data),
      }
    );
  },

  getTicket(code: string) {
    return apiRequest<{ success: true; ticket: EventTicketRecord }>(
      `/entertainment/tickets/${encodeURIComponent(code)}`,
      {
        method: "GET",
        cache: "no-store",
      }
    );
  },

  getActiveQuiz() {
    return apiRequest<{
      success: true;
      quiz: QuizWithQuestions;
      latestAttempt: QuizAttemptRecord | null;
    }>("/entertainment/quiz", {
      method: "GET",
      cache: "no-store",
    });
  },

  submitQuiz(
    slug: string,
    answers: Array<{ questionId: string; selectedIndex: number }>
  ) {
    return apiRequest<{
      success: true;
      attempt: QuizAttemptRecord;
      score: number;
      total: number;
      breakdown: QuizAnswerBreakdownItem[];
    }>(`/entertainment/quiz/${encodeURIComponent(slug)}/submit`, {
      method: "POST",
      body: JSON.stringify({ answers }),
    });
  },

  listMedia() {
    return apiRequest<{ success: true; tracks: MediaTrackRecord[] }>(
      "/entertainment/media",
      {
        method: "GET",
        cache: "no-store",
      }
    );
  },
};

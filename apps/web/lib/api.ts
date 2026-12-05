export type MemberType = "within" | "outside" | "guest";
export type ApprovalStatus = "pending" | "approved" | "rejected";

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  memberType: MemberType;
  department: string | null;
  registrationNumber: string | null;
  approvalStatus: ApprovalStatus;
  role: "member" | "admin";
  emailVerified: boolean;
  emailVerifiedAt: string | null;
  approvedAt: string | null;
  createdAt: string;
}

export class ApiError extends Error {
  status: number;
  code?: string;
  details?: unknown;

  constructor(
    message: string,
    status: number,
    details?: unknown,
    code?: string
  ) {
    super(message);
    this.status = status;
    this.details = details;
    this.code = code;
  }
}

const API_PREFIX = process.env.NEXT_PUBLIC_API_URL || "/api/v1";

/**
 * Resolves the API URL for both browser and server-side runtime calls:
 * - Browser: relative `/api/v1/...` (routed publicly by Vercel Services rewrites)
 * - Server runtime (Server Components / Route Handlers / Server Actions):
 *   uses the Vercel Services binding `API_SERVICE_URL` privately, falling back
 *   to `API_LOCAL_URL` / `http://localhost:4000` for local `npm run dev`.
 */
export function resolveApiUrl(path: string): string {
  const normalizedPath = `${API_PREFIX.replace(/\/$/, "")}/${path.replace(/^\//, "")}`;

  if (typeof window !== "undefined") {
    return normalizedPath;
  }

  const serviceOrigin =
    process.env.API_SERVICE_URL ||
    process.env.API_LOCAL_URL ||
    "http://localhost:4000";

  return new URL(normalizedPath, serviceOrigin).toString();
}

async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const response = await fetch(resolveApiUrl(path), {
    ...options,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(options.headers ?? {}),
    },
  });

  const payload = (await response.json().catch(() => ({}))) as {
    message?: string;
    code?: string;
    details?: unknown;
    errors?: { fieldErrors?: Record<string, string[]>; formErrors?: string[] };
  };

  if (!response.ok) {
    const fieldError = payload.errors?.fieldErrors
      ? Object.values(payload.errors.fieldErrors).flat()[0]
      : undefined;
    const message =
      fieldError ||
      payload.message ||
      "Something went wrong. Please try again.";
    throw new ApiError(
      message,
      response.status,
      payload.details ?? payload.errors,
      payload.code
    );
  }

  return payload as T;
}

export interface SignupPayload {
  fullName: string;
  email: string;
  password: string;
  memberType: "within" | "outside";
  department?: string;
  registrationNumber?: string;
}

export const authApi = {
  signup(data: SignupPayload) {
    return apiRequest<{
      success: true;
      requiresVerification: true;
      email: string;
      message: string;
    }>("/auth/signup", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  verifyEmail(data: { email: string; code: string }) {
    return apiRequest<{ success: true; message: string; user: AuthUser }>(
      "/auth/verify-email",
      {
        method: "POST",
        body: JSON.stringify(data),
      }
    );
  },

  resendVerification(email: string) {
    return apiRequest<{ success: true; message: string }>(
      "/auth/resend-verification",
      {
        method: "POST",
        body: JSON.stringify({ email }),
      }
    );
  },

  login(data: { email: string; password: string }) {
    return apiRequest<{ success: true; message: string; user: AuthUser }>(
      "/auth/login",
      {
        method: "POST",
        body: JSON.stringify(data),
      }
    );
  },

  logout() {
    return apiRequest<{ success: true; message: string }>("/auth/logout", {
      method: "POST",
    });
  },

  getMe() {
    return apiRequest<{
      success: true;
      authenticated: boolean;
      user: AuthUser | null;
    }>("/auth/me", {
      method: "GET",
      cache: "no-store",
    });
  },

  forgotPassword(email: string) {
    return apiRequest<{
      success: true;
      message: string;
      devResetPath?: string;
    }>("/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
    });
  },

  resetPassword(data: { token: string; password: string }) {
    return apiRequest<{ success: true; message: string }>(
      "/auth/reset-password",
      {
        method: "POST",
        body: JSON.stringify(data),
      }
    );
  },

  updateApproval(userId: string, status: "approved" | "rejected") {
    return apiRequest<{ success: true; user: AuthUser }>(
      `/auth/users/${userId}/approval`,
      {
        method: "PATCH",
        body: JSON.stringify({ status }),
      }
    );
  },
};

const GUEST_STORAGE_KEY = "santp_guest_mode";
const ONBOARDING_SEEN_KEY = "santp_onboarding_seen";

export function setGuestMode(active: boolean) {
  if (typeof window === "undefined") return;
  if (active) {
    window.localStorage.setItem(GUEST_STORAGE_KEY, "1");
  } else {
    window.localStorage.removeItem(GUEST_STORAGE_KEY);
  }
}

export function isGuestMode(): boolean {
  if (typeof window === "undefined") return false;
  return window.localStorage.getItem(GUEST_STORAGE_KEY) === "1";
}

export function markOnboardingSeen() {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(ONBOARDING_SEEN_KEY, "1");
}

export function hasSeenOnboarding(): boolean {
  if (typeof window === "undefined") return false;
  return window.localStorage.getItem(ONBOARDING_SEEN_KEY) === "1";
}

export function getAuthenticatedHomeRoute(user: AuthUser): "/home" | "/pending" {
  return user.approvalStatus === "approved" ? "/home" : "/pending";
}

export interface AnnouncementItem {
  id: string;
  label: string;
  title: string;
  targetHref: string;
}

export interface TrainingItem {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  scheduleLabel: string;
  lessonsCount: number;
  isFree: boolean;
  isFeatured: boolean;
  thumbnailUrl: string | null;
  isJoined: boolean;
}

export interface NewsPostItem {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  authorLabel: string;
  thumbnailUrl: string | null;
  publishedAt: string;
}

export interface HomeFeedData {
  announcement: AnnouncementItem | null;
  featuredTraining: TrainingItem | null;
  latestNews: NewsPostItem[];
  unreadNotifications: number;
}

export type NotificationType =
  | "approval"
  | "news"
  | "chat"
  | "training"
  | "social"
  | "system";

export interface NotificationItem {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  targetHref: string | null;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}

export type SearchScope = "all" | "trainings" | "news" | "people";

export type SearchResultItem =
  | {
      kind: "training";
      id: string;
      slug: string;
      title: string;
      subtitle: string;
      thumbnailUrl: string | null;
      isFree: boolean;
    }
  | {
      kind: "news";
      id: string;
      slug: string;
      title: string;
      subtitle: string;
      publishedAt: string;
      thumbnailUrl: string | null;
    }
  | {
      kind: "person";
      id: string;
      fullName: string;
      subtitle: string;
      memberType: MemberType;
      department: string | null;
    };

export interface AdminUserCounts {
  pending: number;
  approved: number;
  rejected: number;
  total: number;
}

export const homeApi = {
  getFeed() {
    return apiRequest<{ success: true; data: HomeFeedData }>("/home", {
      method: "GET",
      cache: "no-store",
    });
  },

  joinTraining(trainingId: string) {
    return apiRequest<{ success: true; joined: boolean; message: string }>(
      `/home/trainings/${trainingId}/join`,
      {
        method: "POST",
      }
    );
  },
};

export const notificationsApi = {
  list() {
    return apiRequest<{
      success: true;
      unreadCount: number;
      notifications: NotificationItem[];
    }>("/notifications", {
      method: "GET",
      cache: "no-store",
    });
  },

  markRead(id: string) {
    return apiRequest<{ success: true; notification: NotificationItem }>(
      `/notifications/${id}/read`,
      {
        method: "PATCH",
      }
    );
  },

  markAllRead() {
    return apiRequest<{ success: true; markedCount: number }>(
      "/notifications/read-all",
      {
        method: "POST",
      }
    );
  },
};

export const searchApi = {
  query(q: string, type: SearchScope = "all") {
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    params.set("type", type);

    return apiRequest<{
      success: true;
      query: string;
      scope: SearchScope;
      total: number;
      results: SearchResultItem[];
    }>(`/search?${params.toString()}`, {
      method: "GET",
      cache: "no-store",
    });
  },
};

export const adminApi = {
  listUsers(options: { status?: ApprovalStatus | "all"; q?: string } = {}) {
    const params = new URLSearchParams();
    if (options.status) params.set("status", options.status);
    if (options.q?.trim()) params.set("q", options.q.trim());

    return apiRequest<{
      success: true;
      counts: AdminUserCounts;
      users: AuthUser[];
    }>(`/admin/users?${params.toString()}`, {
      method: "GET",
      cache: "no-store",
    });
  },

  updateUserStatus(userId: string, status: ApprovalStatus) {
    return apiRequest<{ success: true; message: string; user: AuthUser }>(
      `/admin/users/${userId}/status`,
      {
        method: "PATCH",
        body: JSON.stringify({ status }),
      }
    );
  },
};

export function formatRelativeTime(isoDate: string): string {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  const minutes = Math.max(1, Math.floor(diffMs / 60_000));
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(isoDate).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
  });
}

export const MEMBER_TYPE_META: Record<
  MemberType,
  {
    label: string;
    subtitle: string;
    barColor: string;
    pillBg: string;
    pillText: string;
  }
> = {
  within: {
    label: "Member · Within",
    subtitle: "I belong to the academy at UNN",
    barColor: "bg-[#2e9e2e]",
    pillBg: "bg-[#e0f3e0]",
    pillText: "text-[#1c6b1c]",
  },
  outside: {
    label: "Member · Outside",
    subtitle: "I am joining from outside",
    barColor: "bg-[#7a54c7]",
    pillBg: "bg-[#efeafd]",
    pillText: "text-[#5a35a6]",
  },
  guest: {
    label: "Guest",
    subtitle: "I only want to look around",
    barColor: "bg-[#9aa5b8]",
    pillBg: "bg-[#eef1f6]",
    pillText: "text-[#5b6472]",
  },
};

export const UNN_DEPARTMENTS = [
  "Computer Science",
  "Electronic Engineering",
  "Electrical Engineering",
  "Mechanical Engineering",
  "Civil Engineering",
  "Mathematics",
  "Physics & Astronomy",
  "Statistics",
  "Architecture",
  "Mass Communication",
  "Economics",
  "Business Administration",
  "Medicine & Surgery",
  "Pharmacy",
  "Law",
  "Education",
  "Other Department",
] as const;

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
  avatarUrl?: string | null;
  pushNotificationsEnabled?: boolean;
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

export async function apiRequest<T>(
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

export interface PhaseInfo {
  phase: number;
  title: string;
  summary: string;
  gitTag: string;
  routes: string[];
  enabled: boolean;
}

export interface PhaseState {
  activePhase: number;
  maxImplementedPhase: number;
  envLocked: boolean;
  phases: PhaseInfo[];
}

export type CourseCategory = "free" | "upcoming" | "certificate";
export type GroupType = "study" | "training" | "tutorial";

export interface LearnCourseSummary {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  category: CourseCategory;
  level: string;
  metaLabel: string;
  badgeLabel: string;
  scheduleLabel: string;
  lessonsCount: number;
  actualLessonsCount: number;
  completedLessonsCount: number;
  progressPercent: number;
  isFree: boolean;
  isJoined: boolean;
  seatsCount: number | null;
  thumbnailUrl: string;
  heroImageUrl: string;
  instructorName: string;
  instructorRole: string;
  instructorAvatarUrl: string;
}

export interface LearnLessonItem {
  id: string;
  lessonOrder: number;
  title: string;
  durationMinutes: number;
  content: string;
  takeaway: string | null;
  isCompleted: boolean;
  isUnlocked: boolean;
}

export interface LearnCourseDetail extends LearnCourseSummary {
  lessons: LearnLessonItem[];
}

export interface StudyGroupItem {
  id: string;
  slug: string;
  name: string;
  groupType: GroupType;
  maxMembers: number;
  memberCount: number;
  meetingSchedule: string;
  nextMeetingLabel: string;
  topic: string;
  accentColor: string;
  isMember: boolean;
}

export interface StudyGroupFileItem {
  id: string;
  title: string;
  fileType: string;
  fileSizeLabel: string;
  sharedByName: string;
  sharedByAvatarUrl: string | null;
  createdAt: string;
}

export interface StudyGroupDetail extends StudyGroupItem {
  files: StudyGroupFileItem[];
}

export interface TutorRequestItem {
  id: string;
  tutorName: string;
  courseTitle: string;
  preferredTime: string;
  helpTopic: string;
  status: string;
  createdAt: string;
}

export interface LearnHubData {
  courses: LearnCourseSummary[];
  groups: StudyGroupItem[];
  tutorRequestsCount: number;
}

export type NewsCategory = "academy" | "events" | "christian";
export type PostModerationStatus = "pending" | "approved" | "rejected";

export interface NewsPostDetail {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  body: string;
  category: NewsCategory;
  authorId: string | null;
  authorLabel: string;
  authorInitials: string;
  thumbnailUrl: string | null;
  heroVariant: "expo" | "photo";
  heroKicker: string | null;
  isFeatured: boolean;
  status: PostModerationStatus;
  likesCount: number;
  commentsCount: number;
  isLiked: boolean;
  publishedAt: string;
  createdAt: string;
}

export interface NewsCommentItem {
  id: string;
  postId: string;
  parentId: string | null;
  authorUserId: string;
  authorName: string;
  authorDepartment: string | null;
  authorAvatarUrl: string | null;
  isAdminReply: boolean;
  body: string;
  likesCount: number;
  isLiked: boolean;
  createdAt: string;
}

export interface AdminPostCounts {
  pending: number;
  approved: number;
  rejected: number;
  total: number;
}

export type ConversationType = "group" | "dm" | "admin";
export type DmStatus = "pending" | "accepted" | "rejected";

export interface ChatPersonItem {
  id: string;
  fullName: string;
  initials: string;
  department: string | null;
  memberType: MemberType;
  role: "member" | "admin";
  lastSeenAt: string;
  isOnline: boolean;
  conversationSlug?: string;
}

export interface ChatConversationSummary {
  id: string;
  slug: string;
  title: string;
  conversationType: ConversationType;
  dmStatus: DmStatus;
  initiatedBy: string | null;
  isIncomingRequest: boolean;
  avatarInitials: string;
  avatarColor: string;
  avatarUrl: string | null;
  studyGroupSlug: string | null;
  peerUser: ChatPersonItem | null;
  lastMessagePreview: string;
  lastMessageAt: string;
  unreadCount: number;
}

export type MessageTickStatus = "sent" | "delivered" | "seen";

export interface TypingUserItem {
  id: string;
  fullName: string;
}

export interface ChatMessageItem {
  id: string;
  conversationId: string;
  senderUserId: string;
  senderName: string;
  senderInitials: string;
  isMe: boolean;
  body: string;
  attachmentLabel: string | null;
  status: MessageTickStatus;
  deliveredAt: string | null;
  seenAt: string | null;
  editedAt: string | null;
  deletedAt: string | null;
  updatedAt: string;
  createdAt: string;
}

export type PaymentCategory = "votes" | "seller" | "adverts" | "campaigns";
export type PaymentMethod = "card" | "bank_transfer" | "ussd";
export type PaymentStatus = "pending" | "successful" | "failed";

export interface PaymentItemRecord {
  id: string;
  slug: string;
  category: PaymentCategory;
  title: string;
  shortTitle: string;
  subtitle: string;
  amountKobo: number;
  serviceChargeKobo: number;
  totalKobo: number;
  isDefaultDue: boolean;
}

export interface PaymentTransactionRecord {
  id: string;
  userId: string;
  paidBy: string;
  itemId: string | null;
  category: PaymentCategory;
  title: string;
  shortTitle: string;
  amountKobo: number;
  serviceChargeKobo: number;
  totalKobo: number;
  method: PaymentMethod;
  status: PaymentStatus;
  reference: string;
  provider: string;
  paidAt: string | null;
  createdAt: string;
}

export function formatNaira(kobo: number): string {
  const naira = Math.round(kobo / 100);
  return `₦${naira.toLocaleString("en-NG")}`;
}

export function formatPaymentMethod(method: PaymentMethod): string {
  if (method === "card") return "Card";
  if (method === "bank_transfer") return "Bank transfer";
  return "USSD";
}

export function formatPaymentDate(iso: string, includeYear = true): string {
  const date = new Date(iso);
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    ...(includeYear ? { year: "numeric" } : {}),
  });
}

export interface ProfileStats {
  trainingsCount: number;
  groupsCount: number;
  certificatesCount: number;
}

export interface MyPostSummary {
  id: string;
  slug: string;
  title: string;
  category: "academy" | "events" | "christian";
  status: "pending" | "approved" | "rejected";
  publishedAt: string;
  createdAt: string;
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

  setActivePhase(phase: number) {
    return apiRequest<({ success: true; message: string } & PhaseState)>(
      "/admin/phase",
      {
        method: "PATCH",
        body: JSON.stringify({ phase }),
      }
    );
  },

  listPosts(status: PostModerationStatus | "all" = "pending") {
    return apiRequest<{
      success: true;
      counts: AdminPostCounts;
      posts: NewsPostDetail[];
    }>(`/admin/posts?status=${encodeURIComponent(status)}`, {
      method: "GET",
      cache: "no-store",
    });
  },

  updatePostStatus(postId: string, status: PostModerationStatus) {
    return apiRequest<{
      success: true;
      message: string;
      post: NewsPostDetail;
    }>(`/admin/posts/${encodeURIComponent(postId)}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
  },
};

export const newsApi = {
  listFeed(category: NewsCategory | "all" = "all") {
    return apiRequest<{
      success: true;
      category: NewsCategory | "all";
      posts: NewsPostDetail[];
    }>(`/news?category=${encodeURIComponent(category)}`, {
      method: "GET",
      cache: "no-store",
    });
  },

  getPost(slug: string) {
    return apiRequest<{ success: true; post: NewsPostDetail }>(
      `/news/${encodeURIComponent(slug)}`,
      {
        method: "GET",
        cache: "no-store",
      }
    );
  },

  toggleLike(slug: string) {
    return apiRequest<{ success: true; liked: boolean; likesCount: number }>(
      `/news/${encodeURIComponent(slug)}/like`,
      { method: "POST" }
    );
  },

  listComments(slug: string) {
    return apiRequest<{
      success: true;
      postId: string;
      postTitle: string;
      comments: NewsCommentItem[];
    }>(`/news/${encodeURIComponent(slug)}/comments`, {
      method: "GET",
      cache: "no-store",
    });
  },

  createComment(slug: string, data: { body: string; parentId?: string | null }) {
    return apiRequest<{
      success: true;
      message: string;
      comment: NewsCommentItem;
    }>(`/news/${encodeURIComponent(slug)}/comments`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  toggleCommentLike(commentId: string) {
    return apiRequest<{ success: true; liked: boolean; likesCount: number }>(
      `/news/comments/${encodeURIComponent(commentId)}/like`,
      { method: "POST" }
    );
  },

  createPost(data: {
    category: NewsCategory;
    title: string;
    body: string;
    thumbnailUrl?: string | null;
  }) {
    return apiRequest<{
      success: true;
      message: string;
      post: NewsPostDetail;
    }>("/news", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },
};

export const chatsApi = {
  list(q?: string) {
    const queryStr = q?.trim() ? `?q=${encodeURIComponent(q.trim())}` : "";
    return apiRequest<{
      success: true;
      authenticated: boolean;
      conversations: ChatConversationSummary[];
      activeNow: ChatPersonItem[];
    }>(`/chats${queryStr}`, {
      method: "GET",
      cache: "no-store",
    });
  },

  listPeople() {
    return apiRequest<{
      success: true;
      people: ChatPersonItem[];
    }>("/chats/people", {
      method: "GET",
      cache: "no-store",
    });
  },

  openDirectChat(targetUserId: string, sourceCommentId?: string) {
    return apiRequest<{
      success: true;
      conversation: ChatConversationSummary;
    }>("/chats/dm", {
      method: "POST",
      body: JSON.stringify({ targetUserId, sourceCommentId }),
    });
  },

  respondToRequest(slug: string, action: "accept" | "reject") {
    return apiRequest<{
      success: true;
      action: "accept" | "reject";
      conversation: ChatConversationSummary;
    }>(`/chats/${encodeURIComponent(slug)}/request`, {
      method: "PATCH",
      body: JSON.stringify({ action }),
    });
  },

  heartbeatPresence() {
    return fetch(resolveApiUrl("/chats/presence"), {
      method: "POST",
      credentials: "include",
      keepalive: true,
    }).catch(() => {});
  },

  sendOfflineBeacon() {
    if (typeof navigator === "undefined") return;
    const url = resolveApiUrl("/chats/presence/offline");
    if ("sendBeacon" in navigator) {
      navigator.sendBeacon(url);
    } else {
      fetch(url, {
        method: "POST",
        credentials: "include",
        keepalive: true,
      }).catch(() => {});
    }
  },

  getThread(slug: string) {
    return apiRequest<{
      success: true;
      conversation: ChatConversationSummary;
      messages: ChatMessageItem[];
      typingUsers: TypingUserItem[];
      cursor: string;
    }>(`/chats/${encodeURIComponent(slug)}`, {
      method: "GET",
      cache: "no-store",
    });
  },

  sendMessage(
    slug: string,
    data: { body: string; attachmentLabel?: string | null }
  ) {
    return apiRequest<{
      success: true;
      message: ChatMessageItem;
    }>(`/chats/${encodeURIComponent(slug)}/messages`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  editMessage(slug: string, messageId: string, body: string) {
    return apiRequest<{
      success: true;
      message: ChatMessageItem;
    }>(
      `/chats/${encodeURIComponent(slug)}/messages/${encodeURIComponent(messageId)}`,
      {
        method: "PATCH",
        body: JSON.stringify({ body }),
      }
    );
  },

  deleteMessage(slug: string, messageId: string) {
    return apiRequest<{
      success: true;
      message: ChatMessageItem;
    }>(
      `/chats/${encodeURIComponent(slug)}/messages/${encodeURIComponent(messageId)}`,
      {
        method: "DELETE",
      }
    );
  },

  setTyping(slug: string, isTyping: boolean) {
    return fetch(resolveApiUrl(`/chats/${encodeURIComponent(slug)}/typing`), {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isTyping }),
      keepalive: true,
    }).catch(() => {});
  },

  getVapidPublicKey() {
    return apiRequest<{
      success: true;
      publicKey: string | null;
    }>("/chats/push/vapid-key", {
      method: "GET",
      cache: "no-store",
    });
  },

  subscribePush(sub: {
    endpoint: string;
    keys: { p256dh: string; auth: string };
  }) {
    return apiRequest<{ success: true }>("/chats/push/subscribe", {
      method: "POST",
      body: JSON.stringify(sub),
    });
  },

  unsubscribePush(endpoint: string) {
    return apiRequest<{ success: true }>("/chats/push/unsubscribe", {
      method: "POST",
      body: JSON.stringify({ endpoint }),
    });
  },

  getThreadStreamUrl(slug: string, afterIso?: string): string {
    const qs = afterIso ? `?after=${encodeURIComponent(afterIso)}` : "";
    return resolveApiUrl(`/chats/${encodeURIComponent(slug)}/stream${qs}`);
  },

  getInboxStreamUrl(): string {
    return resolveApiUrl("/chats/inbox-stream");
  },
};

export const paymentsApi = {
  getOverview() {
    return apiRequest<{
      success: true;
      authenticated: boolean;
      dueItem: PaymentItemRecord | null;
      items: PaymentItemRecord[];
      recentTransactions: PaymentTransactionRecord[];
      totalPaidThisTermKobo: number;
    }>("/payments", {
      method: "GET",
      cache: "no-store",
    });
  },

  getItem(slug: string) {
    return apiRequest<{
      success: true;
      item: PaymentItemRecord;
    }>(`/payments/items/${encodeURIComponent(slug)}`, {
      method: "GET",
      cache: "no-store",
    });
  },

  checkout(data: { itemSlug: string; method: PaymentMethod }) {
    return apiRequest<{
      success: true;
      transaction: PaymentTransactionRecord;
      authorizationUrl: string | null;
    }>("/payments/checkout", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  verify(reference: string) {
    return apiRequest<{
      success: true;
      transaction: PaymentTransactionRecord;
    }>(`/payments/verify/${encodeURIComponent(reference)}`, {
      method: "GET",
      cache: "no-store",
    });
  },

  listHistory() {
    return apiRequest<{
      success: true;
      totalPaidThisTermKobo: number;
      transactions: PaymentTransactionRecord[];
    }>("/payments/history", {
      method: "GET",
      cache: "no-store",
    });
  },

  getReceipt(reference: string) {
    return apiRequest<{
      success: true;
      transaction: PaymentTransactionRecord;
    }>(`/payments/receipts/${encodeURIComponent(reference)}`, {
      method: "GET",
      cache: "no-store",
    });
  },
};

export const profileApi = {
  getOverview() {
    return apiRequest<{
      success: true;
      user: AuthUser;
      stats: ProfileStats;
      myPosts: MyPostSummary[];
    }>("/profile", {
      method: "GET",
      cache: "no-store",
    });
  },

  updateProfile(data: {
    fullName: string;
    department?: string | null;
    avatarUrl?: string | null;
  }) {
    return apiRequest<{
      success: true;
      user: AuthUser;
    }>("/profile", {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  },

  updateSettings(data: { pushNotificationsEnabled: boolean }) {
    return apiRequest<{
      success: true;
      user: AuthUser;
    }>("/profile/settings", {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  },

  changePassword(data: { currentPassword: string; newPassword: string }) {
    return apiRequest<{
      success: true;
      message: string;
    }>("/profile/password", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  openSupportChat() {
    return apiRequest<
      | { success: true; isAdminSelf: true }
      | { success: true; isAdminSelf: false; slug: string; adminName: string }
    >("/profile/support-chat", {
      method: "POST",
    });
  },
};

export const systemApi = {
  getPhaseState() {
    return apiRequest<{ success: true } & PhaseState>("/system/phase", {
      method: "GET",
      cache: "no-store",
    });
  },
};

export const learnApi = {
  getHub() {
    return apiRequest<{ success: true; data: LearnHubData }>("/learn/hub", {
      method: "GET",
      cache: "no-store",
    });
  },

  getCourse(slug: string) {
    return apiRequest<{ success: true; course: LearnCourseDetail }>(
      `/learn/courses/${encodeURIComponent(slug)}`,
      {
        method: "GET",
        cache: "no-store",
      }
    );
  },

  joinCourse(slug: string) {
    return apiRequest<{
      success: true;
      message: string;
      course: LearnCourseDetail;
    }>(`/learn/courses/${encodeURIComponent(slug)}/join`, {
      method: "POST",
    });
  },

  completeLesson(slug: string, lessonOrder: number) {
    return apiRequest<{
      success: true;
      message: string;
      courseTitle: string;
      lessonTitle: string;
      completedCount: number;
      totalLessons: number;
      progressPercent: number;
      nextLessonOrder: number | null;
      courseCompleted: boolean;
    }>(
      `/learn/courses/${encodeURIComponent(slug)}/lessons/${lessonOrder}/complete`,
      {
        method: "POST",
      }
    );
  },

  getGroup(slug: string) {
    return apiRequest<{ success: true; group: StudyGroupDetail }>(
      `/learn/groups/${encodeURIComponent(slug)}`,
      {
        method: "GET",
        cache: "no-store",
      }
    );
  },

  createGroup(data: {
    name: string;
    groupType: GroupType;
    meetingDay: string;
    topic: string;
  }) {
    return apiRequest<{
      success: true;
      message: string;
      group: StudyGroupDetail;
    }>("/learn/groups", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  joinGroup(slug: string) {
    return apiRequest<{
      success: true;
      message: string;
      group: StudyGroupDetail;
    }>(`/learn/groups/${encodeURIComponent(slug)}/join`, {
      method: "POST",
    });
  },

  leaveGroup(slug: string) {
    return apiRequest<{
      success: true;
      message: string;
      group: StudyGroupDetail;
    }>(`/learn/groups/${encodeURIComponent(slug)}/leave`, {
      method: "DELETE",
    });
  },

  createTutorRequest(data: {
    tutorName?: string;
    courseTitle: string;
    preferredTime: string;
    helpTopic: string;
  }) {
    return apiRequest<{
      success: true;
      message: string;
      request: TutorRequestItem;
    }>("/learn/tutor-requests", {
      method: "POST",
      body: JSON.stringify(data),
    });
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

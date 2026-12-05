"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  adminApi,
  type AdminPostCounts,
  ApiError,
  ApprovalStatus,
  authApi,
  AuthUser,
  AdminUserCounts,
  formatRelativeTime,
  MEMBER_TYPE_META,
  type NewsPostDetail,
  type PostModerationStatus,
} from "@/lib/api";
import { usePhase } from "@/components/providers/phase-provider";

type FilterStatus = ApprovalStatus | "all";

const FILTER_TABS: { key: FilterStatus; label: string }[] = [
  { key: "pending", label: "Pending" },
  { key: "approved", label: "Approved" },
  { key: "rejected", label: "Rejected" },
  { key: "all", label: "All" },
];

const STATUS_BADGE: Record<
  ApprovalStatus,
  { label: string; bg: string; text: string; dot: string }
> = {
  pending: {
    label: "Pending",
    bg: "bg-[#fff4e6]",
    text: "text-[#b85a00]",
    dot: "bg-[#ff7a00]",
  },
  approved: {
    label: "Approved",
    bg: "bg-[#e7f7ec]",
    text: "text-[#176e36]",
    dot: "bg-[#22a052]",
  },
  rejected: {
    label: "Rejected",
    bg: "bg-[#fdecec]",
    text: "text-[#b42318]",
    dot: "bg-[#d92d20]",
  },
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function TempAdminDashboardPage() {
  const {
    activePhase,
    envLocked,
    phases,
    refreshPhase,
    setLocalPhaseState,
  } = usePhase();
  const [switchingPhase, setSwitchingPhase] = useState<number | null>(null);
  const [me, setMe] = useState<AuthUser | null>(null);
  const [authState, setAuthState] = useState<
    "loading" | "unauthenticated" | "forbidden" | "authorized"
  >("loading");

  const [adminSection, setAdminSection] = useState<"members" | "posts">(
    "members"
  );
  const [postFilter, setPostFilter] = useState<PostModerationStatus | "all">(
    "pending"
  );
  const [posts, setPosts] = useState<NewsPostDetail[]>([]);
  const [postCounts, setPostCounts] = useState<AdminPostCounts>({
    pending: 0,
    approved: 0,
    rejected: 0,
    total: 0,
  });
  const [postsLoading, setPostsLoading] = useState(false);
  const [mutatingPostId, setMutatingPostId] = useState<string | null>(null);

  const [filter, setFilter] = useState<FilterStatus>("pending");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");

  const [users, setUsers] = useState<AuthUser[]>([]);
  const [counts, setCounts] = useState<AdminUserCounts>({
    pending: 0,
    approved: 0,
    rejected: 0,
    total: 0,
  });
  const [listLoading, setListLoading] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [mutatingId, setMutatingId] = useState<string | null>(null);
  const [toast, setToast] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const showToast = useCallback(
    (type: "success" | "error", message: string) => {
      setToast({ type, message });
    },
    []
  );

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Debounce search query
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchInput.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  // Check authentication and admin role
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await authApi.getMe();
        if (!active) return;
        if (!res.authenticated || !res.user) {
          setAuthState("unauthenticated");
          return;
        }
        setMe(res.user);
        if (res.user.role !== "admin") {
          setAuthState("forbidden");
          return;
        }
        setAuthState("authorized");
      } catch {
        if (!active) return;
        setAuthState("unauthenticated");
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const fetchUsers = useCallback(
    async (statusFilter: FilterStatus, q: string) => {
      setListLoading(true);
      setListError(null);
      try {
        const res = await adminApi.listUsers({
          status: statusFilter,
          q: q || undefined,
        });
        setUsers(res.users);
        setCounts(res.counts);
      } catch (err) {
        const msg =
          err instanceof ApiError
            ? err.message
            : "Could not load user list. Please try again.";
        setListError(msg);
      } finally {
        setListLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (authState !== "authorized") return;
    let active = true;
    (async () => {
      if (!active) return;
      await fetchUsers(filter, debouncedQuery);
    })();
    return () => {
      active = false;
    };
  }, [authState, filter, debouncedQuery, fetchUsers]);

  const fetchPosts = useCallback(
    async (statusFilter: PostModerationStatus | "all") => {
      setPostsLoading(true);
      try {
        const res = await adminApi.listPosts(statusFilter);
        setPosts(res.posts);
        setPostCounts(res.counts);
      } catch (err) {
        showToast(
          "error",
          err instanceof ApiError
            ? err.message
            : "Could not load submitted posts."
        );
      } finally {
        setPostsLoading(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    if (authState !== "authorized") return;
    let active = true;
    (async () => {
      if (!active) return;
      await fetchPosts(postFilter);
    })();
    return () => {
      active = false;
    };
  }, [authState, postFilter, fetchPosts]);

  async function handlePostStatusChange(
    post: NewsPostDetail,
    nextStatus: PostModerationStatus
  ) {
    if (mutatingPostId) return;
    setMutatingPostId(post.id);
    try {
      const res = await adminApi.updatePostStatus(post.id, nextStatus);
      showToast("success", res.message);
      await fetchPosts(postFilter);
    } catch (err) {
      showToast(
        "error",
        err instanceof ApiError ? err.message : "Failed to update post status."
      );
    } finally {
      setMutatingPostId(null);
    }
  }

  async function handlePhaseSwitch(targetPhase: number) {
    if (switchingPhase !== null || targetPhase === activePhase) return;
    setSwitchingPhase(targetPhase);
    try {
      const res = await adminApi.setActivePhase(targetPhase);
      setLocalPhaseState({
        activePhase: res.activePhase,
        maxImplementedPhase: res.maxImplementedPhase,
        envLocked: res.envLocked,
        phases: res.phases,
      });
      showToast(
        "success",
        `Live rollout switched to Phase ${res.activePhase} (${
          targetPhase < activePhase ? "rolled back" : "rolled forward"
        }).`
      );
    } catch (err) {
      showToast(
        "error",
        err instanceof ApiError
          ? err.message
          : "Could not switch active phase."
      );
      await refreshPhase();
    } finally {
      setSwitchingPhase(null);
    }
  }

  async function handleStatusChange(
    targetUser: AuthUser,
    nextStatus: ApprovalStatus
  ) {
    if (mutatingId) return;
    setMutatingId(targetUser.id);
    try {
      const res = await adminApi.updateUserStatus(targetUser.id, nextStatus);
      showToast(
        "success",
        nextStatus === "approved"
          ? `${res.user.fullName} approved — confirmation notification & email sent.`
          : nextStatus === "rejected"
            ? `${res.user.fullName} marked as rejected.`
            : `${res.user.fullName} moved back to pending.`
      );
      await fetchUsers(filter, debouncedQuery);
    } catch (err) {
      showToast(
        "error",
        err instanceof ApiError ? err.message : "Failed to update user status."
      );
    } finally {
      setMutatingId(null);
    }
  }

  // Loading state
  if (authState === "loading") {
    return (
      <div className="min-h-dvh bg-[#f5f7fb] flex items-center justify-center px-6 pwa-safe-y">
        <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-sm border border-[#e6ecf5] text-center">
          <div className="mx-auto h-10 w-10 rounded-full border-3 border-[#0a47c2]/20 border-t-[#0a47c2] animate-spin" />
          <p className="mt-4 text-sm font-medium text-[#1b2b4b]">
            Checking admin session…
          </p>
        </div>
      </div>
    );
  }

  // Unauthenticated state
  if (authState === "unauthenticated") {
    return (
      <div className="min-h-dvh bg-[#f5f7fb] flex items-center justify-center px-6 pwa-safe-y">
        <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-sm border border-[#e6ecf5] text-center">
          <span className="inline-flex items-center rounded-full bg-[#fff4e6] px-3 py-1 text-[11px] font-semibold tracking-wide text-[#b85a00]">
            TEMPORARY ADMIN CONSOLE
          </span>
          <h1 className="mt-3 text-xl font-bold text-[#071a52]">
            Sign in as Admin
          </h1>
          <p className="mt-2 text-sm text-[#5b6472]">
            Log in with an administrator account to review and approve member
            registrations.
          </p>
          <div className="mt-5 flex flex-col gap-2.5">
            <Link
              href="/login"
              className="w-full rounded-xl bg-[#0a47c2] py-3 text-sm font-semibold text-white hover:bg-[#083ba3] transition-colors"
            >
              Go to Login
            </Link>
            <Link
              href="/home"
              className="w-full rounded-xl border border-[#dbe3ef] bg-white py-3 text-sm font-medium text-[#3b475c] hover:bg-[#f5f7fb] transition-colors"
            >
              Back to Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Forbidden (logged in, not admin)
  if (authState === "forbidden") {
    return (
      <div className="min-h-dvh bg-[#f5f7fb] flex items-center justify-center px-6 pwa-safe-y">
        <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-sm border border-[#e6ecf5] text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#fdecec] text-[#d92d20]">
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
          </div>
          <h1 className="mt-4 text-xl font-bold text-[#071a52]">
            Admin access required
          </h1>
          <p className="mt-2 text-sm text-[#5b6472]">
            Signed in as{" "}
            <span className="font-medium text-[#071a52]">{me?.email}</span>,
            which does not have administrator permissions.
          </p>
          <Link
            href="/home"
            className="mt-5 inline-flex w-full items-center justify-center rounded-xl bg-[#071a52] py-3 text-sm font-semibold text-white hover:bg-[#0b2670] transition-colors"
          >
            Back to Home
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-[#f5f7fb] text-[#0b1b3a] pwa-safe-bottom">
      {/* Top Navy Header */}
      <header className="bg-[#071a52] text-white pwa-safe-top">
        <div className="mx-auto max-w-4xl px-4 pb-5 pt-4 sm:px-6">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <Link
                href="/home"
                aria-label="Back to Home"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors"
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M15 18l-6-6 6-6" />
                </svg>
              </Link>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-lg font-bold tracking-tight text-white">
                    Admin Approvals
                  </h1>
                  <span className="rounded-full bg-[#ff7a00]/20 border border-[#ff7a00]/50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#ffb166]">
                    Temporary
                  </span>
                </div>
                <p className="truncate text-xs text-white/70">
                  Signed in as {me?.fullName} ({me?.email})
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void fetchUsers(filter, debouncedQuery)}
              disabled={listLoading}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-white/10 px-3 py-2 text-xs font-semibold text-white hover:bg-white/20 disabled:opacity-60 transition-colors cursor-pointer"
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className={listLoading ? "animate-spin" : ""}
              >
                <path d="M21 12a9 9 0 1 1-2.64-6.36" />
                <polyline points="21 3 21 9 15 9" />
              </svg>
              Refresh
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-5 sm:px-6 space-y-5">
        {/* Temporary Notice Banner */}
        <div className="rounded-2xl border border-[#ffd8b0] bg-[#fff8f0] px-4 py-3 flex items-start gap-3">
          <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#ff7a00]/15 text-[#c25b00]">
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
          </div>
          <div className="text-xs leading-relaxed text-[#7c3d00]">
            <span className="font-semibold">Temporary Admin Console:</span>{" "}
            Built so you can approve or reject incoming member signups and
            switch live rollout phases right away. This UI will be replaced once
            the designer ships the standard Admin Dashboard screens.
          </div>
        </div>

        {/* Live Phase Rollout (Rollback / Roll-Forward) */}
        <section
          aria-label="Live phase rollout control"
          className="rounded-2xl border border-[#dce4f0] bg-white p-4 sm:p-5 shadow-[0_1px_2px_rgba(7,26,82,0.04)]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-[#071a52]">
                  Live Phase Rollout
                </h2>
                <span className="rounded-full bg-[#e8f0ff] px-2.5 py-0.5 text-[11px] font-bold text-[#0a47c2]">
                  Active: Phase {activePhase}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-[#5b6472]">
                Instantly roll back or roll forward which phases are live in
                production without redeploying or losing data.
              </p>
            </div>
            {envLocked && (
              <span className="rounded-full bg-[#fff4e6] px-2.5 py-1 text-[11px] font-semibold text-[#b85a00]">
                Locked by FORCE_ACTIVE_PHASE env
              </span>
            )}
          </div>

          <div className="mt-3.5 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {phases.map((item) => {
              const isCurrent = item.phase === activePhase;
              const isEnabled = item.phase <= activePhase;
              const isBusy = switchingPhase === item.phase;

              return (
                <div
                  key={item.phase}
                  className={`flex flex-col justify-between rounded-xl border p-3.5 transition-all ${
                    isCurrent
                      ? "border-[#0a47c2] bg-[#f4f8ff] ring-1 ring-[#0a47c2]/25"
                      : isEnabled
                        ? "border-[#e6ecf5] bg-white"
                        : "border-[#eceff5] bg-[#fafbfe] opacity-80"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-[#071a52]">
                        Phase {item.phase} · {item.title}
                      </span>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          isEnabled
                            ? "bg-[#e7f7ec] text-[#176e36]"
                            : "bg-[#f1f3f7] text-[#6b7485]"
                        }`}
                      >
                        {isEnabled ? "LIVE" : "OFFLINE"}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-[#5b6472]">
                      {item.summary}
                    </p>
                    <p className="mt-2 font-mono text-[10px] text-[#7c879b]">
                      Git tag: {item.gitTag}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={isCurrent || envLocked || switchingPhase !== null}
                    onClick={() => void handlePhaseSwitch(item.phase)}
                    className={`mt-3 w-full rounded-lg py-2 text-xs font-semibold transition-colors cursor-pointer ${
                      isCurrent
                        ? "bg-[#071a52] text-white cursor-default"
                        : "border border-[#cfd9eb] bg-white text-[#0a47c2] hover:bg-[#eaf0fd] disabled:opacity-50"
                    }`}
                  >
                    {isBusy
                      ? "Switching…"
                      : isCurrent
                        ? "Current Live Phase"
                        : item.phase < activePhase
                          ? `Roll back to Phase ${item.phase}`
                          : `Roll forward to Phase ${item.phase}`}
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* Section Switcher: Member Approvals vs Post Moderation */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAdminSection("members")}
            className={`inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-colors ${
              adminSection === "members"
                ? "bg-[#071a52] text-white"
                : "border border-[#dce4f0] bg-white text-[#4b566b] hover:bg-[#eef2f9]"
            }`}
          >
            <span>Member Approvals</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                adminSection === "members"
                  ? "bg-white/20 text-white"
                  : "bg-[#fff4e6] text-[#b85a00]"
              }`}
            >
              {counts.pending}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setAdminSection("posts")}
            className={`inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-colors ${
              adminSection === "posts"
                ? "bg-[#071a52] text-white"
                : "border border-[#dce4f0] bg-white text-[#4b566b] hover:bg-[#eef2f9]"
            }`}
          >
            <span>News Post Moderation</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                adminSection === "posts"
                  ? "bg-white/20 text-white"
                  : "bg-[#fff4e6] text-[#b85a00]"
              }`}
            >
              {postCounts.pending}
            </span>
          </button>
        </div>

        {adminSection === "posts" ? (
          <section aria-label="News post moderation" className="space-y-4 pb-8">
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {FILTER_TABS.map((tab) => {
                const active = postFilter === tab.key;
                const tabCount =
                  tab.key === "all" ? postCounts.total : postCounts[tab.key];
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setPostFilter(tab.key)}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? "bg-[#071a52] text-white"
                        : "bg-white text-[#4b566b] border border-[#dce4f0] hover:bg-[#eef2f9]"
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                        active
                          ? "bg-white/20 text-white"
                          : "bg-[#eef2f8] text-[#5b6472]"
                      }`}
                    >
                      {tabCount}
                    </span>
                  </button>
                );
              })}
            </div>

            {postsLoading && posts.length === 0 ? (
              <div className="space-y-3">
                {[0, 1].map((i) => (
                  <div
                    key={i}
                    className="h-28 animate-pulse rounded-2xl border border-[#e6ecf5] bg-white"
                  />
                ))}
              </div>
            ) : posts.length === 0 ? (
              <div className="rounded-2xl border border-[#e6ecf5] bg-white px-6 py-10 text-center">
                <h2 className="text-base font-bold text-[#071a52]">
                  {postFilter === "pending"
                    ? "No posts awaiting review"
                    : `No ${postFilter} posts`}
                </h2>
                <p className="mt-1 text-sm text-[#5b6472]">
                  Member-submitted News posts appear here before going live.
                </p>
              </div>
            ) : (
              posts.map((post) => {
                const statusMeta = STATUS_BADGE[post.status];
                const isBusy = mutatingPostId === post.id;
                return (
                  <article
                    key={post.id}
                    className="rounded-2xl border border-[#e6ecf5] bg-white p-4 sm:p-5 shadow-[0_1px_2px_rgba(7,26,82,0.04)]"
                  >
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-[#e8f0ff] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#0a47c2]">
                            {post.category}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${statusMeta.bg} ${statusMeta.text}`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${statusMeta.dot}`}
                            />
                            {statusMeta.label}
                          </span>
                        </div>
                        <h3 className="mt-2 text-[15px] font-bold text-[#071a52]">
                          {post.title}
                        </h3>
                        <p className="mt-1 text-xs leading-relaxed text-[#4b566b] line-clamp-3">
                          {post.body}
                        </p>
                        <p className="mt-2 text-[11px] text-[#7c879b]">
                          By {post.authorLabel} ·{" "}
                          {formatRelativeTime(post.createdAt)}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                        {post.status !== "approved" && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void handlePostStatusChange(post, "approved")
                            }
                            className="inline-flex cursor-pointer items-center justify-center rounded-xl bg-[#0a47c2] px-4 py-2 text-xs font-semibold text-white hover:bg-[#083ba3] disabled:opacity-50"
                          >
                            {isBusy ? "Updating…" : "Approve & Publish"}
                          </button>
                        )}
                        {post.status !== "rejected" && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void handlePostStatusChange(post, "rejected")
                            }
                            className="inline-flex cursor-pointer items-center justify-center rounded-xl border border-[#f5c2c0] bg-[#fff5f5] px-3.5 py-2 text-xs font-semibold text-[#b42318] hover:bg-[#fdecec] disabled:opacity-50"
                          >
                            Reject
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })
            )}
          </section>
        ) : (
        <>
        {/* Summary KPI Cards */}
        <section
          aria-label="Member approval counts"
          className="grid grid-cols-2 gap-3 sm:grid-cols-4"
        >
          {(
            [
              {
                key: "pending",
                label: "Pending",
                value: counts.pending,
                accent: "text-[#c25b00]",
                ring: "ring-[#ff7a00]",
              },
              {
                key: "approved",
                label: "Approved",
                value: counts.approved,
                accent: "text-[#176e36]",
                ring: "ring-[#22a052]",
              },
              {
                key: "rejected",
                label: "Rejected",
                value: counts.rejected,
                accent: "text-[#b42318]",
                ring: "ring-[#d92d20]",
              },
              {
                key: "all",
                label: "Total Members",
                value: counts.total,
                accent: "text-[#071a52]",
                ring: "ring-[#0a47c2]",
              },
            ] as const
          ).map((card) => {
            const active = filter === card.key;
            return (
              <button
                key={card.key}
                type="button"
                onClick={() => setFilter(card.key)}
                className={`rounded-2xl bg-white p-4 text-left border transition-all cursor-pointer ${
                  active
                    ? `border-transparent ring-2 ${card.ring} shadow-sm`
                    : "border-[#e6ecf5] hover:border-[#cdd8ea]"
                }`}
              >
                <p className="text-xs font-medium text-[#5b6472]">
                  {card.label}
                </p>
                <p className={`mt-1 text-2xl font-bold ${card.accent}`}>
                  {card.value}
                </p>
              </button>
            );
          })}
        </section>

        {/* Search + Filter Controls */}
        <section className="space-y-3">
          <div className="relative">
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#7c879b]">
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
            </span>
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by name, email, department, or reg number…"
              className="w-full rounded-xl border border-[#dce4f0] bg-white py-2.5 pl-10 pr-10 text-sm text-[#0b1b3a] placeholder:text-[#8b95a7] focus:border-[#0a47c2] focus:outline-none focus:ring-2 focus:ring-[#0a47c2]/15"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => setSearchInput("")}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-[#7c879b] hover:bg-[#eef2f8] hover:text-[#0b1b3a] cursor-pointer"
              >
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {FILTER_TABS.map((tab) => {
              const active = filter === tab.key;
              const tabCount =
                tab.key === "all" ? counts.total : counts[tab.key];
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setFilter(tab.key)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? "bg-[#071a52] text-white"
                      : "bg-white text-[#4b566b] border border-[#dce4f0] hover:bg-[#eef2f9]"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                      active
                        ? "bg-white/20 text-white"
                        : "bg-[#eef2f8] text-[#5b6472]"
                    }`}
                  >
                    {tabCount}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Error banner */}
        {listError && (
          <div className="rounded-xl border border-[#f5c2c0] bg-[#fdecec] px-4 py-3 text-sm text-[#b42318]">
            {listError}
          </div>
        )}

        {/* User List */}
        <section aria-label="Registered users" className="space-y-3 pb-8">
          {listLoading && users.length === 0 ? (
            <div className="space-y-3">
              {[0, 1, 2].map((idx) => (
                <div
                  key={idx}
                  className="h-32 rounded-2xl bg-white border border-[#e6ecf5] p-4 animate-pulse"
                >
                  <div className="flex items-center gap-3">
                    <div className="h-11 w-11 rounded-full bg-[#e8eef7]" />
                    <div className="space-y-2 flex-1">
                      <div className="h-4 w-40 rounded bg-[#e8eef7]" />
                      <div className="h-3 w-56 rounded bg-[#eff3fa]" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : users.length === 0 ? (
            <div className="rounded-2xl border border-[#e6ecf5] bg-white px-6 py-12 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#eff4ff] text-[#0a47c2]">
                <svg
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                  <polyline points="22 4 12 14.01 9 11.01" />
                </svg>
              </div>
              <h2 className="mt-3 text-base font-bold text-[#071a52]">
                {debouncedQuery
                  ? "No matching users"
                  : filter === "pending"
                    ? "All caught up!"
                    : `No ${filter} accounts yet`}
              </h2>
              <p className="mt-1 text-sm text-[#5b6472]">
                {debouncedQuery
                  ? `No accounts matched "${debouncedQuery}".`
                  : filter === "pending"
                    ? "There are no pending member registrations waiting for approval."
                    : "Switch tabs above to inspect other accounts."}
              </p>
            </div>
          ) : (
            users.map((user) => {
              const statusMeta = STATUS_BADGE[user.approvalStatus];
              const memberMeta = MEMBER_TYPE_META[user.memberType];
              const isSelf = me?.id === user.id;
              const isBusy = mutatingId === user.id;

              return (
                <article
                  key={user.id}
                  className="rounded-2xl border border-[#e6ecf5] bg-white p-4 sm:p-5 shadow-[0_1px_2px_rgba(7,26,82,0.04)]"
                >
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    {/* User Identity & Metadata */}
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#071a52] text-sm font-bold text-white">
                        {getInitials(user.fullName)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-[15px] font-bold text-[#071a52] truncate">
                            {user.fullName}
                          </h3>
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${statusMeta.bg} ${statusMeta.text}`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${statusMeta.dot}`}
                            />
                            {statusMeta.label}
                          </span>
                          {user.role === "admin" && (
                            <span className="rounded-full bg-[#e8f0ff] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#0a47c2]">
                              Admin
                            </span>
                          )}
                          {isSelf && (
                            <span className="rounded-full bg-[#eef2f8] px-2 py-0.5 text-[10px] font-semibold text-[#5b6472]">
                              You
                            </span>
                          )}
                        </div>

                        <p className="mt-0.5 text-xs text-[#4b566b] break-all">
                          {user.email}
                        </p>

                        {/* Meta pills */}
                        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${memberMeta.pillBg} ${memberMeta.pillText}`}
                          >
                            {memberMeta.label}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              user.emailVerified
                                ? "bg-[#e7f7ec] text-[#176e36]"
                                : "bg-[#fff4e6] text-[#b85a00]"
                            }`}
                          >
                            {user.emailVerified
                              ? "Email verified"
                              : "Email unverified"}
                          </span>
                          {user.department && (
                            <span className="rounded-full bg-[#f1f5fb] px-2.5 py-0.5 text-[11px] font-medium text-[#3b475c]">
                              {user.department}
                            </span>
                          )}
                          {user.registrationNumber && (
                            <span className="rounded-full bg-[#f1f5fb] px-2.5 py-0.5 text-[11px] font-mono text-[#3b475c]">
                              {user.registrationNumber}
                            </span>
                          )}
                        </div>

                        <p className="mt-2 text-[11px] text-[#7c879b]">
                          Signed up {formatDate(user.createdAt)} (
                          {formatRelativeTime(user.createdAt)})
                          {user.approvedAt
                            ? ` · Approved ${formatDate(user.approvedAt)}`
                            : ""}
                        </p>
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex flex-wrap items-center gap-2 sm:shrink-0 sm:justify-end">
                      {user.approvalStatus !== "approved" && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            void handleStatusChange(user, "approved")
                          }
                          className="inline-flex items-center justify-center rounded-xl bg-[#0a47c2] px-4 py-2 text-xs font-semibold text-white hover:bg-[#083ba3] disabled:opacity-50 transition-colors cursor-pointer"
                        >
                          {isBusy ? "Updating…" : "Approve"}
                        </button>
                      )}

                      {user.approvalStatus !== "pending" && !isSelf && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            void handleStatusChange(user, "pending")
                          }
                          className="inline-flex items-center justify-center rounded-xl border border-[#dce4f0] bg-white px-3.5 py-2 text-xs font-semibold text-[#3b475c] hover:bg-[#f5f7fb] disabled:opacity-50 transition-colors cursor-pointer"
                        >
                          Set Pending
                        </button>
                      )}

                      {user.approvalStatus !== "rejected" && !isSelf && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            void handleStatusChange(user, "rejected")
                          }
                          className="inline-flex items-center justify-center rounded-xl border border-[#f5c2c0] bg-[#fff5f5] px-3.5 py-2 text-xs font-semibold text-[#b42318] hover:bg-[#fdecec] disabled:opacity-50 transition-colors cursor-pointer"
                        >
                          Reject
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </section>
        </>
        )}
      </main>

      {/* Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            className="fixed bottom-6 left-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2"
          >
            <div
              className={`rounded-2xl px-4 py-3 text-sm font-medium text-white shadow-lg flex items-center justify-between gap-3 ${
                toast.type === "success" ? "bg-[#071a52]" : "bg-[#b42318]"
              }`}
            >
              <span>{toast.message}</span>
              <button
                type="button"
                onClick={() => setToast(null)}
                className="shrink-0 text-white/75 hover:text-white text-xs font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

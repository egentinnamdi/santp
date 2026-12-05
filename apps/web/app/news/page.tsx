"use client";

import { LogOut, ShieldCheck, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import {
  FadeUp,
  SPRING_SNAPPY,
  STANDARD_EASE,
} from "@/components/motion/primitives";
import { PullToRefresh } from "@/components/native/pull-to-refresh";
import { BottomTabBar } from "@/components/navigation/bottom-tab-bar";
import { triggerHaptic } from "@/components/navigation/page-top-bar";
import { PhaseGate, usePhase } from "@/components/providers/phase-provider";
import {
  authApi,
  type AuthUser,
  formatRelativeTime,
  newsApi,
  type NewsCategory,
  type NewsPostDetail,
  setGuestMode,
} from "@/lib/api";
import { getCached, setCached } from "@/lib/client-cache";
import { cn } from "@/lib/utils";

type CategoryFilter = NewsCategory | "all";

const FILTERS: Array<{ key: CategoryFilter; label: string }> = [
  { key: "all", label: "All" },
  { key: "academy", label: "Academy" },
  { key: "events", label: "Events" },
  { key: "christian", label: "Christian messages" },
];

const CATEGORY_META: Record<
  NewsCategory,
  { label: string; colorClass: string }
> = {
  academy: { label: "ACADEMY", colorClass: "text-[#0a47c2]" },
  events: { label: "EVENTS", colorClass: "text-[#0a47c2]" },
  christian: { label: "CHRISTIAN MESSAGES", colorClass: "text-[#ff7a00]" },
};

export default function NewsFeedPage() {
  const router = useRouter();
  const { isPhaseEnabled } = usePhase();
  const phase5Live = isPhaseEnabled(5);
  const [category, setCategory] = useState<CategoryFilter>("all");
  const [posts, setPosts] = useState<NewsPostDetail[]>([]);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [accountSheetOpen, setAccountSheetOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((current) => (current === message ? null : current));
    }, 2800);
  }, []);

  const loadFeed = useCallback(
    async (cat: CategoryFilter, isPull = false) => {
      try {
        const [feedRes, meRes] = await Promise.all([
          newsApi.listFeed(cat),
          authApi.getMe(),
        ]);
        setPosts(feedRes.posts);
        setCached(`news:feed:${cat}`, feedRes.posts);
        for (const p of feedRes.posts) {
          setCached(`news:detail:${p.slug}`, p);
        }
        if (meRes.authenticated && meRes.user) {
          setUser(meRes.user);
          setCached("auth:me", meRes.user);
        }
        if (isPull) triggerHaptic(6);
      } catch {
        if (isPull) showToast("Could not refresh news right now.");
      } finally {
        setLoading(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    let active = true;
    (async () => {
      const cachedPosts = getCached<NewsPostDetail[]>(`news:feed:${category}`);
      const cachedUser = getCached<AuthUser>("auth:me");
      if (active && cachedUser) setUser(cachedUser);
      if (active && cachedPosts) {
        setPosts(cachedPosts);
        setLoading(false);
      }
      if (active) await loadFeed(category, false);
    })();
    return () => {
      active = false;
    };
  }, [category, loadFeed]);

  const handleLogout = async () => {
    setSigningOut(true);
    try {
      await authApi.logout();
    } finally {
      setGuestMode(false);
      setAccountSheetOpen(false);
      router.replace("/login");
    }
  };

  const leadPost =
    posts.find((p) => p.isFeatured || p.heroVariant === "expo") ??
    (category === "all" ? posts[0] : null);
  const remainingPosts = leadPost
    ? posts.filter((p) => p.id !== leadPost.id)
    : posts;

  return (
    <PhaseGate minPhase={4} title="News & Posts Paused">
      <MobileShell
        surface="white"
        fixedLayout
        bleedTop
        bleedBottom
        className="relative"
      >
        {/* Fixed Top Header + Category Filter Strip */}
        <header className="native-chrome pwa-safe-top z-30 shrink-0 border-b border-[#f0f2f7] bg-white/95 pb-3.5 backdrop-blur-md">
          <div className="flex items-center justify-between px-6">
            <h1 className="text-[30px] font-extrabold leading-[1.2] tracking-[-0.6px] text-[#071a52]">
              News
            </h1>

            <div className="flex items-center gap-3">
              {phase5Live ? (
                <Link
                  href="/chats"
                  prefetch
                  onPointerDown={() => router.prefetch("/chats")}
                  onClick={() => triggerHaptic(6)}
                  aria-label="Chats"
                  className="native-press flex size-[44px] items-center justify-center rounded-[22px] border border-[#e6e9f0] bg-white"
                >
                  <Image
                    src="/assets/news/icon-chat.svg"
                    alt=""
                    width={22}
                    height={22}
                    unoptimized
                    className="size-[22px]"
                  />
                </Link>
              ) : (
                <button
                  type="button"
                  aria-label="Chats"
                  onClick={() => {
                    triggerHaptic(6);
                    showToast("Chats open in Phase 5.");
                  }}
                  className="native-press flex size-[44px] cursor-pointer items-center justify-center rounded-[22px] border border-[#e6e9f0] bg-white"
                >
                  <Image
                    src="/assets/news/icon-chat.svg"
                    alt=""
                    width={22}
                    height={22}
                    unoptimized
                    className="size-[22px]"
                  />
                </button>
              )}

              <Link
                href="/notifications"
                prefetch
                onPointerDown={() => router.prefetch("/notifications")}
                onClick={() => triggerHaptic(6)}
                aria-label="Notifications"
                className="native-press flex size-[44px] items-center justify-center rounded-[22px] border border-[#e6e9f0] bg-white"
              >
                <Image
                  src="/assets/news/icon-bell-dark.svg"
                  alt=""
                  width={22}
                  height={22}
                  unoptimized
                  className="size-[22px]"
                />
              </Link>
            </div>
          </div>

          {/* Horizontal Category Filter Pills */}
          <div className="mt-4 flex items-center gap-2 overflow-x-auto px-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {FILTERS.map((f) => {
              const active = category === f.key;
              return (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => {
                    triggerHaptic(6);
                    setCategory(f.key);
                  }}
                  className={cn(
                    "native-press h-[36px] shrink-0 cursor-pointer rounded-[18px] px-4 text-[12px] font-bold transition-colors",
                    active
                      ? "bg-[#071a52] text-white"
                      : "bg-[#f4f6fb] text-[#5b6472]"
                  )}
                >
                  {f.label}
                </button>
              );
            })}
          </div>
        </header>

        {/* Smooth Pull-to-Refresh Feed */}
        <PullToRefresh
          onRefresh={() => loadFeed(category, true)}
          scrollKey={`news-${category}`}
          className="px-6 pb-24 pt-5"
        >
          {loading ? (
            <div className="space-y-4">
              <div className="h-[292px] animate-pulse rounded-[28px] bg-[#071a52]/10" />
              <div className="h-[96px] animate-pulse rounded-[18px] bg-[#f4f6fb]" />
              <div className="h-[96px] animate-pulse rounded-[18px] bg-[#f4f6fb]" />
            </div>
          ) : posts.length === 0 ? (
            <div className="mt-6 rounded-[24px] bg-[#f4f6fb] px-6 py-12 text-center">
              <p className="text-[16px] font-extrabold text-[#071a52]">
                No stories in this category yet
              </p>
              <p className="mt-1.5 text-[13px] text-[#5b6472]">
                Tap the orange + button to submit a story for admin approval.
              </p>
            </div>
          ) : (
            <div>
              {/* Lead Featured Story Card */}
              {leadPost && (
                <FadeUp>
                  <Link
                    href={`/news/${leadPost.slug}`}
                    prefetch
                    onPointerDown={() => {
                      router.prefetch(`/news/${leadPost.slug}`);
                      setCached(`news:detail:${leadPost.slug}`, leadPost);
                    }}
                    onClick={() => triggerHaptic(6)}
                    className="native-press relative block h-[292px] overflow-hidden rounded-[28px] bg-[#071a52] p-[22px] text-white"
                  >
                    {leadPost.heroVariant === "expo" ? (
                      <>
                        {/* Concentric Graphic Circles (exact Figma 12 News feed) */}
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute -right-[58px] -top-[70px] size-[260px] rounded-full bg-[#0a47c2]"
                        />
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute -right-[18px] -top-[30px] size-[180px] rounded-full bg-[#ff7a00]"
                        />
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute right-[27px] top-[15px] size-[90px] rounded-full bg-[#f5b400]"
                        />
                      </>
                    ) : leadPost.thumbnailUrl ? (
                      <>
                        <Image
                          src={leadPost.thumbnailUrl}
                          alt={leadPost.title}
                          fill
                          unoptimized
                          className="object-cover opacity-55"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#071a52] via-[#071a52]/65 to-transparent" />
                      </>
                    ) : null}

                    <div className="relative z-10 flex h-full flex-col justify-between">
                      {leadPost.heroKicker ? (
                        <div className="whitespace-pre-line text-[44px] font-extrabold leading-[1.08] tracking-[-0.88px] text-white">
                          {leadPost.heroKicker}
                        </div>
                      ) : (
                        <div />
                      )}

                      <div>
                        <span className="inline-flex h-[26px] items-center rounded-[13px] bg-white px-3 text-[11px] font-extrabold uppercase text-[#071a52]">
                          {CATEGORY_META[leadPost.category].label}
                        </span>
                        <h2 className="mt-2.5 line-clamp-2 text-[21px] font-extrabold leading-[1.2] tracking-[-0.42px] text-white">
                          {leadPost.title}
                        </h2>
                        <p className="mt-2 text-[12px] font-medium text-[#b9c6ea]">
                          {leadPost.authorLabel} ·{" "}
                          {formatRelativeTime(leadPost.publishedAt)}
                        </p>
                      </div>
                    </div>
                  </Link>
                </FadeUp>
              )}

              {/* Story Rows */}
              <div className={cn(leadPost && "mt-3", "divide-y divide-[#e6e9f0]")}>
                {remainingPosts.map((post, idx) => {
                  const meta = CATEGORY_META[post.category];
                  return (
                    <FadeUp key={post.id} delay={idx * 0.04}>
                      <Link
                        href={`/news/${post.slug}`}
                        prefetch
                        onPointerDown={() => {
                          router.prefetch(`/news/${post.slug}`);
                          setCached(`news:detail:${post.slug}`, post);
                        }}
                        onClick={() => triggerHaptic(6)}
                        className="native-press flex min-h-[104px] items-center justify-between gap-4 py-4"
                      >
                        <div className="min-w-0 flex-1">
                          <p
                            className={cn(
                              "text-[11px] font-extrabold uppercase tracking-[0.02em]",
                              meta.colorClass
                            )}
                          >
                            {meta.label}
                          </p>
                          <h3 className="mt-1 line-clamp-2 text-[15px] font-bold leading-[1.4] text-[#111111]">
                            {post.title}
                          </h3>
                          <p className="mt-2 text-[11px] font-normal text-[#5b6472]">
                            {post.authorLabel} ·{" "}
                            {formatRelativeTime(post.publishedAt)}
                          </p>
                        </div>

                        {post.thumbnailUrl && (
                          <div className="relative h-[76px] w-[86px] shrink-0 overflow-hidden rounded-[18px] bg-[#f4f6fb]">
                            <Image
                              src={post.thumbnailUrl}
                              alt={post.title}
                              fill
                              unoptimized
                              className="object-cover"
                            />
                          </div>
                        )}
                      </Link>
                    </FadeUp>
                  );
                })}
              </div>
            </div>
          )}
        </PullToRefresh>

        {/* Floating Orange Write Post FAB */}
        <Link
          href="/news/new"
          prefetch
          onPointerDown={() => router.prefetch("/news/new")}
          onClick={() => triggerHaptic(8)}
          aria-label="Write a post"
          className="native-press absolute right-6 z-30 flex size-[56px] items-center justify-center rounded-[28px] bg-[#ff7a00] shadow-[0_10px_24px_rgba(255,122,0,0.36)]"
          style={{
            bottom: "calc(env(safe-area-inset-bottom, 0px) + 84px)",
          }}
        >
          <Image
            src="/assets/news/icon-plus-dark.svg"
            alt=""
            width={26}
            height={26}
            unoptimized
            className="size-[26px]"
          />
        </Link>

        {/* Toast */}
        <AnimatePresence>
          {toast && (
            <motion.div
              key="news-toast"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              transition={{ duration: 0.22, ease: STANDARD_EASE }}
              className="pointer-events-none fixed bottom-24 left-1/2 z-40 w-[calc(100%-3rem)] max-w-[360px] -translate-x-1/2 rounded-[14px] bg-[#071a52] px-4 py-3 text-center text-[13px] font-semibold text-white shadow-lg"
            >
              {toast}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Quick Account Drawer */}
        <AnimatePresence>
          {accountSheetOpen && (
            <motion.div
              key="news-account-sheet"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setAccountSheetOpen(false)}
              className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4"
            >
              <motion.div
                initial={{ y: 40, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: 40, opacity: 0 }}
                transition={SPRING_SNAPPY}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-[398px] rounded-[24px] bg-white p-5 shadow-2xl"
                style={{
                  marginBottom: "calc(env(safe-area-inset-bottom, 0px) + 8px)",
                }}
              >
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-[16px] font-extrabold text-[#071a52]">
                      {user ? user.fullName : "Guest Explorer"}
                    </p>
                    <p className="text-[12px] text-[#5b6472]">
                      {user ? user.email : "Sign in to post and comment"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAccountSheetOpen(false)}
                    aria-label="Close"
                    className="flex size-8 cursor-pointer items-center justify-center rounded-full bg-[#f4f6fb] text-[#5b6472]"
                  >
                    <X className="size-4" />
                  </button>
                </div>

                <div className="mt-5 space-y-2.5">
                  {user?.role === "admin" && (
                    <Link
                      href="/admin"
                      onClick={() => setAccountSheetOpen(false)}
                      className="flex h-[48px] w-full items-center justify-center gap-2 rounded-[14px] bg-[#071a52] text-[14px] font-bold text-white"
                    >
                      <ShieldCheck className="size-4 text-[#ff7a00]" />
                      Open Temporary Admin Console
                    </Link>
                  )}

                  {user ? (
                    <button
                      type="button"
                      disabled={signingOut}
                      onClick={() => void handleLogout()}
                      className="flex h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-[14px] bg-[#eaf0fd] text-[14px] font-bold text-[#0a47c2]"
                    >
                      <LogOut className="size-4" />
                      {signingOut ? "Signing out..." : "Sign out"}
                    </button>
                  ) : (
                    <Link
                      href="/login"
                      onClick={() => setAccountSheetOpen(false)}
                      className="flex h-[48px] w-full items-center justify-center rounded-[14px] bg-[#0a47c2] text-[14px] font-bold text-white"
                    >
                      Log in or create account
                    </Link>
                  )}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Fixed Bottom Tab Bar */}
        <BottomTabBar
          activeTab="news"
          onUpcomingTab={(label, phase) =>
            showToast(`${label} is coming in ${phase}.`)
          }
          onProfileTap={() => setAccountSheetOpen(true)}
        />
      </MobileShell>
    </PhaseGate>
  );
}

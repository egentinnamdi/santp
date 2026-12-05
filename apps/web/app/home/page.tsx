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
  ApiError,
  authApi,
  type AuthUser,
  formatRelativeTime,
  homeApi,
  type HomeFeedData,
  isGuestMode,
  MEMBER_TYPE_META,
  setGuestMode,
} from "@/lib/api";
import { getCached, setCached } from "@/lib/client-cache";
import { cn } from "@/lib/utils";

const EXPLORE_ITEMS = [
  {
    key: "learn",
    label: "Learn",
    bg: "bg-[#eaf0fd]",
    icon: "/assets/home/explore-learn.svg",
    href: "/learn",
    minPhase: 3,
    phase: "Phase 3",
  },
  {
    key: "market",
    label: "Market",
    bg: "bg-[#fff1e3]",
    icon: "/assets/home/explore-market.svg",
    href: "/marketplace",
    minPhase: 11,
    phase: "Phase 11",
  },
  {
    key: "showcase",
    label: "Showcase",
    bg: "bg-[#eaf0fd]",
    icon: "/assets/home/explore-showcase.svg",
    href: "/showcase",
    minPhase: 9,
    phase: "Phase 9",
  },
  {
    key: "pageant",
    label: "Pageant",
    bg: "bg-[#eaf0fd]",
    icon: "/assets/home/explore-pageant.svg",
    href: "/pageant",
    minPhase: 10,
    phase: "Phase 10",
  },
  {
    key: "careers",
    label: "Careers",
    bg: "bg-[#eaf0fd]",
    icon: "/assets/home/explore-careers.svg",
    href: "/careers",
    minPhase: 12,
    phase: "Phase 12",
  },
  {
    key: "sports",
    label: "Sports",
    bg: "bg-[#eaf0fd]",
    icon: "/assets/home/explore-sports.svg",
    href: "/health-sports",
    minPhase: 13,
    phase: "Phase 13",
  },
  {
    key: "fun",
    label: "Fun",
    bg: "bg-[#fff1e3]",
    icon: "/assets/home/explore-fun.svg",
    href: "/entertainment",
    minPhase: 14,
    phase: "Phase 14",
  },
  {
    key: "gallery",
    label: "Gallery",
    bg: "bg-[#eaf0fd]",
    icon: "/assets/home/explore-gallery.svg",
    href: "/gallery",
    minPhase: 15,
    phase: "Phase 15",
  },
] as const;

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning,";
  if (hour < 17) return "Good afternoon,";
  return "Good evening,";
}

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export default function HomePage() {
  const router = useRouter();
  const { isPhaseEnabled } = usePhase();
  const phase3Live = isPhaseEnabled(3);
  const phase4Live = isPhaseEnabled(4);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [guest, setGuest] = useState(false);
  const [feed, setFeed] = useState<HomeFeedData | null>(null);
  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [accountSheetOpen, setAccountSheetOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((current) => (current === message ? null : current));
    }, 2800);
  }, []);

  const loadHomeData = useCallback(async (isPullRefresh = false) => {
    try {
      const [meRes, feedRes] = await Promise.all([
        authApi.getMe(),
        homeApi.getFeed(),
      ]);

      if (meRes.authenticated && meRes.user) {
        setUser(meRes.user);
        setCached("auth:me", meRes.user);
      } else {
        setUser(null);
        setGuest(isGuestMode());
      }

      setFeed(feedRes.data);
      setCached("home:feed", feedRes.data);
      if (isPullRefresh) {
        triggerHaptic(6);
      }
    } catch {
      setGuest(isGuestMode());
      if (isPullRefresh) {
        showToast("Could not refresh right now.");
      }
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    let active = true;
    (async () => {
      // Instant 0ms render from cache before background revalidation
      const cachedUser = getCached<AuthUser>("auth:me");
      const cachedFeed = getCached<HomeFeedData>("home:feed");
      if (active && cachedUser) setUser(cachedUser);
      if (active && cachedFeed) {
        setFeed(cachedFeed);
        setLoading(false);
      }
      if (active) {
        await loadHomeData(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [loadHomeData]);

  const handleJoinTraining = async () => {
    const training = feed?.featuredTraining;
    if (!training || joining) return;

    if (!user) {
      showToast("Log in to reserve your seat in this training.");
      router.push("/login");
      return;
    }

    if (training.isJoined) {
      showToast("You're already registered for this training.");
      return;
    }

    setJoining(true);
    try {
      const res = await homeApi.joinTraining(training.id);
      setFeed((prev) =>
        prev && prev.featuredTraining
          ? {
              ...prev,
              featuredTraining: { ...prev.featuredTraining, isJoined: true },
              unreadNotifications: prev.unreadNotifications + 1,
            }
          : prev
      );
      showToast(res.message);
    } catch (err) {
      if (err instanceof ApiError) {
        showToast(err.message);
      } else {
        showToast("Could not join training right now.");
      }
    } finally {
      setJoining(false);
    }
  };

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

  const firstName = user
    ? user.fullName.trim().split(/\s+/)[0]
    : guest
      ? "Guest"
      : "Explorer";

  const badge = user
    ? MEMBER_TYPE_META[user.memberType]
    : MEMBER_TYPE_META.guest;

  const announcement =
    user?.approvalStatus === "pending"
      ? {
          label: "IMPORTANT",
          title: "New members: confirm your profile",
          targetHref: "/pending",
        }
      : feed?.announcement ?? {
          label: "IMPORTANT",
          title: "New members: confirm your profile",
          targetHref: "/notifications",
        };

  return (
    <PhaseGate minPhase={2} title="Home Dashboard Paused">
    <MobileShell surface="white" fixedLayout bleedTop bleedBottom className="relative">
      {/* Fixed Top Navigation Bar */}
      <header className="native-chrome pwa-safe-top z-30 shrink-0 bg-[#071a52] px-6 pb-3.5">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              triggerHaptic(6);
              setAccountSheetOpen(true);
            }}
            className="native-press flex cursor-pointer items-center gap-3 text-left"
          >
            <div className="flex size-[44px] shrink-0 items-center justify-center rounded-full border-2 border-white/20 bg-[#19307a] text-[14px] font-extrabold text-white">
              {user ? getInitials(user.fullName) : "SA"}
            </div>
            <div>
              <p className="text-[12px] font-medium leading-tight text-[#b9c6ea]">
                {getGreeting()}
              </p>
              <div className="mt-0.5 flex items-center gap-2">
                <p className="text-[17px] font-bold leading-tight text-white">
                  {loading ? "..." : firstName}
                </p>
                {user?.role === "admin" && (
                  <Link
                    href="/admin"
                    onClick={(e) => {
                      e.stopPropagation();
                      triggerHaptic(6);
                    }}
                    className="inline-flex h-[20px] items-center gap-1 rounded-full bg-[#ff7a00] px-2 text-[10px] font-extrabold text-[#111111]"
                  >
                    <ShieldCheck className="size-3" />
                    Admin
                  </Link>
                )}
              </div>
            </div>
          </button>

          <Link
            href="/notifications"
            aria-label="Notifications"
            onClick={() => triggerHaptic(6)}
            className="native-press relative flex size-[44px] shrink-0 items-center justify-center rounded-full bg-[#19307a]"
          >
            <Image
              src="/assets/home/bell.svg"
              alt=""
              width={20}
              height={20}
              unoptimized
              className="size-[20px]"
            />
            {(feed?.unreadNotifications ?? 0) > 0 && (
              <span className="absolute right-[9px] top-[9px] size-[9px] rounded-full bg-[#ff7a00] ring-2 ring-[#19307a]" />
            )}
          </Link>
        </div>
      </header>

      {/* Smooth Native Pull-to-Refresh Scroll Viewport */}
      <PullToRefresh
        onRefresh={() => loadHomeData(true)}
        scrollKey="home"
        topBgClass="bg-[#071a52]"
        spinnerTone="light"
        className="pb-8"
      >
        {/* Seamless Navy Search Shelf */}
        <div className="rounded-b-[28px] bg-[#071a52] px-6 pb-5 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                triggerHaptic(6);
                setAccountSheetOpen(true);
              }}
              className={cn(
                "native-press inline-flex h-[26px] cursor-pointer items-center rounded-full px-3 text-[12px] font-bold",
                badge.pillBg,
                badge.pillText
              )}
            >
              {badge.label}
            </button>
          </div>

          <Link
            href="/search"
            onClick={() => triggerHaptic(6)}
            className="native-press mt-4 flex h-[50px] w-full items-center gap-3 rounded-[16px] bg-white px-4"
          >
            <Image
              src="/assets/home/search.svg"
              alt=""
              width={20}
              height={20}
              unoptimized
              className="size-[20px] shrink-0"
            />
            <span className="text-[14px] font-normal text-[#5b6472]">
              Search trainings, news, people
            </span>
          </Link>
        </div>

        <div className="space-y-6 px-6 pt-5">
          {/* Important Message Banner */}
          <FadeUp>
            <Link
              href={announcement.targetHref}
              className="relative flex min-h-[72px] w-full items-center justify-between overflow-hidden rounded-[18px] bg-[#fff1e3] py-3.5 pl-[22px] pr-4 transition-transform active:scale-[0.99]"
            >
              <span
                aria-hidden="true"
                className="absolute bottom-0 left-0 top-0 w-[6px] bg-[#ff7a00]"
              />
              <div className="min-w-0 pr-3">
                <p className="text-[11px] font-extrabold uppercase tracking-[0.02em] text-[#a64f00]">
                  {announcement.label}
                </p>
                <p className="mt-1 truncate text-[13px] font-semibold text-[#111111]">
                  {announcement.title}
                </p>
              </div>
              <Image
                src="/assets/home/arrow-right.svg"
                alt=""
                width={18}
                height={18}
                unoptimized
                className="size-[18px] shrink-0"
              />
            </Link>
          </FadeUp>

          {/* Next Training */}
          <FadeUp delay={0.06}>
            <div className="flex items-center justify-between">
              <h2 className="text-[18px] font-bold text-[#111111]">
                Next training
              </h2>
              <Link
                href={phase3Live ? "/learn" : "/search?type=trainings"}
                className="text-[13px] font-bold text-[#0a47c2]"
              >
                See all
              </Link>
            </div>

            {feed?.featuredTraining ? (
              <div
                onPointerDown={() => {
                  if (phase3Live && feed.featuredTraining) {
                    router.prefetch(
                      `/learn/courses/${feed.featuredTraining.slug}`
                    );
                  }
                }}
                onClick={() => {
                  if (phase3Live && feed.featuredTraining) {
                    triggerHaptic(6);
                    router.push(`/learn/courses/${feed.featuredTraining.slug}`);
                  }
                }}
                className={cn(
                  "relative mt-3.5 overflow-hidden rounded-[24px] bg-[#0a47c2] p-5 text-white shadow-[0_12px_28px_rgba(10,71,194,0.22)]",
                  phase3Live && "native-press cursor-pointer"
                )}
              >
                {/* Decorative Orange Ring */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-12 -top-[72px] size-[156px] rounded-full border-[22px] border-[#ff7a00]"
                />

                {feed.featuredTraining.isFree && (
                  <span className="relative z-10 inline-flex h-[24px] items-center rounded-full bg-white px-3 text-[12px] font-bold text-[#0a47c2]">
                    FREE
                  </span>
                )}

                <div className="relative z-10 mt-2.5 flex items-end justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="max-w-[200px] text-[22px] font-extrabold leading-[1.2] tracking-[-0.44px] text-white">
                      {feed.featuredTraining.title}
                    </h3>
                    <p className="mt-2.5 text-[12px] font-medium text-[#d5e0ff]">
                      {feed.featuredTraining.scheduleLabel}
                    </p>
                  </div>

                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.95 }}
                    transition={SPRING_SNAPPY}
                    disabled={joining}
                    onClick={(e) => {
                      e.stopPropagation();
                      triggerHaptic(8);
                      if (phase3Live && feed.featuredTraining?.isJoined) {
                        router.push(`/learn/courses/${feed.featuredTraining.slug}`);
                        return;
                      }
                      void handleJoinTraining();
                    }}
                    className={cn(
                      "inline-flex h-[36px] shrink-0 cursor-pointer items-center justify-center rounded-full px-4 text-[12px] font-bold",
                      feed.featuredTraining.isJoined
                        ? "bg-white text-[#0a47c2]"
                        : "bg-[#ff7a00] text-[#111111]"
                    )}
                  >
                    {joining
                      ? "..."
                      : feed.featuredTraining.isJoined
                        ? phase3Live
                          ? "Open →"
                          : "Joined ✓"
                        : "Join"}
                  </motion.button>
                </div>
              </div>
            ) : (
              <div className="mt-3.5 h-[128px] animate-pulse rounded-[24px] bg-[#eaf0fd]" />
            )}
          </FadeUp>

          {/* Explore 2x4 Grid */}
          <FadeUp delay={0.12}>
            <h2 className="text-[18px] font-extrabold text-[#111111]">
              Explore
            </h2>
            <div className="mt-3.5 grid grid-cols-4 gap-x-3.5 gap-y-4">
              {EXPLORE_ITEMS.map((item) => {
                const tile = (
                  <div className="flex flex-col items-center">
                    <div
                      className={cn(
                        "flex h-[56px] w-full items-center justify-center rounded-[16px] transition-transform active:scale-95",
                        item.bg
                      )}
                    >
                      <Image
                        src={item.icon}
                        alt=""
                        width={22}
                        height={22}
                        unoptimized
                        className="size-[22px]"
                      />
                    </div>
                    <span className="mt-1.5 text-[11px] font-bold text-[#111111]">
                      {item.label}
                    </span>
                  </div>
                );

                if (item.key === "learn") {
                  const target = phase3Live ? "/learn" : "/search?type=trainings";
                  return (
                    <Link
                      key={item.key}
                      href={target}
                      prefetch
                      onPointerDown={() => router.prefetch(target)}
                      onClick={() => triggerHaptic(6)}
                    >
                      {tile}
                    </Link>
                  );
                }

                if (isPhaseEnabled(item.minPhase)) {
                  return (
                    <Link
                      key={item.key}
                      href={item.href}
                      prefetch
                      onPointerDown={() => router.prefetch(item.href)}
                      onClick={() => triggerHaptic(6)}
                    >
                      {tile}
                    </Link>
                  );
                }

                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() =>
                      showToast(`${item.label} opens in ${item.phase}.`)
                    }
                    className="cursor-pointer"
                  >
                    {tile}
                  </button>
                );
              })}
            </div>
          </FadeUp>

          {/* Latest News */}
          <FadeUp delay={0.18}>
            <div className="flex items-center justify-between">
              <h2 className="text-[18px] font-bold text-[#111111]">
                Latest news
              </h2>
              <Link
                href={phase4Live ? "/news" : "/search?type=news"}
                prefetch
                onPointerDown={() =>
                  router.prefetch(phase4Live ? "/news" : "/search?type=news")
                }
                className="text-[13px] font-bold text-[#0a47c2]"
              >
                See all
              </Link>
            </div>

            <div className="mt-3.5 space-y-4">
              {(feed?.latestNews ?? []).map((item) => {
                const targetHref = phase4Live
                  ? `/news/${item.slug}`
                  : `/search?type=news&q=${encodeURIComponent(item.title)}`;
                return (
                  <Link
                    key={item.id}
                    href={targetHref}
                    prefetch
                    onPointerDown={() => {
                      router.prefetch(targetHref);
                      if (phase4Live) {
                        setCached(`news:preview:${item.slug}`, item);
                      }
                    }}
                    onClick={() => triggerHaptic(6)}
                    className="native-press flex items-center gap-3 rounded-[14px]"
                  >
                    <div className="relative h-[44px] w-[68px] shrink-0 overflow-hidden rounded-[10px] bg-[#f4f6fb]">
                      {item.thumbnailUrl && (
                        <Image
                          src={item.thumbnailUrl}
                          alt={item.title}
                          fill
                          unoptimized
                          className="object-cover"
                        />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-bold text-[#111111]">
                        {item.title}
                      </p>
                      <p className="mt-1 text-[11px] font-normal text-[#5b6472]">
                        {item.authorLabel} · {formatRelativeTime(item.publishedAt)}
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </FadeUp>
        </div>
      </PullToRefresh>

      {/* Floating Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key="home-toast"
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

      {/* Quick Account Drawer (until Phase 7 Profile screen lands) */}
      <AnimatePresence>
        {accountSheetOpen && (
          <motion.div
            key="account-sheet-backdrop"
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
                    {user ? user.email : "Sign in to unlock member features"}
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

                {user?.approvalStatus === "pending" && (
                  <Link
                    href="/pending"
                    onClick={() => setAccountSheetOpen(false)}
                    className="flex h-[48px] w-full items-center justify-center rounded-[14px] bg-[#fff1e3] text-[14px] font-bold text-[#a64f00]"
                  >
                    View pending member pass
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

      {/* Shared Fixed Bottom Tab Bar */}
      <BottomTabBar
        activeTab="home"
        onUpcomingTab={(label, phase) =>
          showToast(`${label} is coming in ${phase}.`)
        }
        onProfileTap={() => setAccountSheetOpen(true)}
      />
    </MobileShell>
    </PhaseGate>
  );
}

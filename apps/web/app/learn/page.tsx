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
import { PhaseGate } from "@/components/providers/phase-provider";
import {
  authApi,
  type AuthUser,
  type CourseCategory,
  learnApi,
  type LearnHubData,
  setGuestMode,
} from "@/lib/api";
import { getCached, setCached } from "@/lib/client-cache";
import { cn } from "@/lib/utils";

const SEGMENTS: Array<{ key: CourseCategory; label: string }> = [
  { key: "free", label: "Free" },
  { key: "upcoming", label: "Upcoming" },
  { key: "certificate", label: "Certificate" },
];

export default function LearningHubPage() {
  const router = useRouter();
  const [segment, setSegment] = useState<CourseCategory>("free");
  const [data, setData] = useState<LearnHubData | null>(null);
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

  const loadHub = useCallback(async (isPull = false) => {
    try {
      const [hubRes, meRes] = await Promise.all([
        learnApi.getHub(),
        authApi.getMe(),
      ]);
      setData(hubRes.data);
      setCached("learn:hub", hubRes.data);
      if (meRes.authenticated && meRes.user) {
        setUser(meRes.user);
        setCached("auth:me", meRes.user);
      }
      if (isPull) triggerHaptic(6);
    } catch {
      showToast("Could not load Learning Hub right now.");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    let active = true;
    (async () => {
      const cachedHub = getCached<LearnHubData>("learn:hub");
      const cachedUser = getCached<AuthUser>("auth:me");
      if (active && cachedUser) setUser(cachedUser);
      if (active && cachedHub) {
        setData(cachedHub);
        setLoading(false);
      }
      if (active) await loadHub(false);
    })();
    return () => {
      active = false;
    };
  }, [loadHub]);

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

  const filteredCourses = (data?.courses ?? []).filter(
    (c) => c.category === segment
  );

  return (
    <PhaseGate minPhase={3} title="Learning Hub Paused">
      <MobileShell
        surface="white"
        fixedLayout
        bleedTop
        bleedBottom
        className="relative"
      >
        {/* Fixed Top Header */}
        <header className="native-chrome pwa-safe-top z-30 shrink-0 border-b border-[#f0f2f7] bg-white/95 px-6 pb-3.5 backdrop-blur-md">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h1 className="text-[28px] font-extrabold leading-[1.2] tracking-[-0.56px] text-[#071a52]">
                Learning Hub
              </h1>
              <p className="mt-0.5 text-[14px] font-normal text-[#5b6472]">
                Trainings, groups and tutors
              </p>
            </div>

            <button
              type="button"
              aria-label="Innovation showcase"
              onClick={() => {
                triggerHaptic(6);
                showToast("Innovation showcase opens in Phase 8.");
              }}
              className="native-press mt-0.5 flex size-[44px] shrink-0 cursor-pointer items-center justify-center rounded-[22px] bg-[#fff1e3]"
            >
              <Image
                src="/assets/learn/icon-bulb.svg"
                alt=""
                width={22}
                height={22}
                unoptimized
                className="size-[22px]"
              />
            </button>
          </div>

          {/* 3-way Segmented Control (pinned with header for quick native switching) */}
          <div
            role="tablist"
            aria-label="Course category"
            className="mt-4 grid h-[46px] grid-cols-3 rounded-[14px] bg-[#f4f6fb] p-1"
          >
            {SEGMENTS.map((tab) => {
              const active = segment === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    triggerHaptic(6);
                    setSegment(tab.key);
                  }}
                  className={cn(
                    "relative z-10 flex cursor-pointer items-center justify-center rounded-[11px] text-[13px] font-bold transition-colors",
                    active ? "text-white" : "text-[#5b6472]"
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="santp-learn-segment"
                      transition={SPRING_SNAPPY}
                      className="absolute inset-0 -z-10 rounded-[11px] bg-[#071a52]"
                    />
                  )}
                  {tab.label}
                </button>
              );
            })}
          </div>
        </header>

        {/* Smooth Native Pull-to-Refresh Scroll Body */}
        <PullToRefresh
          onRefresh={() => loadHub(true)}
          scrollKey="learn"
          className="px-6 pb-8 pt-5"
        >
          {/* Courses List */}
          <section aria-label="Courses" className="space-y-3">
            {loading ? (
              [0, 1].map((idx) => (
                <div
                  key={idx}
                  className="h-[96px] animate-pulse rounded-[20px] border border-[#e6e9f0] bg-[#f4f6fb]"
                />
              ))
            ) : filteredCourses.length === 0 ? (
              <div className="rounded-[20px] border border-[#e6e9f0] bg-[#f4f6fb] px-5 py-8 text-center">
                <p className="text-[14px] font-bold text-[#071a52]">
                  No {segment} trainings yet
                </p>
                <p className="mt-1 text-[12px] text-[#5b6472]">
                  Check the other tabs for open cohorts.
                </p>
              </div>
            ) : (
              filteredCourses.map((course, idx) => {
                const displayProgress =
                  course.category === "upcoming"
                    ? 0
                    : course.progressPercent > 0
                      ? course.progressPercent
                      : course.isJoined
                        ? 15
                        : 0;

                return (
                  <FadeUp key={course.id} delay={idx * 0.04}>
                    <Link
                      href={`/learn/courses/${course.slug}`}
                      prefetch
                      onPointerDown={() =>
                        router.prefetch(`/learn/courses/${course.slug}`)
                      }
                      onClick={() => triggerHaptic(6)}
                      className="native-press flex h-[96px] items-center gap-3.5 rounded-[20px] border border-[#e6e9f0] bg-white p-[11px]"
                    >
                      <div className="relative size-[72px] shrink-0 overflow-hidden rounded-[14px] bg-[#f4f6fb]">
                        <Image
                          src={course.thumbnailUrl}
                          alt={course.title}
                          fill
                          unoptimized
                          className="object-cover"
                        />
                      </div>

                      <div className="min-w-0 flex-1 pr-2">
                        <p className="truncate text-[14px] font-bold text-[#111111]">
                          {course.title}
                        </p>
                        <p className="mt-0.5 truncate text-[12px] font-normal text-[#5b6472]">
                          {course.metaLabel}
                        </p>

                        <div className="mt-3.5 h-[6px] w-full overflow-hidden rounded-[3px] bg-[#e6e9f0]">
                          {displayProgress > 0 && (
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${displayProgress}%` }}
                              transition={{
                                duration: 0.45,
                                ease: STANDARD_EASE,
                              }}
                              className="h-full rounded-[3px] bg-[#ff7a00]"
                            />
                          )}
                        </div>
                      </div>
                    </Link>
                  </FadeUp>
                );
              })
            )}
          </section>

          {/* Your Groups */}
          <FadeUp delay={0.1} className="mt-7">
            <div className="flex items-center justify-between">
              <h2 className="text-[18px] font-bold text-[#111111]">
                Your groups
              </h2>
              <Link
                href="/learn/groups/new"
                onClick={() => triggerHaptic(6)}
                className="native-press text-[13px] font-bold text-[#0a47c2]"
              >
                + Create
              </Link>
            </div>

            <div className="mt-3 space-y-2.5">
              {loading
                ? [0, 1, 2].map((idx) => (
                    <div
                      key={idx}
                      className="h-[58px] animate-pulse rounded-[16px] bg-[#f4f6fb]"
                    />
                  ))
                : (data?.groups ?? []).map((group) => {
                    const fillPct = Math.min(
                      100,
                      Math.round((group.memberCount / group.maxMembers) * 100)
                    );
                    return (
                      <Link
                        key={group.id}
                        href={`/learn/groups/${group.slug}`}
                        prefetch
                        onPointerDown={() =>
                          router.prefetch(`/learn/groups/${group.slug}`)
                        }
                        onClick={() => triggerHaptic(6)}
                        className="native-press flex h-[58px] items-center justify-between gap-4 rounded-[16px] bg-[#f4f6fb] px-4"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-[14px] font-bold text-[#111111]">
                            {group.name}
                          </p>
                          <p className="text-[12px] font-normal text-[#5b6472]">
                            {group.memberCount} of {group.maxMembers} members
                          </p>
                        </div>

                        <div className="h-[6px] w-[112px] shrink-0 overflow-hidden rounded-[3px] bg-[#dde2ee]">
                          <div
                            className="h-full rounded-[3px]"
                            style={{
                              width: `${fillPct}%`,
                              backgroundColor: group.accentColor,
                            }}
                          />
                        </div>
                      </Link>
                    );
                  })}
            </div>
          </FadeUp>

          {/* Personal Tutor Request Card */}
          <FadeUp delay={0.16} className="mt-5">
            <Link
              href="/learn/tutor"
              onClick={() => triggerHaptic(6)}
              className="native-press flex min-h-[68px] items-center justify-between gap-3 rounded-[18px] bg-[#fff1e3] px-4 py-3.5"
            >
              <div className="min-w-0">
                <p className="text-[14px] font-bold text-[#111111]">
                  Need one-on-one help?
                </p>
                <p className="mt-0.5 text-[12px] font-normal text-[#5b6472]">
                  Request a personal tutor
                </p>
              </div>
              <span className="inline-flex h-[34px] shrink-0 items-center justify-center rounded-[17px] bg-[#ff7a00] px-4 text-[12px] font-bold text-[#111111]">
                Request
              </span>
            </Link>
          </FadeUp>
        </PullToRefresh>

        {/* Floating Toast */}
        <AnimatePresence>
          {toast && (
            <motion.div
              key="learn-toast"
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
              key="learn-account-sheet"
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
                      {user
                        ? user.email
                        : "Sign in to save progress and join groups"}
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
          activeTab="learn"
          onUpcomingTab={(label, phase) =>
            showToast(`${label} is coming in ${phase}.`)
          }
          onProfileTap={() => setAccountSheetOpen(true)}
        />
      </MobileShell>
    </PhaseGate>
  );
}

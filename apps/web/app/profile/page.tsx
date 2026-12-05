"use client";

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
  ApiError,
  type AuthUser,
  type MyPostSummary,
  profileApi,
  type ProfileStats,
} from "@/lib/api";
import { getCached, setCached } from "@/lib/client-cache";
import { cn } from "@/lib/utils";

interface ProfileCache {
  user: AuthUser;
  stats: ProfileStats;
  myPosts: MyPostSummary[];
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "SA";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatMemberTag(user: AuthUser): string {
  if (user.memberType === "within") return "Member · Within";
  if (user.memberType === "outside") return "Member · Outside";
  return "Guest";
}

export default function ProfilePage() {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [stats, setStats] = useState<ProfileStats>({
    trainingsCount: 0,
    groupsCount: 0,
    certificatesCount: 0,
  });
  const [myPosts, setMyPosts] = useState<MyPostSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [postsSheetOpen, setPostsSheetOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((curr) => (curr === message ? null : curr));
    }, 2400);
  }, []);

  const loadProfile = useCallback(
    async (isPull = false) => {
      try {
        const res = await profileApi.getOverview();
        setUser(res.user);
        setStats(res.stats);
        setMyPosts(res.myPosts);
        setCached("profile:overview", {
          user: res.user,
          stats: res.stats,
          myPosts: res.myPosts,
        });
        if (isPull) triggerHaptic(6);
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          router.replace("/login");
        } else if (isPull) {
          showToast("Could not refresh profile.");
        }
      } finally {
        setLoading(false);
      }
    },
    [router, showToast]
  );

  useEffect(() => {
    let active = true;
    (async () => {
      const cached = getCached<ProfileCache>("profile:overview");
      if (active && cached) {
        setUser(cached.user);
        setStats(cached.stats);
        setMyPosts(cached.myPosts);
        setLoading(false);
      }
      if (active) await loadProfile(false);
    })();
    return () => {
      active = false;
    };
  }, [loadProfile]);

  return (
    <PhaseGate minPhase={8} title="Profile Paused">
      <MobileShell surface="white" fixedLayout bleedTop bleedBottom>
        <PullToRefresh
          onRefresh={() => loadProfile(true)}
          scrollKey="profile"
          className="pb-6"
        >
          {/* Navy Cover Hero + Overlapping Avatar */}
          <div className="relative">
            <div className="pwa-safe-top relative h-[228px] w-full overflow-hidden rounded-b-[32px]">
              <Image
                src="/assets/profile/cover-bg.png"
                alt=""
                fill
                unoptimized
                className="object-cover"
              />
              <div className="absolute inset-0 bg-[#071a52]/[0.78]" />
              <Image
                src="/assets/profile/cover-ring-outer.svg"
                alt=""
                width={300}
                height={300}
                unoptimized
                className="pointer-events-none absolute -top-[90px] left-[150px] size-[300px]"
              />
              <Image
                src="/assets/profile/cover-ring-inner.svg"
                alt=""
                width={200}
                height={200}
                unoptimized
                className="pointer-events-none absolute -top-[40px] left-[200px] size-[200px]"
              />

              {/* Cover Top Bar: Title + Settings Button */}
              <div className="relative z-10 flex items-center justify-between px-6 pt-3">
                <h1 className="text-[30px] font-extrabold leading-[1.2] tracking-[-0.6px] text-white">
                  Profile
                </h1>

                <Link
                  href="/profile/settings"
                  prefetch
                  aria-label="Settings"
                  onPointerDown={() => router.prefetch("/profile/settings")}
                  onClick={() => triggerHaptic(6)}
                  className="native-press flex size-[44px] items-center justify-center rounded-[22px] bg-white shadow-sm"
                >
                  <Image
                    src="/assets/profile/icon-gear.svg"
                    alt=""
                    width={22}
                    height={22}
                    unoptimized
                    className="size-[22px]"
                  />
                </Link>
              </div>
            </div>

            {/* Overlapping Circular Avatar -> Edit Profile */}
            <div className="-mt-[48px] flex justify-center">
              <Link
                href="/profile/edit"
                prefetch
                aria-label="Edit profile photo"
                onPointerDown={() => router.prefetch("/profile/edit")}
                onClick={() => triggerHaptic(6)}
                className="native-press relative flex size-[96px] items-center justify-center overflow-hidden rounded-full border-[5px] border-white bg-[#0a47c2] shadow-md"
              >
                {user?.avatarUrl ? (
                  <Image
                    src={user.avatarUrl}
                    alt={user.fullName}
                    fill
                    unoptimized
                    className="object-cover"
                  />
                ) : (
                  <span className="text-[28px] font-extrabold text-white">
                    {user ? getInitials(user.fullName) : "SA"}
                  </span>
                )}
              </Link>
            </div>
          </div>

          {/* Identity + Stats + Menu */}
          <div className="px-6">
            {loading && !user ? (
              <div className="mt-4 space-y-4">
                <div className="mx-auto h-7 w-44 animate-pulse rounded-lg bg-[#f4f6fb]" />
                <div className="mx-auto h-7 w-32 animate-pulse rounded-full bg-[#e0f3e0]" />
                <div className="h-[80px] w-full animate-pulse rounded-[22px] bg-[#f4f6fb]" />
              </div>
            ) : (
              <FadeUp>
                <h2 className="mt-3 text-center text-[22px] font-extrabold leading-[1.2] tracking-[-0.44px] text-[#071a52]">
                  {user?.fullName ?? "Member"}
                </h2>

                <div className="mt-2 flex justify-center">
                  <span className="inline-flex h-[28px] items-center rounded-[14px] bg-[#e0f3e0] px-4 text-[12px] font-bold text-[#1c6b1c]">
                    {user ? formatMemberTag(user) : "Member"}
                  </span>
                </div>

                {/* Live 3-Column Stats Bar */}
                <div className="mt-5 grid h-[80px] grid-cols-3 items-center rounded-[22px] bg-[#f4f6fb] text-center">
                  <div>
                    <p className="text-[22px] font-extrabold leading-[1.2] tracking-[-0.44px] text-[#071a52]">
                      {stats.trainingsCount}
                    </p>
                    <p className="mt-1 text-[11px] font-medium text-[#5b6472]">
                      Trainings
                    </p>
                  </div>
                  <div>
                    <p className="text-[22px] font-extrabold leading-[1.2] tracking-[-0.44px] text-[#071a52]">
                      {stats.groupsCount}
                    </p>
                    <p className="mt-1 text-[11px] font-medium text-[#5b6472]">
                      Groups
                    </p>
                  </div>
                  <div>
                    <p className="text-[22px] font-extrabold leading-[1.2] tracking-[-0.44px] text-[#071a52]">
                      {stats.certificatesCount}
                    </p>
                    <p className="mt-1 text-[11px] font-medium text-[#5b6472]">
                      Certificate
                    </p>
                  </div>
                </div>

                {/* Profile Menu Rows */}
                <div className="mt-5 space-y-1">
                  <Link
                    href="/learn"
                    prefetch
                    onPointerDown={() => router.prefetch("/learn")}
                    onClick={() => triggerHaptic(6)}
                    className="native-press flex h-[68px] items-center justify-between"
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      <div className="flex size-[44px] shrink-0 items-center justify-center rounded-[14px] bg-[#0a47c2]">
                        <Image
                          src="/assets/profile/badge-book.svg"
                          alt=""
                          width={22}
                          height={22}
                          unoptimized
                          className="size-[22px]"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[14px] font-bold text-[#111111]">
                          My learning
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#5b6472]">
                          Trainings and certificates
                        </p>
                      </div>
                    </div>
                    <Image
                      src="/assets/profile/icon-next.svg"
                      alt=""
                      width={20}
                      height={20}
                      unoptimized
                      className="size-[20px] shrink-0"
                    />
                  </Link>

                  <Link
                    href="/payments/history"
                    prefetch
                    onPointerDown={() => router.prefetch("/payments/history")}
                    onClick={() => triggerHaptic(6)}
                    className="native-press flex h-[68px] items-center justify-between"
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      <div className="flex size-[44px] shrink-0 items-center justify-center rounded-[14px] bg-[#ff7a00]">
                        <Image
                          src="/assets/profile/badge-card.svg"
                          alt=""
                          width={22}
                          height={22}
                          unoptimized
                          className="size-[22px]"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[14px] font-bold text-[#111111]">
                          My payments
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#5b6472]">
                          Receipts and history
                        </p>
                      </div>
                    </div>
                    <Image
                      src="/assets/profile/icon-next.svg"
                      alt=""
                      width={20}
                      height={20}
                      unoptimized
                      className="size-[20px] shrink-0"
                    />
                  </Link>

                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic(6);
                      setPostsSheetOpen(true);
                    }}
                    className="native-press flex h-[68px] w-full cursor-pointer items-center justify-between text-left"
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      <div className="flex size-[44px] shrink-0 items-center justify-center rounded-[14px] bg-[#071a52]">
                        <Image
                          src="/assets/profile/badge-news.svg"
                          alt=""
                          width={22}
                          height={22}
                          unoptimized
                          className="size-[22px]"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[14px] font-bold text-[#111111]">
                          My posts
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#5b6472]">
                          Approved and pending
                        </p>
                      </div>
                    </div>
                    <Image
                      src="/assets/profile/icon-next.svg"
                      alt=""
                      width={20}
                      height={20}
                      unoptimized
                      className="size-[20px] shrink-0"
                    />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic(6);
                      showToast("Careers arrives in Phase 12.");
                    }}
                    className="native-press flex h-[68px] w-full cursor-pointer items-center justify-between text-left"
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      <div className="flex size-[44px] shrink-0 items-center justify-center rounded-[14px] bg-[#7a54c7]">
                        <Image
                          src="/assets/profile/badge-case.svg"
                          alt=""
                          width={22}
                          height={22}
                          unoptimized
                          className="size-[22px]"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[14px] font-bold text-[#111111]">
                          Careers
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#5b6472]">
                          Jobs, IT placements and skills
                        </p>
                      </div>
                    </div>
                    <Image
                      src="/assets/profile/icon-next.svg"
                      alt=""
                      width={20}
                      height={20}
                      unoptimized
                      className="size-[20px] shrink-0"
                    />
                  </button>
                </div>
              </FadeUp>
            )}
          </div>
        </PullToRefresh>

        <BottomTabBar
          activeTab="profile"
          onUpcomingTab={(label, phase) =>
            showToast(`${label} arrives in ${phase}.`)
          }
        />

        {/* My Posts Sheet (Approved and pending) */}
        <AnimatePresence>
          {postsSheetOpen && (
            <motion.div
              key="my-posts-sheet"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setPostsSheetOpen(false)}
              className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-3"
            >
              <motion.div
                initial={{ y: 60, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: 60, opacity: 0 }}
                transition={SPRING_SNAPPY}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-[406px] rounded-[24px] bg-white px-5 pb-5 pt-4 shadow-2xl"
                style={{
                  marginBottom: "calc(env(safe-area-inset-bottom, 0px) + 6px)",
                }}
              >
                <div className="mx-auto mb-3.5 h-1 w-10 rounded-full bg-[#e6e9f0]" />
                <div className="flex items-center justify-between">
                  <h3 className="text-[16px] font-extrabold text-[#071a52]">
                    My posts
                  </h3>
                  <Link
                    href="/news/new"
                    onClick={() => setPostsSheetOpen(false)}
                    className="text-[12px] font-bold text-[#0a47c2]"
                  >
                    New post
                  </Link>
                </div>

                {myPosts.length === 0 ? (
                  <div className="mt-4 rounded-[16px] bg-[#f4f6fb] px-4 py-7 text-center">
                    <p className="text-[13px] font-bold text-[#071a52]">
                      No posts yet
                    </p>
                  </div>
                ) : (
                  <div className="mt-3 max-h-[45vh] space-y-2 overflow-y-auto">
                    {myPosts.map((post) => (
                      <Link
                        key={post.id}
                        href={
                          post.status === "approved"
                            ? `/news/${post.slug}`
                            : "/news"
                        }
                        onClick={() => setPostsSheetOpen(false)}
                        className="native-press flex items-center justify-between gap-3 rounded-[14px] bg-[#f4f6fb] px-3.5 py-3"
                      >
                        <p className="truncate text-[13px] font-bold text-[#111111]">
                          {post.title}
                        </p>
                        <span
                          className={cn(
                            "shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold capitalize",
                            post.status === "approved"
                              ? "bg-[#e0f3e0] text-[#1c6b1c]"
                              : post.status === "rejected"
                                ? "bg-[#fdecec] text-[#c62828]"
                                : "bg-[#fff1e3] text-[#c45c00]"
                          )}
                        >
                          {post.status}
                        </span>
                      </Link>
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setPostsSheetOpen(false)}
                  className="native-press mt-4 flex h-[48px] w-full cursor-pointer items-center justify-center rounded-[14px] bg-[#eaf0fd] text-[14px] font-bold text-[#0a47c2]"
                >
                  Close
                </button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {toast && (
            <motion.div
              key="profile-toast"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              transition={{ duration: 0.2, ease: STANDARD_EASE }}
              className="pointer-events-none fixed bottom-24 left-1/2 z-40 w-[calc(100%-3rem)] max-w-[360px] -translate-x-1/2 rounded-[14px] bg-[#071a52] px-4 py-3 text-center text-[13px] font-semibold text-white shadow-lg"
            >
              {toast}
            </motion.div>
          )}
        </AnimatePresence>
      </MobileShell>
    </PhaseGate>
  );
}

"use client";

import { Moon } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useTheme } from "next-themes";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import { FadeUp, STANDARD_EASE } from "@/components/motion/primitives";
import {
  PageTopBar,
  triggerHaptic,
} from "@/components/navigation/page-top-bar";
import { PhaseGate } from "@/components/providers/phase-provider";
import { ApiError, authApi, type AuthUser, profileApi } from "@/lib/api";
import { getCached, invalidateCache } from "@/lib/client-cache";
import {
  ensurePushSubscribed,
  unsubscribePushFromDevice,
} from "@/lib/push";
import { cn } from "@/lib/utils";

export default function SettingsPage() {
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [pushEnabled, setPushEnabled] = useState(true);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => setMounted(true));
    return () => window.cancelAnimationFrame(id);
  }, []);

  const isDarkMode = mounted && resolvedTheme === "dark";
  const [togglingPush, setTogglingPush] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((curr) => (curr === message ? null : curr));
    }, 2400);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const cached = getCached<{ user: AuthUser }>("profile:overview");
      if (active && cached?.user) {
        setPushEnabled(cached.user.pushNotificationsEnabled ?? true);
      }
      try {
        const res = await profileApi.getOverview();
        if (active) {
          setPushEnabled(res.user.pushNotificationsEnabled ?? true);
        }
      } catch (err) {
        if (active && err instanceof ApiError && err.status === 401) {
          router.replace("/login");
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [router]);

  const handleTogglePush = async () => {
    if (togglingPush) return;
    triggerHaptic(8);
    const nextValue = !pushEnabled;
    setPushEnabled(nextValue);
    setTogglingPush(true);

    try {
      await profileApi.updateSettings({ pushNotificationsEnabled: nextValue });
      invalidateCache("profile:overview");

      if (nextValue) {
        await ensurePushSubscribed(true);
      } else {
        await unsubscribePushFromDevice();
      }
    } catch (err) {
      setPushEnabled(!nextValue);
      showToast(
        err instanceof ApiError
          ? err.message
          : "Could not update notification settings."
      );
    } finally {
      setTogglingPush(false);
    }
  };

  const handleLogout = async () => {
    if (loggingOut) return;
    triggerHaptic(10);
    setLoggingOut(true);
    try {
      await unsubscribePushFromDevice();
      await authApi.logout();
      invalidateCache();
      router.replace("/login");
    } catch {
      invalidateCache();
      router.replace("/login");
    }
  };

  return (
    <PhaseGate minPhase={8} title="Settings Paused">
      <MobileShell
        surface="white"
        fixedLayout
        bleedTop
        bleedBottom
        enableSwipeBack
        swipeBackHref="/profile"
      >
        <PageTopBar title="Settings" backHref="/profile" showHome={false} />

        <div className="native-scroll min-h-0 flex-1 px-6 pb-8 pt-4">
          <FadeUp>
            {/* ACCOUNT */}
            <p className="text-[11px] font-extrabold tracking-[0.2px] text-[#5b6472]">
              ACCOUNT
            </p>

            <div className="mt-2 space-y-1">
              <Link
                href="/profile/edit"
                prefetch
                onPointerDown={() => router.prefetch("/profile/edit")}
                onClick={() => triggerHaptic(6)}
                className="native-press flex h-[68px] items-center justify-between"
              >
                <div className="flex min-w-0 items-center gap-3.5">
                  <div className="flex size-[44px] shrink-0 items-center justify-center rounded-[14px] bg-[#0a47c2]">
                    <Image
                      src="/assets/profile/badge-user.svg"
                      alt=""
                      width={22}
                      height={22}
                      unoptimized
                      className="size-[22px]"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[14px] font-bold text-[#111111]">
                      Edit profile
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#5b6472]">
                      Name, photo, department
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
                href="/profile/password"
                prefetch
                onPointerDown={() => router.prefetch("/profile/password")}
                onClick={() => triggerHaptic(6)}
                className="native-press flex h-[68px] items-center justify-between"
              >
                <div className="flex min-w-0 items-center gap-3.5">
                  <div className="flex size-[44px] shrink-0 items-center justify-center rounded-[14px] bg-[#071a52]">
                    <Image
                      src="/assets/profile/badge-lock.svg"
                      alt=""
                      width={22}
                      height={22}
                      unoptimized
                      className="size-[22px]"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[14px] font-bold text-[#111111]">
                      Password
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#5b6472]">
                      Change your password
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
            </div>

            {/* PREFERENCES */}
            <p className="mt-7 text-[11px] font-extrabold tracking-[0.2px] text-[#5b6472]">
              PREFERENCES
            </p>

            <div className="mt-2 space-y-1">
              <div className="flex h-[68px] items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3.5">
                  <div className="flex size-[44px] shrink-0 items-center justify-center rounded-[14px] bg-[#ff7a00]">
                    <Image
                      src="/assets/profile/badge-bell.svg"
                      alt=""
                      width={22}
                      height={22}
                      unoptimized
                      className="size-[22px]"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[14px] font-bold text-[#111111]">
                      Push notifications
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#5b6472]">
                      News, classes and chats
                    </p>
                  </div>
                </div>

                {/* Native Switch matching 25 (ON green) & 25b (OFF gray) */}
                <button
                  type="button"
                  role="switch"
                  aria-checked={pushEnabled}
                  aria-label="Push notifications"
                  disabled={togglingPush}
                  onClick={() => void handleTogglePush()}
                  className={cn(
                    "relative inline-flex h-[30px] w-[52px] shrink-0 cursor-pointer items-center rounded-full p-[3px] transition-colors duration-200 disabled:opacity-60",
                    pushEnabled ? "bg-[#2e9e2e]" : "bg-[#d5dae6]"
                  )}
                >
                  <span
                    className={cn(
                      "block size-[24px] rounded-full bg-white shadow-sm transition-transform duration-200",
                      pushEnabled ? "translate-x-[22px]" : "translate-x-0"
                    )}
                  />
                </button>
              </div>

              <div className="flex h-[68px] items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3.5">
                  <div className="flex size-[44px] shrink-0 items-center justify-center rounded-[14px] bg-[#071a52] text-white">
                    <Moon className="size-[20px]" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[14px] font-bold text-[#111111]">
                      Dark mode
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#5b6472]">
                      Appearance
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={isDarkMode}
                  aria-label="Dark mode"
                  onClick={() => {
                    triggerHaptic(8);
                    setTheme(isDarkMode ? "light" : "dark");
                  }}
                  className={cn(
                    "relative inline-flex h-[30px] w-[52px] shrink-0 cursor-pointer items-center rounded-full p-[3px] transition-colors duration-200",
                    isDarkMode ? "bg-[#2e9e2e]" : "bg-[#d5dae6]"
                  )}
                >
                  <span
                    className={cn(
                      "block size-[24px] rounded-full bg-white shadow-sm transition-transform duration-200",
                      isDarkMode ? "translate-x-[22px]" : "translate-x-0"
                    )}
                  />
                </button>
              </div>

              <Link
                href="/profile/help"
                prefetch
                onPointerDown={() => router.prefetch("/profile/help")}
                onClick={() => triggerHaptic(6)}
                className="native-press flex h-[68px] items-center justify-between"
              >
                <div className="flex min-w-0 items-center gap-3.5">
                  <div className="flex size-[44px] shrink-0 items-center justify-center rounded-[14px] bg-[#7a54c7]">
                    <Image
                      src="/assets/profile/badge-help.svg"
                      alt=""
                      width={22}
                      height={22}
                      unoptimized
                      className="size-[22px]"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[14px] font-bold text-[#111111]">
                      Help and support
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#5b6472]">
                      Contact the academy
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
            </div>
          </FadeUp>
        </div>

        {/* Fixed Bottom Log out */}
        <div className="native-chrome pwa-safe-bottom z-30 shrink-0 bg-white/95 px-6 pt-3 backdrop-blur-md">
          <button
            type="button"
            disabled={loggingOut}
            onClick={() => void handleLogout()}
            className="native-press flex h-[56px] w-full cursor-pointer items-center justify-center rounded-[18px] bg-[#fdecec] text-[15px] font-bold text-[#c62828] disabled:opacity-60"
          >
            {loggingOut ? "Logging out..." : "Log out"}
          </button>
        </div>

        <AnimatePresence>
          {toast && (
            <motion.div
              key="settings-toast"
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

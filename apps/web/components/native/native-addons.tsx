"use client";

import { Wifi, WifiOff } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { STANDARD_EASE } from "@/components/motion/primitives";
import { chatsApi } from "@/lib/api";
import { ensurePushSubscribed } from "@/lib/push";

const CORE_ROUTES = [
  "/home",
  "/learn",
  "/news",
  "/chats",
  "/payments",
  "/payments/history",
  "/profile",
  "/profile/settings",
  "/profile/edit",
  "/profile/help",
  "/showcase",
  "/pageant",
  "/marketplace",
  "/careers",
  "/health-sports",
  "/entertainment",
  "/gallery",
  "/notifications",
  "/search",
  "/learn/groups/new",
  "/learn/tutor",
  "/news/new",
];

/**
 * Mobile-native polish layer mounted once in RootLayout:
 * 1. Aggressively prefetches core app tabs/screens during browser idle time so tab switches are 0ms.
 * 2. Shows an instant 2px native top progress hairline on route transitions.
 * 3. Displays a sleek non-blocking offline / back-online native status pill when connectivity changes.
 * 4. Keeps real-time in-app presence synced and immediately marks the user offline when leaving the app.
 */
export function NativeAddons() {
  const router = useRouter();
  const pathname = usePathname();

  const [navigating, setNavigating] = useState(false);
  const [networkBanner, setNetworkBanner] = useState<
    "offline" | "reconnected" | null
  >(null);

  // 1. Idle prefetch of primary routes for instant native tab switches
  useEffect(() => {
    const runPrefetch = () => {
      for (const route of CORE_ROUTES) {
        router.prefetch(route);
      }
    };

    if (typeof window !== "undefined" && "requestIdleCallback" in window) {
      const id = window.requestIdleCallback(runPrefetch, { timeout: 1500 });
      return () => window.cancelIdleCallback(id);
    }

    const timer = globalThis.setTimeout(runPrefetch, 400);
    return () => globalThis.clearTimeout(timer);
  }, [router]);

  // 2. Instant feedback hairline on internal link tap; clears automatically on pathname change
  useEffect(() => {
    const timer = window.setTimeout(() => setNavigating(false), 0);
    return () => window.clearTimeout(timer);
  }, [pathname]);

  useEffect(() => {
    const onDocumentClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      if (anchor.target && anchor.target !== "_self") return;
      const href = anchor.getAttribute("href");
      if (!href || !href.startsWith("/") || href === pathname) return;
      setNavigating(true);
    };

    document.addEventListener("click", onDocumentClick, true);
    return () => document.removeEventListener("click", onDocumentClick, true);
  }, [pathname]);

  // Safety auto-clear in case navigation is aborted or stays on same pathname with query
  useEffect(() => {
    if (!navigating) return;
    const fallback = window.setTimeout(() => setNavigating(false), 3000);
    return () => window.clearTimeout(fallback);
  }, [navigating]);

  // 3. Offline / Back-online native banner
  useEffect(() => {
    let reconnectTimer: number | null = null;

    const handleOffline = () => {
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      setNetworkBanner("offline");
    };

    const handleOnline = () => {
      setNetworkBanner("reconnected");
      reconnectTimer = window.setTimeout(() => {
        setNetworkBanner(null);
      }, 2400);
    };

    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);
    return () => {
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
    };
  }, []);

  // 4. Real-time active app presence heartbeat + instant offline beacon on app leave
  useEffect(() => {
    const pingOnline = () => {
      if (document.visibilityState === "visible") {
        void chatsApi.heartbeatPresence();
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        void chatsApi.heartbeatPresence();
      } else {
        chatsApi.sendOfflineBeacon();
      }
    };

    const handleLeave = () => {
      chatsApi.sendOfflineBeacon();
    };

    pingOnline();
    void ensurePushSubscribed(false);
    const interval = window.setInterval(pingOnline, 20_000);
    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("pagehide", handleLeave);
    window.addEventListener("beforeunload", handleLeave);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("pagehide", handleLeave);
      window.removeEventListener("beforeunload", handleLeave);
    };
  }, []);

  return (
    <>
      {/* Slim Native Top Progress Hairline */}
      <AnimatePresence>
        {navigating && (
          <motion.div
            key="nav-progress"
            initial={{ scaleX: 0.15, opacity: 1 }}
            animate={{ scaleX: 0.85, opacity: 1 }}
            exit={{ scaleX: 1, opacity: 0 }}
            transition={{ duration: 0.32, ease: STANDARD_EASE }}
            className="pointer-events-none fixed left-0 right-0 top-0 z-[100] h-[2.5px] origin-left bg-[#ff7a00]"
          />
        )}
      </AnimatePresence>

      {/* Non-blocking Offline / Reconnected Native Pill */}
      <AnimatePresence>
        {networkBanner && (
          <motion.div
            key={networkBanner}
            initial={{ y: -24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -24, opacity: 0 }}
            transition={{ duration: 0.22, ease: STANDARD_EASE }}
            className="pointer-events-none fixed left-1/2 z-[95] -translate-x-1/2"
            style={{ top: "calc(env(safe-area-inset-top, 0px) + 10px)" }}
          >
            <div
              className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[11px] font-bold text-white shadow-lg ${
                networkBanner === "offline" ? "bg-[#071a52]" : "bg-[#176e36]"
              }`}
            >
              {networkBanner === "offline" ? (
                <>
                  <WifiOff className="size-3.5 text-[#ff7a00]" />
                  <span>Offline · Showing cached content</span>
                </>
              ) : (
                <>
                  <Wifi className="size-3.5 text-white" />
                  <span>Back online</span>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

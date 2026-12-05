"use client";

import { useRouter } from "next/navigation";
import { useRef } from "react";
import { triggerHaptic } from "@/components/navigation/page-top-bar";
import { cn } from "@/lib/utils";

interface MobileShellProps {
  children: React.ReactNode;
  className?: string;
  surface?: "white" | "navy" | "blue" | "muted";
  bleedTop?: boolean;
  bleedBottom?: boolean;
  /**
   * Native app-shell mode: locks outer frame to 100dvh so fixed top headers
   * and fixed bottom navigation/action bars stay 100% pinned while only the
   * middle `.native-scroll` / `<PullToRefresh>` region scrolls smoothly.
   */
  fixedLayout?: boolean;
  /**
   * Enables native left-edge swipe-right gesture to navigate back on inner screens.
   */
  enableSwipeBack?: boolean;
  swipeBackHref?: string;
}

export function MobileShell({
  children,
  className,
  surface = "white",
  bleedTop = false,
  bleedBottom = false,
  fixedLayout = false,
  enableSwipeBack = false,
  swipeBackHref,
}: MobileShellProps) {
  const router = useRouter();
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);

  const surfaceStyles = {
    white: "bg-white text-[#111111]",
    navy: "bg-[#071a52] text-white",
    blue: "bg-[#0a47c2] text-white",
    muted: "bg-[#f4f6fb] text-[#111111]",
  }[surface];

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!enableSwipeBack) return;
    const touch = e.touches[0];
    if (!touch || touch.clientX > 28) {
      swipeStartRef.current = null;
      return;
    }
    swipeStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!enableSwipeBack || !swipeStartRef.current) return;
    const touch = e.changedTouches[0];
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    if (!touch) return;

    const dx = touch.clientX - start.x;
    const dy = Math.abs(touch.clientY - start.y);
    if (dx > 68 && dy < 48) {
      triggerHaptic(8);
      if (swipeBackHref) {
        router.push(swipeBackHref);
      } else {
        router.back();
      }
    }
  };

  if (fixedLayout) {
    return (
      <div className="flex h-dvh w-full justify-center overflow-hidden bg-[#edf1f7] sm:py-6">
        <div
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          className={cn(
            "pl-safe pr-safe relative flex h-full w-full max-w-[430px] flex-col overflow-hidden sm:h-[844px] sm:max-h-[calc(100dvh-48px)] sm:rounded-[32px] sm:shadow-[0_24px_60px_rgba(7,26,82,0.14)]",
            !bleedTop && !bleedBottom && "pwa-safe-y",
            !bleedTop && bleedBottom && "pwa-safe-top",
            bleedTop && !bleedBottom && "pwa-safe-bottom",
            surfaceStyles,
            className
          )}
        >
          {children}
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh w-full justify-center bg-[#edf1f7] sm:py-6">
      <main
        className={cn(
          "pl-safe pr-safe relative flex min-h-dvh w-full max-w-[430px] flex-col overflow-x-hidden sm:min-h-[844px] sm:rounded-[32px] sm:shadow-[0_24px_60px_rgba(7,26,82,0.14)]",
          !bleedTop && !bleedBottom && "pwa-safe-y",
          !bleedTop && bleedBottom && "pwa-safe-top",
          bleedTop && !bleedBottom && "pwa-safe-bottom",
          surfaceStyles
        )}
      >
        <div className={cn("flex flex-1 flex-col", className)}>{children}</div>
      </main>
    </div>
  );
}

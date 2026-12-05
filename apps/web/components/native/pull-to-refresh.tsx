"use client";

import { RefreshCw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { triggerHaptic } from "@/components/navigation/page-top-bar";
import {
  getScrollPosition,
  saveScrollPosition,
} from "@/lib/client-cache";
import { cn } from "@/lib/utils";

interface PullToRefreshProps {
  children: React.ReactNode;
  onRefresh: () => Promise<void>;
  className?: string;
  scrollKey?: string;
  /** Matches top background so the pull reveal blends seamlessly */
  topBgClass?: string;
  spinnerTone?: "light" | "brand";
}

const THRESHOLD = 58;
const MAX_PULL = 94;

export function PullToRefresh({
  children,
  onRefresh,
  className,
  scrollKey,
  topBgClass = "bg-white",
  spinnerTone = "brand",
}: PullToRefreshProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const startYRef = useRef<number | null>(null);
  const startXRef = useRef<number | null>(null);
  const crossedThresholdRef = useRef(false);
  const pullingRef = useRef(false);

  const [pullY, setPullY] = useState(0);
  const [isPulling, setIsPulling] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Restore saved scroll position when switching back to a tab
  useEffect(() => {
    const el = containerRef.current;
    if (!el || !scrollKey) return;
    const saved = getScrollPosition(scrollKey);
    if (saved > 0) {
      el.scrollTop = saved;
    }
  }, [scrollKey]);

  const handleScroll = () => {
    if (!scrollKey || !containerRef.current) return;
    saveScrollPosition(scrollKey, containerRef.current.scrollTop);
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (refreshing) return;
    const el = containerRef.current;
    if (!el || el.scrollTop > 1) {
      startYRef.current = null;
      return;
    }
    const touch = e.touches[0];
    if (!touch) return;
    startYRef.current = touch.clientY;
    startXRef.current = touch.clientX;
    crossedThresholdRef.current = false;
    pullingRef.current = false;
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (refreshing || startYRef.current === null || startXRef.current === null) {
      return;
    }
    const el = containerRef.current;
    if (!el || el.scrollTop > 1) {
      startYRef.current = null;
      if (pullY !== 0) setPullY(0);
      return;
    }

    const touch = e.touches[0];
    if (!touch) return;
    const dy = touch.clientY - startYRef.current;
    const dx = Math.abs(touch.clientX - startXRef.current);

    if (dy <= 0 || (!pullingRef.current && dx > dy)) {
      if (pullY !== 0) setPullY(0);
      return;
    }

    pullingRef.current = true;
    setIsPulling(true);
    // Smooth elastic resistance curve
    const damped = Math.min(MAX_PULL, Math.pow(dy, 0.86) * 0.72);
    setPullY(damped);

    if (damped >= THRESHOLD && !crossedThresholdRef.current) {
      crossedThresholdRef.current = true;
      triggerHaptic(10);
    } else if (damped < THRESHOLD && crossedThresholdRef.current) {
      crossedThresholdRef.current = false;
    }
  };

  const handleTouchEnd = async () => {
    if (startYRef.current === null) return;
    startYRef.current = null;
    startXRef.current = null;
    pullingRef.current = false;
    setIsPulling(false);

    if (pullY >= THRESHOLD && !refreshing) {
      setRefreshing(true);
      setPullY(52);
      try {
        await Promise.all([
          onRefresh(),
          new Promise((resolve) => window.setTimeout(resolve, 420)),
        ]);
      } finally {
        setRefreshing(false);
        setPullY(0);
      }
    } else {
      setPullY(0);
    }
  };

  const progress = Math.min(1, pullY / THRESHOLD);
  const indicatorVisible = pullY > 4 || refreshing;

  return (
    <div
      ref={containerRef}
      onScroll={handleScroll}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={() => void handleTouchEnd()}
      onTouchCancel={() => {
        startYRef.current = null;
        pullingRef.current = false;
        setIsPulling(false);
        setPullY(0);
      }}
      className={cn("native-scroll relative min-h-0 flex-1", className)}
    >
      {/* Elastic Pull-to-Refresh Indicator */}
      <div
        aria-hidden={!indicatorVisible}
        className={cn(
          "pointer-events-none flex w-full items-center justify-center overflow-hidden",
          topBgClass
        )}
        style={{
          height: `${pullY}px`,
          transition: isPulling
            ? "none"
            : "height 260ms cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      >
        <div
          className={cn(
            "flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[11px] font-bold shadow-sm transition-opacity",
            spinnerTone === "light"
              ? "bg-white/15 text-white"
              : "bg-[#f4f6fb] text-[#071a52]"
          )}
          style={{
            opacity: refreshing ? 1 : progress,
            transform: `scale(${0.8 + progress * 0.2})`,
          }}
        >
          <RefreshCw
            className={cn(
              "size-3.5",
              spinnerTone === "light" ? "text-[#ff7a00]" : "text-[#0a47c2]",
              refreshing && "animate-spin"
            )}
            style={
              !refreshing
                ? { transform: `rotate(${Math.round(progress * 270)}deg)` }
                : undefined
            }
          />
          <span>
            {refreshing
              ? "Refreshing…"
              : pullY >= THRESHOLD
                ? "Release to refresh"
                : "Pull to refresh"}
          </span>
        </div>
      </div>

      {children}
    </div>
  );
}

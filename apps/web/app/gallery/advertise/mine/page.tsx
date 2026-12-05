"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import { FadeUp } from "@/components/motion/primitives";
import { PullToRefresh } from "@/components/native/pull-to-refresh";
import {
  PageTopBar,
  triggerHaptic,
} from "@/components/navigation/page-top-bar";
import { PhaseGate } from "@/components/providers/phase-provider";
import {
  ApiError,
  galleryApi,
  type AdvertItem,
  type AdvertStatus,
} from "@/lib/api-gallery";
import { getCached, setCached } from "@/lib/client-cache";
import { cn } from "@/lib/utils";

const CACHE_KEY = "gallery:adverts:mine";

function getStatusBadge(status: AdvertStatus): {
  label: string;
  className: string;
} {
  if (status === "active") {
    return {
      label: "Live",
      className: "bg-[#e4f4e4] text-[#1e6b1e]",
    };
  }
  if (status === "rejected") {
    return {
      label: "Ended",
      className: "bg-[#e6e9f0] text-[#5b6472]",
    };
  }
  return {
    label: "In review",
    className: "bg-[#fff1e3] text-[#7a3b00]",
  };
}

export default function MyAdvertsPage() {
  const [adverts, setAdverts] = useState<AdvertItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [authRequired, setAuthRequired] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadAdverts = useCallback(async (force = false) => {
    if (!force) {
      const cached = getCached<AdvertItem[]>(CACHE_KEY);
      if (cached) {
        setAdverts(cached);
        setLoading(false);
      }
    }
    try {
      const res = await galleryApi.listMyAdverts();
      setAdverts(res.adverts);
      setCached(CACHE_KEY, res.adverts);
      setAuthRequired(false);
      setError(null);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setAuthRequired(true);
        setError(null);
      } else {
        setError("Could not load your adverts right now.");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const cached = getCached<AdvertItem[]>(CACHE_KEY);
      if (active && cached) {
        setAdverts(cached);
        setLoading(false);
      }
      if (active) {
        await loadAdverts(true);
      }
    })();
    return () => {
      active = false;
    };
  }, [loadAdverts]);

  return (
    <PhaseGate minPhase={15} title="My Adverts Paused">
      <MobileShell
        surface="white"
        fixedLayout
        bleedTop
        bleedBottom
        enableSwipeBack
        swipeBackHref="/gallery/advertise"
      >
        <PageTopBar title="My adverts" backHref="/gallery/advertise" showHome />

        <PullToRefresh
          onRefresh={() => loadAdverts(true)}
          scrollKey="gallery:adverts:mine"
          className="px-6 pb-8 pt-3"
        >
          <FadeUp className="space-y-3">
            {loading && adverts.length === 0 ? (
              <>
                <div className="h-[84px] animate-pulse rounded-[18px] bg-[#f4f6fb]" />
                <div className="h-[84px] animate-pulse rounded-[18px] bg-[#f4f6fb]" />
                <div className="h-[84px] animate-pulse rounded-[18px] bg-[#f4f6fb]" />
              </>
            ) : authRequired ? (
              <div className="rounded-[18px] bg-[#f4f6fb] p-6 text-center">
                <p className="text-[14px] font-bold text-[#111111]">
                  Sign in to view your adverts
                </p>
                <Link
                  href="/login"
                  onClick={() => triggerHaptic(6)}
                  className="native-press mt-4 inline-flex h-[44px] items-center justify-center rounded-[14px] bg-[#0a47c2] px-6 text-[13px] font-bold text-white"
                >
                  Sign in
                </Link>
              </div>
            ) : error && adverts.length === 0 ? (
              <div className="rounded-[18px] bg-[#f4f6fb] p-5 text-center">
                <p className="text-[13px] font-medium text-[#5b6472]">
                  {error}
                </p>
                <button
                  type="button"
                  onClick={() => void loadAdverts(true)}
                  className="native-press mt-3 cursor-pointer rounded-[12px] bg-[#0a47c2] px-4 py-2 text-[12px] font-bold text-white"
                >
                  Try again
                </button>
              </div>
            ) : adverts.length === 0 ? (
              <div className="rounded-[18px] bg-[#f4f6fb] p-6 text-center">
                <p className="text-[14px] font-bold text-[#111111]">
                  No adverts yet
                </p>
                <p className="mt-1 text-[12px] text-[#5b6472]">
                  Create your first advert to reach members across the academy.
                </p>
              </div>
            ) : (
              adverts.map((advert) => {
                const badge = getStatusBadge(advert.status);
                return (
                  <div
                    key={advert.id}
                    className="flex h-[84px] items-center justify-between gap-3 rounded-[18px] bg-[#f4f6fb] px-4"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[14px] font-bold text-[#111111]">
                        {advert.title}
                      </p>
                      <p className="mt-1 truncate text-[11px] font-normal text-[#5b6472]">
                        {advert.placementLabel}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "flex h-[28px] w-[86px] shrink-0 items-center justify-center rounded-[14px] text-[11px] font-bold",
                        badge.className
                      )}
                    >
                      {badge.label}
                    </span>
                  </div>
                );
              })
            )}
          </FadeUp>
        </PullToRefresh>

        <div className="native-chrome pwa-safe-bottom z-30 shrink-0 bg-white px-6 pb-2 pt-3">
          <Link
            href="/gallery/advertise/new"
            onClick={() => triggerHaptic(8)}
            className="native-press flex h-[56px] w-full items-center justify-center rounded-[16px] bg-[#0a47c2] text-[15px] font-bold text-white"
          >
            Create new advert
          </Link>
        </div>
      </MobileShell>
    </PhaseGate>
  );
}

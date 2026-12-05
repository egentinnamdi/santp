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
  formatAdvertNaira,
  galleryApi,
  type AdvertPlacementItem,
} from "@/lib/api-gallery";
import { getCached, setCached } from "@/lib/client-cache";
import { GallerySegmentedTabs } from "../_components/gallery-segmented-tabs";

const CACHE_KEY = "gallery:placements";

export default function AdvertisePage() {
  const [placements, setPlacements] = useState<AdvertPlacementItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadPlacements = useCallback(async (force = false) => {
    if (!force) {
      const cached = getCached<AdvertPlacementItem[]>(CACHE_KEY);
      if (cached && cached.length > 0) {
        setPlacements(cached);
        setLoading(false);
      }
    }
    try {
      const res = await galleryApi.listPlacements();
      setPlacements(res.placements);
      setCached(CACHE_KEY, res.placements);
      setError(null);
    } catch {
      setError("Could not load advert packages right now.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const cached = getCached<AdvertPlacementItem[]>(CACHE_KEY);
      if (active && cached && cached.length > 0) {
        setPlacements(cached);
        setLoading(false);
      }
      if (active) {
        await loadPlacements(true);
      }
    })();
    return () => {
      active = false;
    };
  }, [loadPlacements]);

  return (
    <PhaseGate minPhase={15} title="Adverts Paused">
      <MobileShell
        surface="white"
        fixedLayout
        bleedTop
        bleedBottom
        enableSwipeBack
        swipeBackHref="/gallery"
      >
        <PageTopBar title="Advertise" backHref="/gallery" showHome />

        <div className="shrink-0 bg-white px-6 pb-3 pt-1">
          <GallerySegmentedTabs active="adverts" />
        </div>

        <PullToRefresh
          onRefresh={() => loadPlacements(true)}
          scrollKey="gallery:advertise"
          className="px-6 pb-6 pt-3"
        >
          <FadeUp>
            <h2 className="text-[22px] font-extrabold leading-tight text-[#071a52]">
              Reach every member.
            </h2>

            {loading && placements.length === 0 ? (
              <div className="mt-4 space-y-3">
                <div className="h-[100px] animate-pulse rounded-[18px] bg-[#f4f6fb]" />
                <div className="h-[100px] animate-pulse rounded-[18px] bg-[#f4f6fb]" />
                <div className="h-[100px] animate-pulse rounded-[18px] bg-[#f4f6fb]" />
              </div>
            ) : error && placements.length === 0 ? (
              <div className="mt-4 rounded-[18px] bg-[#f4f6fb] p-5 text-center">
                <p className="text-[13px] font-medium text-[#5b6472]">
                  {error}
                </p>
                <button
                  type="button"
                  onClick={() => void loadPlacements(true)}
                  className="native-press mt-3 cursor-pointer rounded-[12px] bg-[#0a47c2] px-4 py-2 text-[12px] font-bold text-white"
                >
                  Try again
                </button>
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {placements.map((placement) => (
                  <Link
                    key={placement.id}
                    href={`/gallery/advertise/new?placement=${encodeURIComponent(placement.slug)}`}
                    onClick={() => triggerHaptic(6)}
                    className="native-press flex min-h-[100px] items-stretch justify-between gap-3 rounded-[18px] bg-[#f4f6fb] px-[18px] py-[20px]"
                  >
                    <div className="min-w-0">
                      <p className="text-[15px] font-bold leading-snug text-[#111111]">
                        {placement.label}
                      </p>
                      <p className="mt-1.5 text-[11px] font-normal text-[#5b6472]">
                        {placement.description}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end justify-between">
                      <span className="text-[15px] font-extrabold text-[#0a47c2]">
                        {formatAdvertNaira(placement.amountKobo)}
                      </span>
                      <span className="text-[11px] font-bold text-[#ff7a00]">
                        Choose
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}

            <p className="mt-4 text-[11px] font-normal text-[#5b6472]">
              Sample prices
            </p>
          </FadeUp>
        </PullToRefresh>

        <div className="native-chrome pwa-safe-bottom z-30 shrink-0 bg-white px-6 pb-2 pt-3">
          <Link
            href="/gallery/advertise/mine"
            onClick={() => triggerHaptic(8)}
            className="native-press flex h-[56px] w-full items-center justify-center rounded-[16px] bg-[#071a52] text-[15px] font-bold text-white"
          >
            My adverts
          </Link>
        </div>
      </MobileShell>
    </PhaseGate>
  );
}

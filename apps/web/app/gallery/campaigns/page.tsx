"use client";

import Image from "next/image";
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
import { galleryApi, type CampaignItem } from "@/lib/api-gallery";
import { getCached, setCached } from "@/lib/client-cache";
import { GallerySegmentedTabs } from "../_components/gallery-segmented-tabs";

const CACHE_KEY = "gallery:campaigns";

export default function CampaignsPage() {
  const [campaigns, setCampaigns] = useState<CampaignItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadCampaigns = useCallback(async (force = false) => {
    if (!force) {
      const cached = getCached<CampaignItem[]>(CACHE_KEY);
      if (cached && cached.length > 0) {
        setCampaigns(cached);
        setLoading(false);
      }
    }
    try {
      const res = await galleryApi.listCampaigns();
      setCampaigns(res.campaigns);
      setCached(CACHE_KEY, res.campaigns);
      setError(null);
    } catch {
      setError("Could not load campaigns right now.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const cached = getCached<CampaignItem[]>(CACHE_KEY);
      if (active && cached && cached.length > 0) {
        setCampaigns(cached);
        setLoading(false);
      }
      if (active) {
        await loadCampaigns(true);
      }
    })();
    return () => {
      active = false;
    };
  }, [loadCampaigns]);

  return (
    <PhaseGate minPhase={15} title="Campaigns Paused">
      <MobileShell
        surface="white"
        fixedLayout
        bleedTop
        bleedBottom
        enableSwipeBack
        swipeBackHref="/gallery"
      >
        <PageTopBar title="Campaigns" backHref="/gallery" showHome />

        <div className="shrink-0 bg-white px-6 pb-3 pt-1">
          <GallerySegmentedTabs active="campaigns" />
        </div>

        <PullToRefresh
          onRefresh={() => loadCampaigns(true)}
          scrollKey="gallery:campaigns"
          className="px-6 pb-6 pt-3"
        >
          <FadeUp className="space-y-3.5">
            {loading && campaigns.length === 0 ? (
              <>
                <div className="h-[250px] animate-pulse rounded-[20px] bg-[#f4f6fb]" />
                <div className="h-[250px] animate-pulse rounded-[20px] bg-[#f4f6fb]" />
              </>
            ) : error && campaigns.length === 0 ? (
              <div className="rounded-[20px] bg-[#f4f6fb] p-5 text-center">
                <p className="text-[13px] font-medium text-[#5b6472]">
                  {error}
                </p>
                <button
                  type="button"
                  onClick={() => void loadCampaigns(true)}
                  className="native-press mt-3 cursor-pointer rounded-[12px] bg-[#0a47c2] px-4 py-2 text-[12px] font-bold text-white"
                >
                  Try again
                </button>
              </div>
            ) : (
              campaigns.map((campaign) => {
                const progressPercent = Math.min(
                  100,
                  Math.round(
                    (campaign.supportersCount /
                      Math.max(1, campaign.goalCount)) *
                      100
                  )
                );

                return (
                  <Link
                    key={campaign.id}
                    href={`/gallery/campaigns/${encodeURIComponent(campaign.slug)}`}
                    onClick={() => triggerHaptic(6)}
                    className="native-press block overflow-hidden rounded-[20px] bg-[#f4f6fb]"
                  >
                    <div className="relative h-[150px] w-full bg-[#e6e9f0]">
                      <Image
                        src={campaign.imageUrl}
                        alt={campaign.title}
                        fill
                        unoptimized
                        className="object-cover"
                      />
                    </div>
                    <div className="px-4 pb-[22px] pt-[14px]">
                      <h2 className="text-[15px] font-bold leading-snug text-[#111111]">
                        {campaign.title}
                      </h2>
                      <p className="mt-1 text-[11px] font-normal text-[#5b6472]">
                        {campaign.supportersCount} supporters
                      </p>
                      <div className="mt-[18px] h-[8px] w-full overflow-hidden rounded-[4px] bg-[#e6e9f0]">
                        <div
                          className="h-full rounded-[4px] bg-[#ff7a00] transition-all duration-300"
                          style={{ width: `${progressPercent}%` }}
                        />
                      </div>
                    </div>
                  </Link>
                );
              })
            )}
          </FadeUp>
        </PullToRefresh>

        <div className="native-chrome pwa-safe-bottom z-30 shrink-0 bg-white px-6 pb-2 pt-3">
          <Link
            href="/gallery/advertise/new?placement=campaign-boost"
            onClick={() => triggerHaptic(8)}
            className="native-press flex h-[56px] w-full items-center justify-center rounded-[16px] bg-[#0a47c2] text-[15px] font-bold text-white"
          >
            Boost your own campaign
          </Link>
        </div>
      </MobileShell>
    </PhaseGate>
  );
}

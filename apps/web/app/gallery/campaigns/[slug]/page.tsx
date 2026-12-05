"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import { FadeUp } from "@/components/motion/primitives";
import { triggerHaptic } from "@/components/navigation/page-top-bar";
import { PhaseGate } from "@/components/providers/phase-provider";
import {
  ApiError,
  galleryApi,
  type CampaignItem,
} from "@/lib/api-gallery";
import {
  getCached,
  invalidateCache,
  setCached,
} from "@/lib/client-cache";
import { cn } from "@/lib/utils";

export default function CampaignDetailPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const slug = typeof params?.slug === "string" ? params.slug : "";

  const [campaign, setCampaign] = useState<CampaignItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [toggling, setToggling] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadCampaign = useCallback(async () => {
    if (!slug) return;
    const cacheKey = `gallery:campaign:${slug}`;
    try {
      const res = await galleryApi.getCampaign(slug);
      setCampaign(res.campaign);
      setCached(cacheKey, res.campaign);
      setError(null);
    } catch {
      setError("Campaign not found.");
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    const cacheKey = `gallery:campaign:${slug}`;

    (async () => {
      const cached = getCached<CampaignItem>(cacheKey);
      if (active && cached) {
        setCampaign(cached);
        setLoading(false);
      }
      if (active) {
        await loadCampaign();
      }
    })();

    return () => {
      active = false;
    };
  }, [slug, loadCampaign]);

  const handleSupport = async () => {
    if (!campaign || toggling) return;
    triggerHaptic(10);
    setToggling(true);
    setError(null);

    try {
      const res = await galleryApi.toggleCampaignSupport(campaign.slug);
      setCampaign(res.campaign);
      setCached(`gallery:campaign:${campaign.slug}`, res.campaign);
      invalidateCache("gallery:campaigns");
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setError("Please sign in to support this campaign.");
        window.setTimeout(() => router.push("/login"), 1100);
      } else {
        setError(
          err instanceof ApiError
            ? err.message
            : "Could not update support right now."
        );
      }
    } finally {
      setToggling(false);
    }
  };

  const progressPercent = campaign
    ? Math.min(
        100,
        Math.round(
          (campaign.supportersCount / Math.max(1, campaign.goalCount)) * 100
        )
      )
    : 0;

  return (
    <PhaseGate minPhase={15} title="Campaigns Paused">
      <MobileShell
        surface="white"
        fixedLayout
        bleedTop
        bleedBottom
        enableSwipeBack
        swipeBackHref="/gallery/campaigns"
      >
        {/* Top Hero Image with Floating Back & Home buttons matching Figma 87 & 87b */}
        <div className="relative h-[340px] w-full shrink-0 overflow-hidden bg-[#071a52]">
          {campaign ? (
            <Image
              src={campaign.imageUrl}
              alt={campaign.title}
              fill
              unoptimized
              priority
              className="object-cover"
            />
          ) : (
            <div className="size-full animate-pulse bg-[#071a52]/80" />
          )}

          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[rgba(7,26,82,0)] from-[35%] to-[rgba(7,26,82,0.95)]"
          />

          <header className="pwa-safe-top absolute inset-x-0 top-0 z-20 flex items-center justify-between px-6">
            <Link
              href="/gallery/campaigns"
              aria-label="Back to campaigns"
              onClick={() => triggerHaptic(6)}
              className="native-press flex size-[44px] shrink-0 items-center justify-center rounded-[22px] border border-[#e6e9f0] bg-white"
            >
              <Image
                src="/assets/gallery/icon-back.svg"
                alt=""
                width={24}
                height={24}
                unoptimized
                className="size-[24px]"
              />
            </Link>

            <Link
              href="/home"
              aria-label="Home"
              onClick={() => triggerHaptic(6)}
              className="native-press flex size-[44px] shrink-0 items-center justify-center rounded-[22px] border border-[#e6e9f0] bg-white"
            >
              <Image
                src="/assets/gallery/icon-home.svg"
                alt=""
                width={20}
                height={20}
                unoptimized
                className="size-[20px]"
              />
            </Link>
          </header>

          {campaign && (
            <h1 className="absolute bottom-[16px] left-6 right-6 z-10 text-[22px] font-extrabold leading-tight text-white">
              {campaign.title}
            </h1>
          )}
        </div>

        {/* Content body */}
        <div className="native-scroll min-h-0 flex-1 px-6 pb-8 pt-6">
          {loading && !campaign ? (
            <div className="space-y-4">
              <div className="h-4 w-3/4 animate-pulse rounded bg-[#f4f6fb]" />
              <div className="h-[106px] animate-pulse rounded-[18px] bg-[#f4f6fb]" />
            </div>
          ) : campaign ? (
            <FadeUp>
              <p className="text-[13px] font-normal leading-[1.45] text-[#5b6472]">
                {campaign.description}
              </p>

              {/* Progress card: #f4f6fb before support (87), #eaf0fd after support (87b) */}
              <div
                className={cn(
                  "mt-6 rounded-[18px] px-[18px] py-[18px] transition-colors duration-300",
                  campaign.isSupported ? "bg-[#eaf0fd]" : "bg-[#f4f6fb]"
                )}
              >
                <p className="text-[18px] font-extrabold text-[#071a52]">
                  {campaign.supportersCount} supporters
                </p>
                <p className="mt-1 text-[12px] font-normal text-[#5b6472]">
                  Goal: {campaign.goalCount} · {campaign.goalNote}
                </p>
                <div className="mt-[18px] h-[8px] w-full overflow-hidden rounded-[4px] bg-[#e6e9f0]">
                  <div
                    className="h-full rounded-[4px] bg-[#ff7a00] transition-all duration-300"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>

              {error && (
                <p className="mt-4 rounded-[12px] bg-[#fdecec] px-3.5 py-2.5 text-[12px] font-semibold text-[#b42318]">
                  {error}
                </p>
              )}
            </FadeUp>
          ) : (
            <div className="rounded-[18px] bg-[#f4f6fb] p-5 text-center">
              <p className="text-[13px] font-medium text-[#5b6472]">
                {error ?? "Campaign not found."}
              </p>
            </div>
          )}
        </div>

        {/* Fixed bottom action dock matching Figma 87 & 87b */}
        <div className="native-chrome pwa-safe-bottom z-30 shrink-0 bg-white px-6 pb-2 pt-3">
          {campaign?.isSupported ? (
            <Link
              href="/gallery/campaigns"
              onClick={() => triggerHaptic(8)}
              className="native-press flex h-[56px] w-full items-center justify-center rounded-[16px] bg-[#0a47c2] text-[15px] font-bold text-white"
            >
              You support this · See others
            </Link>
          ) : (
            <button
              type="button"
              disabled={!campaign || toggling}
              onClick={() => void handleSupport()}
              className="native-press flex h-[56px] w-full cursor-pointer items-center justify-center rounded-[16px] bg-[#ff7a00] text-[15px] font-bold text-[#111111] disabled:opacity-60"
            >
              {toggling ? "Supporting..." : "Support campaign"}
            </button>
          )}
        </div>
      </MobileShell>
    </PhaseGate>
  );
}

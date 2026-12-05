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
import {
  healthSportsApi,
  type HealthSportsOverviewData,
} from "@/lib/api-health-sports";
import { getCached, setCached } from "@/lib/client-cache";

function HealthSportsHubContent() {
  const [overview, setOverview] = useState<HealthSportsOverviewData | null>(
    null
  );

  const loadOverview = useCallback(async (isPull = false) => {
    try {
      const res = await healthSportsApi.getOverview();
      setOverview(res.data);
      setCached("health-sports:overview", res.data);
      if (isPull) triggerHaptic(6);
    } catch {
      // Preserve rendered hub cards if network fails transiently
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const cached = getCached<HealthSportsOverviewData>(
        "health-sports:overview"
      );
      if (active && cached) {
        setOverview(cached);
      }
      if (active) {
        await loadOverview(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [loadOverview]);

  const challengeImage =
    overview?.activeChallenge?.heroImageUrl ||
    "/assets/health-sports/photo-athletics.png";
  const outreachImage =
    overview?.outreach?.heroImageUrl ||
    "/assets/health-sports/photo-outreach.png";

  return (
    <MobileShell
      surface="white"
      fixedLayout
      bleedTop
      bleedBottom
      enableSwipeBack
      swipeBackHref="/home"
    >
      <PageTopBar title="Health & sports" backHref="/home" showHome />

      <PullToRefresh
        onRefresh={() => loadOverview(true)}
        scrollKey="health-sports-hub"
        className="px-6 pb-6 pt-3"
      >
        {/* Headline */}
        <FadeUp>
          <h2 className="text-[28px] font-extrabold leading-[1.2] text-[#071a52]">
            Stay sharp,
            <br />
            stay well.
          </h2>
        </FadeUp>

        {/* Featured Card: Sports teams */}
        <FadeUp delay={0.04}>
          <Link
            href="/health-sports/teams"
            onClick={() => triggerHaptic(6)}
            className="native-press relative mt-[22px] block h-[220px] w-full overflow-hidden rounded-[20px]"
          >
            <Image
              src="/assets/health-sports/photo-football.png"
              alt="Sports teams"
              fill
              unoptimized
              priority
              className="object-cover"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-[20px] bg-gradient-to-b from-[rgba(7,26,82,0)] from-[35%] to-[rgba(7,26,82,0.95)]"
            />
            <div className="absolute inset-x-[18px] bottom-[18px]">
              <p className="text-[20px] font-extrabold leading-normal text-white">
                Sports teams
              </p>
              <p className="mt-[2px] text-[12px] font-normal leading-normal text-white">
                Football, basketball and athletics
              </p>
            </div>
          </Link>
        </FadeUp>

        {/* Two Side-by-Side Cards: Fitness & Health outreach */}
        <FadeUp delay={0.08}>
          <div className="mt-[14px] grid grid-cols-2 gap-[12px]">
            <Link
              href="/health-sports/challenge"
              onClick={() => triggerHaptic(6)}
              className="native-press block h-[200px] overflow-hidden rounded-[18px] bg-[#f4f6fb]"
            >
              <div className="relative h-[124px] w-full overflow-hidden">
                <Image
                  src={challengeImage}
                  alt="Fitness"
                  fill
                  unoptimized
                  className="object-cover object-top"
                />
              </div>
              <div className="px-[12px] pt-[12px]">
                <p className="truncate text-[14px] font-bold leading-normal text-[#111111]">
                  Fitness
                </p>
                <p className="mt-[4px] truncate text-[11px] font-normal leading-normal text-[#5b6472]">
                  30-day challenge
                </p>
              </div>
            </Link>

            <Link
              href="/health-sports/outreach"
              onClick={() => triggerHaptic(6)}
              className="native-press block h-[200px] overflow-hidden rounded-[18px] bg-[#f4f6fb]"
            >
              <div className="relative h-[124px] w-full overflow-hidden">
                <Image
                  src={outreachImage}
                  alt="Health outreach"
                  fill
                  unoptimized
                  className="object-cover"
                />
              </div>
              <div className="px-[12px] pt-[12px]">
                <p className="truncate text-[14px] font-bold leading-normal text-[#111111]">
                  Health outreach
                </p>
                <p className="mt-[4px] truncate text-[11px] font-normal leading-normal text-[#5b6472]">
                  Free basic checks
                </p>
              </div>
            </Link>
          </div>
        </FadeUp>
      </PullToRefresh>

      {/* Bottom Sticky Button: See match fixtures */}
      <div className="pwa-safe-bottom shrink-0 bg-white/95 px-6 pb-5 pt-3 backdrop-blur-md">
        <Link
          href="/health-sports/fixtures"
          onClick={() => triggerHaptic(6)}
          className="native-press flex h-[56px] w-full items-center justify-center rounded-[16px] bg-[#071a52] text-[15px] font-bold text-white"
        >
          See match fixtures
        </Link>
      </div>
    </MobileShell>
  );
}

export default function HealthSportsPage() {
  return (
    <PhaseGate minPhase={13} title="Health & sports Paused">
      <HealthSportsHubContent />
    </PhaseGate>
  );
}

"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import { FadeUp } from "@/components/motion/primitives";
import { PullToRefresh } from "@/components/native/pull-to-refresh";
import { triggerHaptic } from "@/components/navigation/page-top-bar";
import { PhaseGate } from "@/components/providers/phase-provider";
import {
  entertainmentApi,
  type EntertainmentOverviewData,
} from "@/lib/api-entertainment";
import { getCached, setCached } from "@/lib/client-cache";

const CACHE_KEY = "entertainment:overview";

const FALLBACK_FEATURED = {
  slug: "talent-night",
  title: "Talent Night",
  shortDateLabel: "Sat, 19 Dec",
  coverImageUrl: "/assets/entertainment/talent-night.png",
};

export default function EntertainmentHubPage() {
  const [overview, setOverview] = useState<EntertainmentOverviewData | null>(
    null
  );

  const loadOverview = useCallback(async () => {
    try {
      const res = await entertainmentApi.getOverview();
      const data: EntertainmentOverviewData = {
        featuredEvent: res.featuredEvent,
        eventsCount: res.eventsCount,
        activeQuiz: res.activeQuiz,
        mediaCount: res.mediaCount,
        myTicketsCount: res.myTicketsCount,
      };
      setOverview(data);
      setCached(CACHE_KEY, data);
    } catch {
      // Keep cached or fallback display cleanly
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const cached = getCached<EntertainmentOverviewData>(CACHE_KEY);
      if (cached && active) {
        setOverview(cached);
      }
      await loadOverview();
    })();
    return () => {
      active = false;
    };
  }, [loadOverview]);

  const featured = overview?.featuredEvent ?? FALLBACK_FEATURED;
  const quizTitle = overview?.activeQuiz?.title ?? "Campus quiz";
  const quizSubtitle = overview?.activeQuiz?.subtitle ?? "Play and win";

  return (
    <PhaseGate minPhase={14} title="Entertainment">
      <MobileShell
        surface="navy"
        fixedLayout
        bleedTop
        bleedBottom
        enableSwipeBack
        swipeBackHref="/home"
      >
        <header className="native-chrome pwa-safe-top z-30 flex shrink-0 items-center justify-between bg-[#071a52] px-6 pb-3">
          <Link
            href="/home"
            aria-label="Go back"
            onClick={() => triggerHaptic(6)}
            className="native-press flex size-[44px] shrink-0 items-center justify-center rounded-[22px] border border-[#e6e9f0] bg-white"
          >
            <Image
              src="/assets/entertainment/icon-back.svg"
              alt=""
              width={24}
              height={24}
              unoptimized
              className="size-[24px]"
            />
          </Link>

          <h1 className="truncate px-3 text-center text-[16px] font-bold text-white">
            Entertainment
          </h1>

          <Link
            href="/home"
            aria-label="Home"
            onClick={() => triggerHaptic(6)}
            className="native-press flex size-[44px] shrink-0 items-center justify-center rounded-[22px] border border-[#e6e9f0] bg-white"
          >
            <Image
              src="/assets/entertainment/icon-home.svg"
              alt=""
              width={20}
              height={20}
              unoptimized
              className="size-[20px]"
            />
          </Link>
        </header>

        <PullToRefresh
          onRefresh={loadOverview}
          scrollKey="entertainment:hub"
          topBgClass="bg-[#071a52]"
          spinnerTone="light"
          className="px-6 pb-6"
        >
          <FadeUp>
            <h2 className="mt-4 text-[28px] font-extrabold leading-[1.2] tracking-[-0.015em] text-white">
              Unwind with
              <br />
              your people.
            </h2>
          </FadeUp>

          <FadeUp delay={0.05} className="mt-6">
            <Link
              href={`/entertainment/events/${encodeURIComponent(featured.slug)}`}
              onClick={() => triggerHaptic(8)}
              className="native-press relative block h-[250px] w-full overflow-hidden rounded-[22px]"
            >
              <Image
                src={featured.coverImageUrl}
                alt={featured.title}
                fill
                unoptimized
                priority
                className="object-cover"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0"
                style={{
                  backgroundImage:
                    "linear-gradient(180deg, rgba(7, 26, 82, 0) 0%, rgba(7, 26, 82, 0) 45%, rgba(7, 26, 82, 0.95) 100%)",
                }}
              />
              <span className="absolute left-[18px] top-[18px] inline-flex h-[26px] items-center rounded-[13px] bg-[#ff7a00] px-[15px] text-[11px] font-bold tracking-[0.02em] text-[#111111]">
                FEATURED
              </span>
              <div className="absolute inset-x-[18px] bottom-[18px]">
                <p className="text-[22px] font-extrabold leading-[1.2] text-white">
                  {featured.title}
                </p>
                <p className="mt-1 text-[12px] font-normal text-white/95">
                  {featured.shortDateLabel} · See all events
                </p>
              </div>
            </Link>
          </FadeUp>

          <FadeUp delay={0.1} className="mt-[14px] grid grid-cols-2 gap-[12px]">
            <Link
              href="/entertainment/quiz"
              onClick={() => triggerHaptic(8)}
              className="native-press relative block h-[200px] w-full overflow-hidden rounded-[18px]"
            >
              <Image
                src="/assets/entertainment/games-evening.png"
                alt={quizTitle}
                fill
                unoptimized
                className="object-cover"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0"
                style={{
                  backgroundImage:
                    "linear-gradient(180deg, rgba(7, 26, 82, 0) 0%, rgba(7, 26, 82, 0) 45%, rgba(7, 26, 82, 0.95) 100%)",
                }}
              />
              <div className="absolute inset-x-[14px] bottom-[16px]">
                <p className="text-[15px] font-bold leading-snug text-white">
                  {quizTitle}
                </p>
                <p className="mt-0.5 text-[11px] font-normal text-white/95">
                  {quizSubtitle}
                </p>
              </div>
            </Link>

            <Link
              href="/entertainment/media"
              onClick={() => triggerHaptic(8)}
              className="native-press relative block h-[200px] w-full overflow-hidden rounded-[18px]"
            >
              <Image
                src="/assets/entertainment/campus-mix.png"
                alt="Music & media"
                fill
                unoptimized
                className="object-cover"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0"
                style={{
                  backgroundImage:
                    "linear-gradient(180deg, rgba(7, 26, 82, 0) 0%, rgba(7, 26, 82, 0) 45%, rgba(7, 26, 82, 0.95) 100%)",
                }}
              />
              <div className="absolute inset-x-[14px] bottom-[16px]">
                <p className="text-[15px] font-bold leading-snug text-white">
                  Music &amp; media
                </p>
                <p className="mt-0.5 text-[11px] font-normal text-white/95">
                  Listen in
                </p>
              </div>
            </Link>
          </FadeUp>
        </PullToRefresh>

        <div className="pwa-safe-bottom shrink-0 bg-[#071a52] px-6 pt-3 pb-6">
          <Link
            href="/entertainment/events"
            onClick={() => triggerHaptic(8)}
            className="native-press flex h-[56px] w-full items-center justify-center rounded-[16px] bg-[#ff7a00] text-[15px] font-bold text-[#111111]"
          >
            Browse all events
          </Link>
        </div>
      </MobileShell>
    </PhaseGate>
  );
}

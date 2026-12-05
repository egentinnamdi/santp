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
import { healthSportsApi, type FixtureItem } from "@/lib/api-health-sports";
import { getCached, setCached } from "@/lib/client-cache";

function FixturesContent() {
  const [fixtures, setFixtures] = useState<FixtureItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadFixtures = useCallback(async (isPull = false) => {
    try {
      setErrorMessage(null);
      const res = await healthSportsApi.listFixtures();
      setFixtures(res.fixtures);
      setCached("health-sports:fixtures", res.fixtures);
      if (isPull) triggerHaptic(6);
    } catch {
      setErrorMessage("Could not load fixtures right now.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const cached = getCached<FixtureItem[]>("health-sports:fixtures");
      if (active && cached) {
        setFixtures(cached);
        setLoading(false);
      }
      if (active) {
        await loadFixtures(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [loadFixtures]);

  return (
    <MobileShell
      surface="white"
      fixedLayout
      bleedTop
      bleedBottom
      enableSwipeBack
      swipeBackHref="/health-sports"
    >
      <PageTopBar title="Fixtures" backHref="/health-sports" showHome />

      <PullToRefresh
        onRefresh={() => loadFixtures(true)}
        scrollKey="health-sports-fixtures"
        className="px-6 pb-6 pt-4"
      >
        <FadeUp>
          <h2 className="text-[26px] font-extrabold leading-normal text-[#071a52]">
            This month.
          </h2>
        </FadeUp>

        {errorMessage && (
          <p className="mt-4 rounded-[14px] bg-[#fff1e3] px-4 py-3 text-[12px] font-semibold text-[#7a3b00]">
            {errorMessage}
          </p>
        )}

        {loading && fixtures.length === 0 ? (
          <div className="mt-[22px] space-y-[12px]">
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className="h-[88px] animate-pulse rounded-[18px] bg-[#f4f6fb]"
              />
            ))}
          </div>
        ) : (
          <div className="mt-[22px] space-y-[12px]">
            {fixtures.map((fixture, index) => {
              const targetHref = fixture.teamSlug
                ? `/health-sports/teams/${encodeURIComponent(fixture.teamSlug)}`
                : "/health-sports/teams";

              return (
                <FadeUp key={fixture.id} delay={index * 0.04}>
                  <Link
                    href={targetHref}
                    onClick={() => triggerHaptic(6)}
                    className="native-press flex h-[88px] items-center gap-[14px] overflow-hidden rounded-[18px] bg-[#f4f6fb] p-[12px]"
                  >
                    <div
                      className="flex size-[64px] shrink-0 flex-col items-center justify-center rounded-[14px]"
                      style={{
                        backgroundColor: fixture.badgeBg,
                        color: fixture.badgeTextColor,
                      }}
                    >
                      <span className="text-[22px] font-extrabold leading-none">
                        {fixture.dayNumber}
                      </span>
                      <span className="mt-[4px] text-[11px] font-bold uppercase leading-none">
                        {fixture.monthShort}
                      </span>
                    </div>

                    <div className="min-w-0 flex-1 pr-2">
                      <p className="truncate text-[13px] font-bold leading-normal text-[#111111]">
                        {fixture.title}
                      </p>
                      <p className="mt-[4px] truncate text-[11px] font-normal leading-normal text-[#5b6472]">
                        {fixture.metaLabel}
                      </p>
                    </div>
                  </Link>
                </FadeUp>
              );
            })}
          </div>
        )}

        <FadeUp delay={0.14}>
          <p className="mt-[20px] text-[11px] font-normal leading-normal text-[#5b6472]">
            Sample fixtures
          </p>
        </FadeUp>
      </PullToRefresh>

      {/* Bottom Sticky Button: View teams */}
      <div className="pwa-safe-bottom shrink-0 bg-white/95 px-6 pb-5 pt-3 backdrop-blur-md">
        <Link
          href="/health-sports/teams"
          onClick={() => triggerHaptic(6)}
          className="native-press flex h-[56px] w-full items-center justify-center rounded-[16px] bg-[#0a47c2] text-[15px] font-bold text-white"
        >
          View teams
        </Link>
      </div>
    </MobileShell>
  );
}

export default function FixturesPage() {
  return (
    <PhaseGate minPhase={13} title="Fixtures Paused">
      <FixturesContent />
    </PhaseGate>
  );
}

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
  type SportsTeamItem,
} from "@/lib/api-health-sports";
import { getCached, setCached } from "@/lib/client-cache";

function SportsTeamsContent() {
  const [teams, setTeams] = useState<SportsTeamItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadTeams = useCallback(async (isPull = false) => {
    try {
      setErrorMessage(null);
      const res = await healthSportsApi.listTeams();
      setTeams(res.teams);
      setCached("health-sports:teams", res.teams);
      if (isPull) triggerHaptic(6);
    } catch {
      setErrorMessage("Could not load teams right now.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const cached = getCached<SportsTeamItem[]>("health-sports:teams");
      if (active && cached) {
        setTeams(cached);
        setLoading(false);
      }
      if (active) {
        await loadTeams(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [loadTeams]);

  return (
    <MobileShell
      surface="white"
      fixedLayout
      bleedTop
      bleedBottom
      enableSwipeBack
      swipeBackHref="/health-sports"
    >
      <PageTopBar title="Teams" backHref="/health-sports" showHome />

      <PullToRefresh
        onRefresh={() => loadTeams(true)}
        scrollKey="health-sports-teams"
        className="px-6 pb-6 pt-4"
      >
        <FadeUp>
          <h2 className="text-[26px] font-extrabold leading-normal text-[#071a52]">
            Pick your game.
          </h2>
        </FadeUp>

        {errorMessage && (
          <p className="mt-4 rounded-[14px] bg-[#fff1e3] px-4 py-3 text-[12px] font-semibold text-[#7a3b00]">
            {errorMessage}
          </p>
        )}

        {loading && teams.length === 0 ? (
          <div className="mt-[22px] space-y-[14px]">
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className="h-[112px] animate-pulse rounded-[18px] bg-[#f4f6fb]"
              />
            ))}
          </div>
        ) : (
          <div className="mt-[22px] space-y-[14px]">
            {teams.map((team, index) => (
              <FadeUp key={team.id} delay={index * 0.04}>
                <Link
                  href={`/health-sports/teams/${encodeURIComponent(team.slug)}`}
                  onClick={() => triggerHaptic(6)}
                  className="native-press flex h-[112px] items-center gap-[16px] overflow-hidden rounded-[18px] bg-[#f4f6fb] p-[10px]"
                >
                  <div className="relative size-[92px] shrink-0 overflow-hidden rounded-[14px]">
                    <Image
                      src={team.imageUrl}
                      alt={team.name}
                      fill
                      unoptimized
                      className="object-cover"
                    />
                  </div>

                  <div className="min-w-0 flex-1 pr-2">
                    <p className="truncate text-[16px] font-bold leading-normal text-[#111111]">
                      {team.name}
                    </p>
                    <p className="mt-[4px] truncate text-[11px] font-normal leading-normal text-[#5b6472]">
                      {team.scheduleLabel}
                    </p>
                    <p className="mt-[8px] text-[11px] font-bold leading-normal text-[#0a47c2]">
                      View team
                    </p>
                  </div>
                </Link>
              </FadeUp>
            ))}
          </div>
        )}
      </PullToRefresh>

      {/* Bottom Sticky Button: See match fixtures */}
      <div className="pwa-safe-bottom shrink-0 bg-white/95 px-6 pb-5 pt-3 backdrop-blur-md">
        <Link
          href="/health-sports/fixtures"
          onClick={() => triggerHaptic(6)}
          className="native-press flex h-[56px] w-full items-center justify-center rounded-[16px] bg-[#0a47c2] text-[15px] font-bold text-white"
        >
          See match fixtures
        </Link>
      </div>
    </MobileShell>
  );
}

export default function SportsTeamsPage() {
  return (
    <PhaseGate minPhase={13} title="Teams Paused">
      <SportsTeamsContent />
    </PhaseGate>
  );
}

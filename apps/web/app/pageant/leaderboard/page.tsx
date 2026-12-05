"use client";

import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import { FadeUp } from "@/components/motion/primitives";
import { PullToRefresh } from "@/components/native/pull-to-refresh";
import { PageTopBar, triggerHaptic } from "@/components/navigation/page-top-bar";
import { PhaseGate } from "@/components/providers/phase-provider";
import {
  formatVotesCount,
  pageantApi,
  type PageantCategory,
  type PageantContestant,
} from "@/lib/api-pageant";
import { getCached, setCached } from "@/lib/client-cache";

interface LeaderboardCache {
  leaderVotes: number;
  standings: PageantContestant[];
}

function LeaderboardContent() {
  const searchParams = useSearchParams();
  const category: PageantCategory =
    searchParams.get("category") === "mr" ? "mr" : "miss";

  const [standings, setStandings] = useState<PageantContestant[]>([]);
  const [leaderVotes, setLeaderVotes] = useState(0);
  const [loading, setLoading] = useState(true);

  const loadLeaderboard = useCallback(
    async (isPull = false) => {
      try {
        const res = await pageantApi.getLeaderboard(category);
        setStandings(res.standings);
        setLeaderVotes(res.leaderVotes);
        setCached(`pageant:leaderboard:${category}`, {
          leaderVotes: res.leaderVotes,
          standings: res.standings,
        });
        if (isPull) triggerHaptic(6);
      } catch {
        // Keep cached standings visible
      } finally {
        setLoading(false);
      }
    },
    [category]
  );

  useEffect(() => {
    let active = true;
    (async () => {
      const cached = getCached<LeaderboardCache>(
        `pageant:leaderboard:${category}`
      );
      if (cached && active) {
        setStandings(cached.standings);
        setLeaderVotes(cached.leaderVotes);
        setLoading(false);
      }
      await loadLeaderboard();
    })();
    return () => {
      active = false;
    };
  }, [category, loadLeaderboard]);

  const first = standings[0];
  const second = standings[1];
  const third = standings[2];
  const rest = standings.slice(3);

  return (
    <PhaseGate minPhase={10} title="Leaderboard">
      <MobileShell
        surface="white"
        fixedLayout
        bleedTop
        bleedBottom
        enableSwipeBack
        swipeBackHref={`/pageant?tab=${category}`}
      >
        <PageTopBar
          title="Leaderboard"
          backHref={`/pageant?tab=${category}`}
        />

        <PullToRefresh
          scrollKey={`pageant:leaderboard:${category}`}
          onRefresh={() => loadLeaderboard(true)}
        >
          <div className="px-6 pb-6 pt-[12px]">
            {loading && standings.length === 0 ? (
              <div className="animate-pulse">
                <div className="grid grid-cols-3 items-end gap-[9px] pt-4">
                  <div className="flex flex-col items-center">
                    <div className="mb-[12px] size-[72px] rounded-full bg-[#eef1f8]" />
                    <div className="h-[130px] w-full rounded-[20px] bg-[#f4f6fb]" />
                  </div>
                  <div className="flex flex-col items-center">
                    <div className="mb-[12px] size-[72px] rounded-full bg-[#eef1f8]" />
                    <div className="h-[170px] w-full rounded-[20px] bg-[#071a52]/80" />
                  </div>
                  <div className="flex flex-col items-center">
                    <div className="mb-[12px] size-[72px] rounded-full bg-[#eef1f8]" />
                    <div className="h-[108px] w-full rounded-[20px] bg-[#f4f6fb]" />
                  </div>
                </div>
                <div className="mt-[38px] flex flex-col gap-[12px]">
                  {[0, 1, 2].map((idx) => (
                    <div
                      key={idx}
                      className="h-[70px] w-full rounded-[18px] bg-[#f4f6fb]"
                    />
                  ))}
                </div>
              </div>
            ) : (
              <>
                {/* Top 3 Podium: 2nd | 1st | 3rd */}
                <FadeUp>
                  <div className="grid grid-cols-3 items-end gap-[9px]">
                    {/* 2nd Place */}
                    {second ? (
                      <Link
                        href={`/pageant/contestants/${second.slug}`}
                        onClick={() => triggerHaptic(6)}
                        className="native-press flex flex-col items-center"
                      >
                        <div className="relative mb-[12px] size-[72px] overflow-hidden rounded-full bg-[#071a52]">
                          <Image
                            src={second.photoUrl}
                            alt={second.displayName}
                            fill
                            unoptimized
                            className="object-cover object-top"
                          />
                        </div>
                        <div className="flex h-[130px] w-full flex-col items-center rounded-[20px] bg-[#f4f6fb] px-2 pt-[8px] text-center">
                          <span className="text-[32px] font-extrabold leading-[1.2] tracking-[-0.64px] text-[#0a47c2]">
                            2
                          </span>
                          <span className="mt-[10px] w-full truncate text-[12px] font-bold text-[#111111]">
                            {second.displayName}
                          </span>
                          <span className="mt-[6px] text-[11px] font-medium text-[#5b6472]">
                            {formatVotesCount(second.votesCount)}
                          </span>
                        </div>
                      </Link>
                    ) : (
                      <div />
                    )}

                    {/* 1st Place */}
                    {first ? (
                      <Link
                        href={`/pageant/contestants/${first.slug}`}
                        onClick={() => triggerHaptic(6)}
                        className="native-press flex flex-col items-center"
                      >
                        <div className="relative mb-[12px] size-[72px] overflow-hidden rounded-full bg-[#071a52]">
                          <Image
                            src={first.photoUrl}
                            alt={first.displayName}
                            fill
                            priority
                            unoptimized
                            className="object-cover object-top"
                          />
                        </div>
                        <div className="flex h-[170px] w-full flex-col items-center rounded-[20px] bg-[#071a52] px-2 pt-[8px] text-center">
                          <span className="text-[32px] font-extrabold leading-[1.2] tracking-[-0.64px] text-[#f2b418]">
                            1
                          </span>
                          <span className="mt-[10px] w-full truncate text-[12px] font-bold text-white">
                            {first.displayName}
                          </span>
                          <span className="mt-[6px] text-[11px] font-medium text-[#b9c6ea]">
                            {formatVotesCount(first.votesCount)}
                          </span>
                        </div>
                      </Link>
                    ) : (
                      <div />
                    )}

                    {/* 3rd Place */}
                    {third ? (
                      <Link
                        href={`/pageant/contestants/${third.slug}`}
                        onClick={() => triggerHaptic(6)}
                        className="native-press flex flex-col items-center"
                      >
                        <div className="relative mb-[12px] size-[72px] overflow-hidden rounded-full bg-[#071a52]">
                          <Image
                            src={third.photoUrl}
                            alt={third.displayName}
                            fill
                            unoptimized
                            className="object-cover object-top"
                          />
                        </div>
                        <div className="flex h-[108px] w-full flex-col items-center rounded-[20px] bg-[#f4f6fb] px-2 pt-[8px] text-center">
                          <span className="text-[32px] font-extrabold leading-[1.2] tracking-[-0.64px] text-[#0a47c2]">
                            3
                          </span>
                          <span className="mt-[10px] w-full truncate text-[12px] font-bold text-[#111111]">
                            {third.displayName}
                          </span>
                          <span className="mt-[6px] text-[11px] font-medium text-[#5b6472]">
                            {formatVotesCount(third.votesCount)}
                          </span>
                        </div>
                      </Link>
                    ) : (
                      <div />
                    )}
                  </div>
                </FadeUp>

                {/* Ranks 4+ */}
                {rest.length > 0 && (
                  <div className="mt-[38px] flex flex-col gap-[12px]">
                    {rest.map((contestant, index) => {
                      const ratio =
                        leaderVotes > 0
                          ? Math.min(
                              100,
                              Math.max(
                                6,
                                (contestant.votesCount / leaderVotes) * 100
                              )
                            )
                          : 0;

                      return (
                        <FadeUp
                          key={contestant.id}
                          delay={Math.min(index * 0.05, 0.2)}
                          y={10}
                        >
                          <Link
                            href={`/pageant/contestants/${contestant.slug}`}
                            onClick={() => triggerHaptic(6)}
                            className="native-press flex h-[70px] w-full items-center rounded-[18px] border border-[#e6e9f0] bg-white px-[17px]"
                          >
                            <span className="w-[34px] shrink-0 text-[15px] font-extrabold text-[#5b6472]">
                              {contestant.position}
                            </span>

                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="truncate text-[14px] font-bold text-[#111111]">
                                  {contestant.displayName}
                                </span>
                                <span className="shrink-0 text-right text-[13px] font-extrabold text-[#071a52]">
                                  {formatVotesCount(contestant.votesCount)}
                                </span>
                              </div>
                              <div className="mt-[11px] h-[6px] w-full overflow-hidden rounded-[3px] bg-[#e6e9f0]">
                                <div
                                  className="h-full rounded-[3px] bg-[#ff7a00] transition-all duration-500"
                                  style={{ width: `${ratio}%` }}
                                />
                              </div>
                            </div>
                          </Link>
                        </FadeUp>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>
        </PullToRefresh>

        <div className="shrink-0 bg-white px-6 pb-[calc(env(safe-area-inset-bottom,0px)+24px)] pt-3">
          <Link
            href="/pageant/awards"
            onClick={() => triggerHaptic(8)}
            className="native-press flex h-[56px] w-full items-center justify-center rounded-[18px] bg-[#071a52] text-[15px] font-bold text-white"
          >
            Awards and winners
          </Link>
        </div>
      </MobileShell>
    </PhaseGate>
  );
}

export default function LeaderboardPage() {
  return (
    <Suspense fallback={null}>
      <LeaderboardContent />
    </Suspense>
  );
}

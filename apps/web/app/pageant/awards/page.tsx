"use client";

import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import { FadeUp } from "@/components/motion/primitives";
import { PullToRefresh } from "@/components/native/pull-to-refresh";
import { PageTopBar, triggerHaptic } from "@/components/navigation/page-top-bar";
import { PhaseGate } from "@/components/providers/phase-provider";
import {
  pageantApi,
  type PageantAward,
  type PageantEdition,
} from "@/lib/api-pageant";
import { getCached, setCached } from "@/lib/client-cache";

interface AwardsCache {
  edition: PageantEdition;
  awards: PageantAward[];
}

export default function AwardsPage() {
  const [edition, setEdition] = useState<PageantEdition | null>(null);
  const [awards, setAwards] = useState<PageantAward[]>([]);
  const [loading, setLoading] = useState(true);

  const loadAwards = useCallback(async (isPull = false) => {
    try {
      const res = await pageantApi.getAwards();
      setEdition(res.edition);
      setAwards(res.awards);
      setCached("pageant:awards", {
        edition: res.edition,
        awards: res.awards,
      });
      if (isPull) triggerHaptic(6);
    } catch {
      // Keep cached awards visible
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const cached = getCached<AwardsCache>("pageant:awards");
      if (cached && active) {
        setEdition(cached.edition);
        setAwards(cached.awards);
        setLoading(false);
      }
      await loadAwards();
    })();
    return () => {
      active = false;
    };
  }, [loadAwards]);

  return (
    <PhaseGate minPhase={10} title="Awards">
      <MobileShell
        surface="white"
        fixedLayout
        bleedTop
        bleedBottom
        enableSwipeBack
        swipeBackHref="/pageant/leaderboard"
      >
        <PageTopBar title="Awards" backHref="/pageant/leaderboard" />

        <PullToRefresh
          scrollKey="pageant:awards"
          onRefresh={() => loadAwards(true)}
        >
          <div className="px-6 pb-8 pt-[12px]">
            {loading && !edition ? (
              <div className="animate-pulse">
                <div className="h-[318px] w-full rounded-[28px] bg-[#071a52]/85" />
                <div className="mt-[30px] h-[20px] w-28 rounded bg-[#eef1f8]" />
                <div className="mt-[14px] flex flex-col gap-[12px]">
                  {[0, 1, 2].map((idx) => (
                    <div
                      key={idx}
                      className="h-[72px] w-full rounded-[20px] bg-[#f4f6fb]"
                    />
                  ))}
                </div>
              </div>
            ) : (
              <>
                {edition && (
                  <FadeUp>
                    <section className="relative min-h-[318px] w-full overflow-hidden rounded-[28px] bg-[#071a52] p-[22px]">
                      <Image
                        src="/assets/pageant/awards-ring.svg"
                        alt=""
                        width={220}
                        height={220}
                        unoptimized
                        className="pointer-events-none absolute -right-[100px] -top-[90px] size-[220px]"
                      />

                      <div className="relative z-10 size-[92px] overflow-hidden rounded-full bg-[#19307a]">
                        <Image
                          src={edition.pastWinner.photoUrl}
                          alt={edition.pastWinner.name}
                          fill
                          priority
                          unoptimized
                          className="object-cover object-top"
                        />
                      </div>

                      <p className="relative z-10 mt-[24px] text-[11px] font-extrabold uppercase tracking-[0.02em] text-[#f2b418]">
                        {edition.pastWinner.eyebrow}
                      </p>

                      <h2 className="relative z-10 mt-[4px] text-[22px] font-extrabold leading-[1.2] tracking-[-0.44px] text-white">
                        {edition.pastWinner.title}
                      </h2>

                      <p className="relative z-10 mt-[18px] max-w-[298px] text-[14px] font-medium leading-[1.52] text-[#d5e0ff]">
                        {edition.pastWinner.message}
                      </p>

                      <p className="relative z-10 mt-[28px] text-[11px] font-normal text-[#b9c6ea]">
                        Winner’s message
                      </p>
                    </section>
                  </FadeUp>
                )}

                <h3 className="mt-[30px] text-[17px] font-bold text-[#111111]">
                  Recognition
                </h3>

                <div className="mt-[14px] flex flex-col gap-[12px]">
                  {awards.map((award, index) => (
                    <FadeUp
                      key={award.id}
                      delay={Math.min(index * 0.05, 0.2)}
                      y={10}
                    >
                      <div className="flex h-[72px] w-full items-center gap-[14px] rounded-[20px] bg-[#f4f6fb] px-[14px]">
                        <div
                          className="flex size-[44px] shrink-0 items-center justify-center rounded-full"
                          style={{ backgroundColor: award.badgeColor }}
                        >
                          <Image
                            src={
                              award.iconTone === "dark"
                                ? "/assets/pageant/icon-cup-dark.svg"
                                : "/assets/pageant/icon-cup-white.svg"
                            }
                            alt=""
                            width={22}
                            height={22}
                            unoptimized
                            className="size-[22px]"
                          />
                        </div>

                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[14px] font-bold leading-snug text-[#111111]">
                            {award.title}
                          </p>
                          <p className="mt-[3px] truncate text-[11px] font-normal text-[#5b6472]">
                            {award.recipientName}
                          </p>
                        </div>
                      </div>
                    </FadeUp>
                  ))}
                </div>
              </>
            )}
          </div>
        </PullToRefresh>
      </MobileShell>
    </PhaseGate>
  );
}

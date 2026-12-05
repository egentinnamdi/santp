"use client";

import { motion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import { FadeUp, SPRING_SNAPPY } from "@/components/motion/primitives";
import { PullToRefresh } from "@/components/native/pull-to-refresh";
import { triggerHaptic } from "@/components/navigation/page-top-bar";
import { PhaseGate } from "@/components/providers/phase-provider";
import {
  pageantApi,
  type PageantCategory,
  type PageantContestant,
} from "@/lib/api-pageant";
import { getCached, setCached } from "@/lib/client-cache";
import { cn } from "@/lib/utils";

function PageantHubContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialTab: PageantCategory =
    searchParams.get("tab") === "mr" ? "mr" : "miss";

  const [category, setCategory] = useState<PageantCategory>(initialTab);
  const [contestants, setContestants] = useState<PageantContestant[]>([]);
  const [loading, setLoading] = useState(true);

  const loadCategory = useCallback(
    async (cat: PageantCategory, isPull = false) => {
      try {
        const res = await pageantApi.getOverview(cat);
        setContestants(res.contestants);
        setCached(`pageant:list:${cat}`, res.contestants);
        if (isPull) triggerHaptic(6);
      } catch {
        // Keep cached contestants visible if network fails
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    let active = true;
    (async () => {
      const cached = getCached<PageantContestant[]>(`pageant:list:${category}`);
      if (cached && active) {
        setContestants(cached);
        setLoading(false);
      } else if (active) {
        setLoading(true);
      }
      await loadCategory(category);
    })();
    return () => {
      active = false;
    };
  }, [category, loadCategory]);

  const handleSelectCategory = (next: PageantCategory) => {
    if (next === category) return;
    triggerHaptic(6);
    setCategory(next);
  };

  return (
    <PhaseGate minPhase={10} title="Pageant">
      <MobileShell
        surface="white"
        fixedLayout
        bleedTop
        bleedBottom
        enableSwipeBack
        swipeBackHref="/home"
      >
        <header className="native-chrome pwa-safe-top relative z-30 flex shrink-0 items-center justify-between bg-white/95 px-6 pb-3 backdrop-blur-md">
          <button
            type="button"
            aria-label="Go back"
            onClick={() => {
              triggerHaptic(6);
              router.push("/home");
            }}
            className="native-press flex size-[44px] shrink-0 cursor-pointer items-center justify-center rounded-[22px] border border-[#e6e9f0] bg-white"
          >
            <Image
              src="/assets/pageant/icon-back.svg"
              alt=""
              width={24}
              height={24}
              unoptimized
              className="size-[24px]"
            />
          </button>

          <h1 className="pointer-events-none absolute left-1/2 -translate-x-1/2 text-center text-[17px] font-bold text-[#111111]">
            Pageant
          </h1>

          <div className="flex shrink-0 items-center gap-[8px]">
            <Link
              href="/home"
              aria-label="Home"
              onClick={() => triggerHaptic(6)}
              className="native-press flex size-[44px] items-center justify-center rounded-[22px] border border-[#e6e9f0] bg-white"
            >
              <Image
                src="/assets/pageant/icon-home.svg"
                alt=""
                width={20}
                height={20}
                unoptimized
                className="size-[20px]"
              />
            </Link>
            <Link
              href={`/pageant/leaderboard?category=${category}`}
              aria-label="Open leaderboard"
              onClick={() => triggerHaptic(6)}
              className="native-press flex size-[44px] items-center justify-center rounded-[22px] bg-[#fff1e3]"
            >
              <Image
                src="/assets/pageant/icon-chart.svg"
                alt=""
                width={22}
                height={22}
                unoptimized
                className="size-[22px]"
              />
            </Link>
          </div>
        </header>

        <PullToRefresh
          scrollKey={`pageant:${category}`}
          onRefresh={() => loadCategory(category, true)}
        >
          <div className="px-6 pb-8 pt-[6px]">
            <FadeUp>
              <h2 className="text-[28px] font-extrabold leading-[1.2] tracking-[-0.56px] text-[#071a52]">
                Mr &amp; Miss
                <br />
                SANTP Academy
              </h2>
            </FadeUp>

            {/* Segmented Miss / Mr Switch */}
            <div
              role="tablist"
              aria-label="Pageant category"
              className="relative mt-[18px] grid h-[46px] grid-cols-2 rounded-[14px] bg-[#f4f6fb] p-[4px]"
            >
              {(["miss", "mr"] as const).map((tab) => {
                const isActive = category === tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => handleSelectCategory(tab)}
                    className={cn(
                      "relative z-10 flex cursor-pointer items-center justify-center rounded-[11px] text-[13px] font-bold transition-colors",
                      isActive ? "text-white" : "text-[#5b6472]"
                    )}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="pageant-category-pill"
                        transition={SPRING_SNAPPY}
                        className="absolute inset-0 -z-10 rounded-[11px] bg-[#071a52]"
                      />
                    )}
                    {tab === "miss" ? "Miss" : "Mr"}
                  </button>
                );
              })}
            </div>

            {/* Contestant Grid */}
            {loading && contestants.length === 0 ? (
              <div className="mt-[18px] grid grid-cols-2 gap-x-[12px] gap-y-[14px]">
                {[0, 1, 2, 3].map((idx) => (
                  <div key={idx} className="animate-pulse">
                    <div className="aspect-[165/196] w-full rounded-[22px] bg-[#eef1f8]" />
                    <div className="mt-[10px] h-[16px] w-24 rounded-md bg-[#eef1f8]" />
                    <div className="mt-[6px] h-[12px] w-20 rounded-md bg-[#f4f6fb]" />
                  </div>
                ))}
              </div>
            ) : (
              <div className="mt-[18px] grid grid-cols-2 gap-x-[12px] gap-y-[14px]">
                {contestants.map((contestant, index) => (
                  <FadeUp
                    key={contestant.id}
                    delay={Math.min(index * 0.04, 0.2)}
                    y={10}
                  >
                    <Link
                      href={`/pageant/contestants/${contestant.slug}`}
                      onClick={() => triggerHaptic(6)}
                      className="native-press block"
                    >
                      <div className="relative aspect-[165/196] w-full overflow-hidden rounded-[22px] bg-[#071a52]">
                        <Image
                          src={contestant.photoUrl}
                          alt={contestant.displayName}
                          fill
                          unoptimized
                          className="object-cover object-top"
                        />
                        <span className="absolute left-[12px] top-[12px] flex h-[26px] w-[40px] items-center justify-center rounded-[13px] bg-white text-[11px] font-extrabold text-[#071a52]">
                          {contestant.contestantNumber}
                        </span>
                      </div>
                      <p className="mt-[10px] truncate text-[15px] font-bold leading-tight text-[#111111]">
                        {contestant.displayName}
                      </p>
                      <p className="mt-[3px] truncate text-[11px] font-normal leading-tight text-[#5b6472]">
                        {contestant.department}
                      </p>
                    </Link>
                  </FadeUp>
                ))}
              </div>
            )}
          </div>
        </PullToRefresh>
      </MobileShell>
    </PhaseGate>
  );
}

export default function PageantPage() {
  return (
    <Suspense fallback={null}>
      <PageantHubContent />
    </Suspense>
  );
}

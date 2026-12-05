"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import { FadeUp } from "@/components/motion/primitives";
import { PullToRefresh } from "@/components/native/pull-to-refresh";
import { triggerHaptic } from "@/components/navigation/page-top-bar";
import { PhaseGate } from "@/components/providers/phase-provider";
import {
  formatVotesCount,
  pageantApi,
  type PageantContestant,
} from "@/lib/api-pageant";
import { getCached, setCached } from "@/lib/client-cache";

export default function ContestantDetailPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const slug = params?.slug ?? "";

  const [contestant, setContestant] = useState<PageantContestant | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const loadContestant = useCallback(
    async (isPull = false) => {
      if (!slug) return;
      try {
        const res = await pageantApi.getContestant(slug);
        setContestant(res.contestant);
        setNotFound(false);
        setCached(`pageant:contestant:${slug}`, res.contestant);
        if (isPull) triggerHaptic(6);
      } catch {
        setContestant((prev) => {
          if (!prev) setNotFound(true);
          return prev;
        });
      } finally {
        setLoading(false);
      }
    },
    [slug]
  );

  useEffect(() => {
    let active = true;
    (async () => {
      if (!slug) return;
      const cached = getCached<PageantContestant>(
        `pageant:contestant:${slug}`
      );
      if (cached && active) {
        setContestant(cached);
        setLoading(false);
      }
      await loadContestant();
    })();
    return () => {
      active = false;
    };
  }, [slug, loadContestant]);

  const backHref = contestant
    ? `/pageant?tab=${contestant.category}`
    : "/pageant";

  return (
    <PhaseGate minPhase={10} title="Contestant">
      <MobileShell
        surface="white"
        fixedLayout
        bleedTop
        bleedBottom
        enableSwipeBack
        swipeBackHref={backHref}
      >
        <div className="relative flex min-h-0 flex-1 flex-col">
          {/* Floating Top Chrome over Hero */}
          <div className="pwa-safe-top pointer-events-none absolute inset-x-0 top-0 z-30 flex items-center justify-between px-6">
            <button
              type="button"
              aria-label="Go back"
              onClick={() => {
                triggerHaptic(6);
                router.push(backHref);
              }}
              className="native-press pointer-events-auto flex size-[44px] cursor-pointer items-center justify-center rounded-[22px] border border-[#e6e9f0] bg-white"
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

            <Link
              href="/home"
              aria-label="Home"
              onClick={() => triggerHaptic(6)}
              className="native-press pointer-events-auto flex size-[44px] items-center justify-center rounded-[22px] border border-[#e6e9f0] bg-white"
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
          </div>

          <PullToRefresh
            topBgClass="bg-[#071a52]"
            spinnerTone="light"
            onRefresh={() => loadContestant(true)}
          >
            {loading && !contestant ? (
              <div className="animate-pulse">
                <div className="h-[420px] w-full bg-[#071a52]/90" />
                <div className="px-6 pt-6">
                  <div className="h-[12px] w-28 rounded bg-[#eef1f8]" />
                  <div className="mt-2 h-[32px] w-40 rounded bg-[#eef1f8]" />
                  <div className="mt-2 h-[14px] w-48 rounded bg-[#f4f6fb]" />
                  <div className="mt-6 h-[44px] w-full rounded bg-[#f4f6fb]" />
                  <div className="mt-6 h-[80px] w-full rounded-[22px] bg-[#f4f6fb]" />
                </div>
              </div>
            ) : notFound || !contestant ? (
              <div className="flex flex-col items-center justify-center px-8 pt-36 text-center">
                <p className="text-[18px] font-bold text-[#071a52]">
                  Contestant not found
                </p>
                <Link
                  href="/pageant"
                  className="native-press mt-6 flex h-[52px] w-full items-center justify-center rounded-[18px] bg-[#0a47c2] text-[15px] font-bold text-white"
                >
                  Back to Pageant
                </Link>
              </div>
            ) : (
              <div className="pb-6">
                <div className="relative h-[420px] w-full overflow-hidden bg-[#071a52]">
                  <Image
                    src={contestant.photoUrl}
                    alt={contestant.displayName}
                    fill
                    priority
                    unoptimized
                    className="object-cover object-top"
                  />
                </div>

                <FadeUp className="px-6 pt-[24px]">
                  <p className="text-[11px] font-extrabold uppercase tracking-[0.02em] text-[#ff7a00]">
                    CONTESTANT {contestant.contestantNumber}
                  </p>

                  <h1 className="mt-[4px] text-[30px] font-extrabold leading-[1.2] tracking-[-0.6px] text-[#071a52]">
                    {contestant.displayName}
                  </h1>

                  <p className="mt-[6px] text-[13px] font-medium text-[#5b6472]">
                    {contestant.department} · {contestant.levelLabel}
                  </p>

                  <p className="mt-[20px] text-[15px] font-semibold leading-[1.52] text-[#333a46]">
                    “{contestant.quote}”
                  </p>

                  <Link
                    href={`/pageant/leaderboard?category=${contestant.category}`}
                    onClick={() => triggerHaptic(6)}
                    className="native-press mt-[24px] grid h-[80px] w-full grid-cols-2 items-center rounded-[22px] bg-[#f4f6fb] text-center"
                  >
                    <div>
                      <p className="text-[22px] font-extrabold leading-[1.2] tracking-[-0.44px] text-[#071a52]">
                        {formatVotesCount(contestant.votesCount)}
                      </p>
                      <p className="mt-[5px] text-[11px] font-medium text-[#5b6472]">
                        Votes
                      </p>
                    </div>
                    <div>
                      <p className="text-[22px] font-extrabold leading-[1.2] tracking-[-0.44px] text-[#071a52]">
                        {contestant.positionLabel}
                      </p>
                      <p className="mt-[5px] text-[11px] font-medium text-[#5b6472]">
                        Position
                      </p>
                    </div>
                  </Link>
                </FadeUp>
              </div>
            )}
          </PullToRefresh>

          {contestant && (
            <div className="shrink-0 bg-white px-6 pb-[calc(env(safe-area-inset-bottom,0px)+24px)] pt-3">
              <Link
                href={`/pageant/contestants/${contestant.slug}/vote`}
                onClick={() => triggerHaptic(8)}
                className="native-press flex h-[56px] w-full items-center justify-center rounded-[18px] bg-[#ff7a00] text-[15px] font-bold text-[#111111]"
              >
                Vote for {contestant.displayName}
              </Link>
            </div>
          )}
        </div>
      </MobileShell>
    </PhaseGate>
  );
}

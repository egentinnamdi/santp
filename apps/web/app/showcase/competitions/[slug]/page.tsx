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
import { type CompetitionRecord, showcaseApi } from "@/lib/api-showcase";
import { getCached, setCached } from "@/lib/client-cache";
import { cn } from "@/lib/utils";

const FALLBACK_COMPETITIONS: Record<string, CompetitionRecord> = {
  "engineering-expo-26": {
    id: "fallback-expo",
    slug: "engineering-expo-26",
    title: "Engineering Expo ’26",
    heroTitleLines: ["Engineering", "Expo ’26"],
    subtitle: "Projects and inventions",
    status: "open",
    statusLabel: "ENTRIES OPEN",
    cardTheme: "navy",
    steps: [
      {
        number: 1,
        title: "Submit your project",
        subtitle: "Title, summary and photos",
      },
      {
        number: 2,
        title: "Admin review",
        subtitle: "Every entry is checked first",
      },
      {
        number: 3,
        title: "Show it live",
        subtitle: "Present at the exhibition",
      },
    ],
    eligibilityTitle: "Open to confirmed members",
    eligibilitySubtitle: "Dates and prizes to be announced",
    sortOrder: 1,
    createdAt: "",
  },
  "talent-night": {
    id: "fallback-talent",
    slug: "talent-night",
    title: "Talent Night",
    heroTitleLines: ["Talent", "Night"],
    subtitle: "Music, drama and design",
    status: "coming_soon",
    statusLabel: "COMING SOON",
    cardTheme: "orange",
    steps: [
      {
        number: 1,
        title: "Register your act",
        subtitle: "Solo or group showcase",
      },
      {
        number: 2,
        title: "Admin review",
        subtitle: "Every entry is checked first",
      },
      {
        number: 3,
        title: "Perform live",
        subtitle: "Take the academy stage",
      },
    ],
    eligibilityTitle: "Open to confirmed members",
    eligibilitySubtitle: "Dates and prizes to be announced",
    sortOrder: 2,
    createdAt: "",
  },
  "quiz-league": {
    id: "fallback-quiz",
    slug: "quiz-league",
    title: "Quiz League",
    heroTitleLines: ["Quiz", "League"],
    subtitle: "Teams of three",
    status: "closed",
    statusLabel: "CLOSED",
    cardTheme: "muted",
    steps: [
      {
        number: 1,
        title: "Form a team of three",
        subtitle: "Pick your department squad",
      },
      {
        number: 2,
        title: "Admin review",
        subtitle: "Every entry is checked first",
      },
      {
        number: 3,
        title: "Compete in rounds",
        subtitle: "Fast-paced live finals",
      },
    ],
    eligibilityTitle: "Open to confirmed members",
    eligibilitySubtitle: "Entries for this season are closed",
    sortOrder: 3,
    createdAt: "",
  },
};

export default function CompetitionDetailPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const slug = params?.slug ?? "";

  const [competition, setCompetition] = useState<CompetitionRecord | null>(
    () => FALLBACK_COMPETITIONS[slug] ?? null
  );
  const [loading, setLoading] = useState(() => !FALLBACK_COMPETITIONS[slug]);

  const loadCompetition = useCallback(
    async (isPull = false) => {
      if (!slug) return;
      try {
        const res = await showcaseApi.getCompetition(slug);
        setCompetition(res.competition);
        setCached(`showcase:competition:${slug}`, res.competition);
        if (isPull) triggerHaptic(6);
      } catch {
        // Keep cached/fallback competition
      } finally {
        setLoading(false);
      }
    },
    [slug]
  );

  useEffect(() => {
    if (!slug) return;
    let active = true;
    (async () => {
      const cached = getCached<CompetitionRecord>(
        `showcase:competition:${slug}`
      );
      if (active && cached) {
        setCompetition(cached);
        setLoading(false);
      }
      if (active) await loadCompetition(false);
    })();
    return () => {
      active = false;
    };
  }, [slug, loadCompetition]);

  return (
    <PhaseGate minPhase={9} title="Competitions Paused">
      <MobileShell
        surface="white"
        fixedLayout
        bleedTop
        bleedBottom
        enableSwipeBack
        swipeBackHref="/showcase/competitions"
      >
        <PullToRefresh
          onRefresh={() => loadCompetition(true)}
          scrollKey={`showcase:competition:${slug}`}
          topBgClass="bg-[#071a52]"
          spinnerTone="light"
          className="pb-6"
        >
          {/* Navy Hero with Concentric Trophy Art */}
          <div className="relative h-[300px] w-full shrink-0 overflow-hidden bg-[#071a52]">
            {/* Concentric Circles + Trophy anchored top-right */}
            <div className="pointer-events-none absolute -right-[70px] -top-[40px] size-[300px]">
              <Image
                src="/assets/showcase/hero-ellipse-outer.svg"
                alt=""
                width={300}
                height={300}
                unoptimized
                className="absolute inset-0 size-[300px]"
              />
              <Image
                src="/assets/showcase/hero-ellipse-mid.svg"
                alt=""
                width={200}
                height={200}
                unoptimized
                className="absolute left-[50px] top-[50px] size-[200px]"
              />
              <Image
                src="/assets/showcase/hero-ellipse-inner.svg"
                alt=""
                width={96}
                height={96}
                unoptimized
                className="absolute left-[102px] top-[102px] size-[96px]"
              />
              <Image
                src="/assets/showcase/icon-cup-navy.svg"
                alt=""
                width={48}
                height={48}
                unoptimized
                className="absolute left-[126px] top-[126px] size-[48px]"
              />
            </div>

            {/* Top-left Back + Home buttons (matching Figma 29) */}
            <div className="pwa-safe-top absolute left-6 top-0 z-20 flex items-center gap-[10px] pt-3">
              <button
                type="button"
                aria-label="Go back"
                onClick={() => {
                  triggerHaptic(6);
                  router.push("/showcase/competitions");
                }}
                className="native-press flex size-[44px] cursor-pointer items-center justify-center rounded-[22px] border border-[#e6e9f0] bg-white"
              >
                <Image
                  src="/assets/showcase/icon-back.svg"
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
                className="native-press flex size-[44px] items-center justify-center rounded-[22px] border border-[#e6e9f0] bg-white"
              >
                <Image
                  src="/assets/showcase/icon-home.svg"
                  alt=""
                  width={20}
                  height={20}
                  unoptimized
                  className="size-[20px]"
                />
              </Link>
            </div>

            {/* Hero Title */}
            {competition && (
              <div className="absolute bottom-[28px] left-6 z-10">
                <h1 className="text-[32px] font-extrabold leading-[1.2] tracking-[-0.64px] text-white">
                  {competition.heroTitleLines.map((line, i) => (
                    <span key={`${line}-${i}`} className="block">
                      {line}
                    </span>
                  ))}
                </h1>
              </div>
            )}
          </div>

          {/* Content */}
          {loading && !competition ? (
            <div className="px-6 pt-7">
              <div className="h-5 w-32 animate-pulse rounded bg-[#eef1f7]" />
              <div className="mt-5 h-36 w-full animate-pulse rounded-[18px] bg-[#eef1f7]" />
            </div>
          ) : competition ? (
            <div className="px-6 pt-[28px]">
              <FadeUp>
                <h2 className="text-[17px] font-bold leading-normal text-[#111111]">
                  How it works
                </h2>

                {/* Vertical Timeline Steps */}
                <div className="mt-[20px]">
                  {competition.steps.map((step, index) => {
                    const isFirst = index === 0;
                    const isLast = index === competition.steps.length - 1;
                    return (
                      <div
                        key={step.number}
                        className={cn(
                          "relative flex items-start gap-4",
                          !isLast && "pb-[36px]"
                        )}
                      >
                        {!isLast && (
                          <div
                            aria-hidden="true"
                            className="absolute left-[17px] top-[36px] h-[36px] w-[2px] bg-[#e6e9f0]"
                          />
                        )}

                        <div className="relative z-10 flex size-[36px] shrink-0 items-center justify-center">
                          <Image
                            src={
                              isFirst
                                ? "/assets/showcase/step-circle-active.svg"
                                : "/assets/showcase/step-circle-muted.svg"
                            }
                            alt=""
                            width={36}
                            height={36}
                            unoptimized
                            className="absolute inset-0 size-[36px]"
                          />
                          <span
                            className={cn(
                              "relative z-10 text-[14px] font-extrabold leading-normal",
                              isFirst ? "text-[#111111]" : "text-[#0a47c2]"
                            )}
                          >
                            {step.number}
                          </span>
                        </div>

                        <div className="min-w-0 pt-0">
                          <p className="text-[14px] font-bold leading-normal text-[#111111]">
                            {step.title}
                          </p>
                          <p className="mt-[4px] text-[12px] font-normal leading-normal text-[#5b6472]">
                            {step.subtitle}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </FadeUp>

              {/* Eligibility Info Box */}
              <FadeUp delay={0.08} className="mt-[36px]">
                <div className="rounded-[18px] bg-[#f4f6fb] px-4 py-[13px]">
                  <p className="text-[13px] font-bold leading-normal text-[#111111]">
                    {competition.eligibilityTitle}
                  </p>
                  <p className="mt-[4px] text-[11px] font-normal leading-normal text-[#5b6472]">
                    {competition.eligibilitySubtitle}
                  </p>
                </div>
              </FadeUp>
            </div>
          ) : (
            <div className="px-6 py-12 text-center">
              <p className="text-[16px] font-bold text-[#071a52]">
                Competition not found
              </p>
              <Link
                href="/showcase/competitions"
                className="mt-4 inline-flex h-[44px] items-center justify-center rounded-[14px] bg-[#0a47c2] px-5 text-[14px] font-bold text-white"
              >
                View competitions
              </Link>
            </div>
          )}
        </PullToRefresh>

        {/* Bottom CTA */}
        {competition && (
          <div className="pwa-safe-bottom shrink-0 bg-white px-6 pb-6 pt-3">
            {competition.status === "open" ? (
              <Link
                href={`/showcase/competitions/${encodeURIComponent(competition.slug)}/submit`}
                onClick={() => triggerHaptic(8)}
                className="native-press flex h-[56px] w-full items-center justify-center rounded-[18px] bg-[#0a47c2] text-[15px] font-bold text-white"
              >
                Enter competition
              </Link>
            ) : (
              <button
                type="button"
                disabled
                className="flex h-[56px] w-full items-center justify-center rounded-[18px] bg-[#f4f6fb] text-[15px] font-bold text-[#5b6472]"
              >
                {competition.status === "coming_soon"
                  ? "Coming soon"
                  : "Entries closed"}
              </button>
            )}
          </div>
        )}
      </MobileShell>
    </PhaseGate>
  );
}

"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import { FadeUp } from "@/components/motion/primitives";
import { PullToRefresh } from "@/components/native/pull-to-refresh";
import { PageTopBar, triggerHaptic } from "@/components/navigation/page-top-bar";
import { PhaseGate } from "@/components/providers/phase-provider";
import {
  type CompetitionCardTheme,
  type CompetitionRecord,
  showcaseApi,
} from "@/lib/api-showcase";
import { getCached, setCached } from "@/lib/client-cache";
import { cn } from "@/lib/utils";

const FALLBACK_COMPETITIONS: CompetitionRecord[] = [
  {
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
  {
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
  {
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
];

const CARD_STYLE: Record<
  CompetitionCardTheme,
  {
    cardBg: string;
    ringSrc: string;
    badgeBg: string;
    badgeText: string;
    titleText: string;
    subtitleText: string;
  }
> = {
  navy: {
    cardBg: "bg-[#071a52]",
    ringSrc: "/assets/showcase/comp-ring-navy.svg",
    badgeBg: "bg-[#ff7a00]",
    badgeText: "text-[#111111]",
    titleText: "text-white",
    subtitleText: "text-[#b9c6ea]",
  },
  orange: {
    cardBg: "bg-[#ff7a00]",
    ringSrc: "/assets/showcase/comp-ring-orange.svg",
    badgeBg: "bg-white",
    badgeText: "text-[#111111]",
    titleText: "text-[#111111]",
    subtitleText: "text-[#111111]",
  },
  muted: {
    cardBg: "bg-[#f4f6fb]",
    ringSrc: "/assets/showcase/comp-ring-closed.svg",
    badgeBg: "bg-white",
    badgeText: "text-[#5b6472]",
    titleText: "text-[#111111]",
    subtitleText: "text-[#5b6472]",
  },
};

export default function CompetitionsPage() {
  const [competitions, setCompetitions] = useState<CompetitionRecord[]>(
    FALLBACK_COMPETITIONS
  );

  const loadCompetitions = useCallback(async (isPull = false) => {
    try {
      const res = await showcaseApi.listCompetitions();
      if (res.competitions.length > 0) {
        setCompetitions(res.competitions);
        setCached("showcase:competitions", res.competitions);
        for (const comp of res.competitions) {
          setCached(`showcase:competition:${comp.slug}`, comp);
        }
      }
      if (isPull) triggerHaptic(6);
    } catch {
      // Retain cached/fallback competitions
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const cached = getCached<CompetitionRecord[]>("showcase:competitions");
      if (active && cached && cached.length > 0) {
        setCompetitions(cached);
      }
      if (active) await loadCompetitions(false);
    })();
    return () => {
      active = false;
    };
  }, [loadCompetitions]);

  return (
    <PhaseGate minPhase={9} title="Competitions Paused">
      <MobileShell
        surface="white"
        fixedLayout
        bleedTop
        bleedBottom
        enableSwipeBack
        swipeBackHref="/showcase"
      >
        <PageTopBar title="Competitions" backHref="/showcase" showHome />

        <PullToRefresh
          onRefresh={() => loadCompetitions(true)}
          scrollKey="showcase:competitions"
          className="px-6 pb-8 pt-3"
        >
          <div className="flex flex-col gap-4">
            {competitions.map((comp, idx) => {
              const style = CARD_STYLE[comp.cardTheme] ?? CARD_STYLE.navy;
              return (
                <FadeUp key={comp.id} delay={idx * 0.05}>
                  <Link
                    href={`/showcase/competitions/${encodeURIComponent(comp.slug)}`}
                    onClick={() => {
                      triggerHaptic(6);
                      setCached(`showcase:competition:${comp.slug}`, comp);
                    }}
                    className={cn(
                      "native-press relative flex h-[180px] w-full flex-col justify-between overflow-hidden rounded-[28px] p-[20px]",
                      style.cardBg
                    )}
                  >
                    <Image
                      src={style.ringSrc}
                      alt=""
                      width={170}
                      height={170}
                      unoptimized
                      className="pointer-events-none absolute -right-[64px] -top-[60px] size-[170px]"
                    />

                    <span
                      className={cn(
                        "relative z-10 inline-flex h-[28px] w-fit min-w-[112px] items-center justify-center rounded-[14px] px-3 text-[11px] font-extrabold uppercase leading-normal",
                        style.badgeBg,
                        style.badgeText
                      )}
                    >
                      {comp.statusLabel}
                    </span>

                    <div className="relative z-10">
                      <h2
                        className={cn(
                          "text-[22px] font-extrabold leading-[1.2] tracking-[-0.44px]",
                          style.titleText
                        )}
                      >
                        {comp.title}
                      </h2>
                      <p
                        className={cn(
                          "mt-[6px] text-[12px] font-medium leading-normal",
                          style.subtitleText
                        )}
                      >
                        {comp.subtitle}
                      </p>
                    </div>
                  </Link>
                </FadeUp>
              );
            })}
          </div>
        </PullToRefresh>
      </MobileShell>
    </PhaseGate>
  );
}

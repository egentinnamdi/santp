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
  showcaseApi,
  type ShowcaseProjectRecord,
} from "@/lib/api-showcase";
import { getCached, setCached } from "@/lib/client-cache";

interface ShowcaseOverviewCache {
  featuredProject: ShowcaseProjectRecord | null;
  moreProjects: ShowcaseProjectRecord[];
}

const FALLBACK_FEATURED: ShowcaseProjectRecord = {
  id: "fallback-robot",
  slug: "line-follower-robot",
  title: "Line follower robot",
  category: "ROBOTICS",
  creatorLabel: "Robotics Team · 4 members",
  summary:
    "A small robot that follows a marked path using two sensors, built as a starting point for factory delivery carts.",
  coverImageUrl: "/assets/showcase/cover-robot.png",
  heroImageUrl: "/assets/showcase/cover-robot-hero.png",
  teamMembers: [
    { initials: "KO", name: "Kelechi O.", spriteCol: 2, spriteRow: 0 },
    { initials: "MI", name: "Miriam I.", spriteCol: 3, spriteRow: 0 },
    { initials: "IC", name: "Ifeanyi C.", spriteCol: 0, spriteRow: 1 },
    { initials: "TA", name: "Tobi A.", spriteCol: 1, spriteRow: 0 },
  ],
  tags: ["Arduino", "Sensors", "3D print"],
  isFeatured: true,
  applauseCount: 32,
  isApplauded: false,
  sortOrder: 1,
  createdAt: "",
};

const FALLBACK_MORE: ShowcaseProjectRecord[] = [
  {
    id: "fallback-solar",
    slug: "solar-study-lamp",
    title: "Solar study lamp",
    category: "CLEAN ENERGY",
    creatorLabel: "Ifeanyi",
    summary:
      "A compact rechargeable desk lamp powered by a salvaged 6V solar panel with automatic dusk dimming for night study.",
    coverImageUrl: "/assets/showcase/cover-solar.png",
    heroImageUrl: "/assets/showcase/cover-solar.png",
    teamMembers: [
      { initials: "IC", name: "Ifeanyi C.", spriteCol: 0, spriteRow: 1 },
      { initials: "KO", name: "Kelechi O.", spriteCol: 2, spriteRow: 0 },
    ],
    tags: ["Solar", "LEDs", "Battery"],
    isFeatured: false,
    applauseCount: 19,
    isApplauded: false,
    sortOrder: 2,
    createdAt: "",
  },
  {
    id: "fallback-water",
    slug: "tank-level-alarm",
    title: "Tank level alarm",
    category: "AUTOMATION",
    creatorLabel: "Mmesoma",
    summary:
      "An ultrasonic water-level monitor that chimes before rooftop storage tanks overflow and cuts off the pump relay safely.",
    coverImageUrl: "/assets/showcase/cover-water.png",
    heroImageUrl: "/assets/showcase/cover-water.png",
    teamMembers: [
      { initials: "MI", name: "Mmesoma I.", spriteCol: 3, spriteRow: 0 },
      { initials: "TA", name: "Tobi A.", spriteCol: 1, spriteRow: 0 },
    ],
    tags: ["Sensors", "Relay", "IoT"],
    isFeatured: false,
    applauseCount: 24,
    isApplauded: false,
    sortOrder: 3,
    createdAt: "",
  },
];

export default function ShowcasePage() {
  const [featured, setFeatured] = useState<ShowcaseProjectRecord | null>(
    FALLBACK_FEATURED
  );
  const [moreProjects, setMoreProjects] =
    useState<ShowcaseProjectRecord[]>(FALLBACK_MORE);

  const loadOverview = useCallback(async (isPull = false) => {
    try {
      const res = await showcaseApi.getOverview();
      if (res.featuredProject) {
        setFeatured(res.featuredProject);
        setCached(`showcase:project:${res.featuredProject.slug}`, res.featuredProject);
      }
      if (res.moreProjects.length > 0) {
        setMoreProjects(res.moreProjects);
        for (const proj of res.moreProjects) {
          setCached(`showcase:project:${proj.slug}`, proj);
        }
      }
      setCached<ShowcaseOverviewCache>("showcase:overview", {
        featuredProject: res.featuredProject,
        moreProjects: res.moreProjects,
      });
      if (isPull) triggerHaptic(6);
    } catch {
      // Keep cached/fallback projects visible
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const cached = getCached<ShowcaseOverviewCache>("showcase:overview");
      if (active && cached) {
        if (cached.featuredProject) setFeatured(cached.featuredProject);
        if (cached.moreProjects.length > 0) setMoreProjects(cached.moreProjects);
      }
      if (active) await loadOverview(false);
    })();
    return () => {
      active = false;
    };
  }, [loadOverview]);

  const featuredCard = featured ?? FALLBACK_FEATURED;

  return (
    <PhaseGate minPhase={9} title="Innovation Showcase Paused">
      <MobileShell
        surface="white"
        fixedLayout
        bleedTop
        bleedBottom
        enableSwipeBack
        swipeBackHref="/home"
      >
        <PageTopBar title="Showcase" backHref="/home" showHome />

        <PullToRefresh
          onRefresh={() => loadOverview(true)}
          scrollKey="showcase:overview"
          className="px-6 pb-6 pt-3"
        >
          <FadeUp>
            <h2 className="text-[30px] font-extrabold leading-[1.2] tracking-[-0.6px] text-[#071a52]">
              Built by our
              <br />
              own members.
            </h2>
          </FadeUp>

          {/* Featured Project Card */}
          <FadeUp delay={0.05} className="mt-5">
            <Link
              href={`/showcase/projects/${encodeURIComponent(featuredCard.slug)}`}
              onClick={() => {
                triggerHaptic(6);
                setCached(`showcase:project:${featuredCard.slug}`, featuredCard);
              }}
              className="native-press block overflow-hidden rounded-[28px] border border-[#e6e9f0] bg-white"
            >
              <div className="relative h-[204px] w-full overflow-hidden bg-[#1b1e23]">
                <Image
                  src={featuredCard.coverImageUrl}
                  alt={featuredCard.title}
                  fill
                  unoptimized
                  className="object-cover"
                />
              </div>
              <div className="px-[17px] pb-[18px] pt-[16px]">
                <p className="text-[11px] font-extrabold uppercase leading-normal text-[#ff7a00]">
                  FEATURED PROJECT
                </p>
                <p className="mt-[3px] text-[19px] font-extrabold leading-normal text-[#071a52]">
                  {featuredCard.title}
                </p>
                <p className="mt-[5px] text-[12px] font-normal leading-normal text-[#5b6472]">
                  {featuredCard.creatorLabel}
                </p>
              </div>
            </Link>
          </FadeUp>

          {/* More Projects Grid */}
          <FadeUp delay={0.1} className="mt-6">
            <h3 className="text-[17px] font-bold leading-normal text-[#111111]">
              More projects
            </h3>
            <div className="mt-3 grid grid-cols-2 gap-3">
              {moreProjects.map((project) => (
                <Link
                  key={project.id}
                  href={`/showcase/projects/${encodeURIComponent(project.slug)}`}
                  onClick={() => {
                    triggerHaptic(6);
                    setCached(`showcase:project:${project.slug}`, project);
                  }}
                  className="native-press block"
                >
                  <div className="relative h-[116px] w-full overflow-hidden rounded-[20px] bg-[#f4f6fb]">
                    <Image
                      src={project.coverImageUrl}
                      alt={project.title}
                      fill
                      unoptimized
                      className="object-cover"
                    />
                  </div>
                  <p className="mt-[10px] truncate text-[13px] font-bold leading-normal text-[#111111]">
                    {project.title}
                  </p>
                  <p className="mt-[2px] truncate text-[11px] font-normal leading-normal text-[#5b6472]">
                    {project.creatorLabel}
                  </p>
                </Link>
              ))}
            </div>
          </FadeUp>
        </PullToRefresh>

        {/* Bottom Primary CTA */}
        <div className="pwa-safe-bottom shrink-0 bg-white/95 px-6 pb-6 pt-3 backdrop-blur-md">
          <Link
            href="/showcase/competitions"
            onClick={() => triggerHaptic(8)}
            className="native-press flex h-[56px] w-full items-center justify-center rounded-[18px] bg-[#071a52] text-[15px] font-bold text-white"
          >
            View competitions
          </Link>
        </div>
      </MobileShell>
    </PhaseGate>
  );
}

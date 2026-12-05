"use client";

import { AnimatePresence, motion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import { FadeUp, SPRING_SNAPPY } from "@/components/motion/primitives";
import { PullToRefresh } from "@/components/native/pull-to-refresh";
import { triggerHaptic } from "@/components/navigation/page-top-bar";
import { PhaseGate } from "@/components/providers/phase-provider";
import {
  ApiError,
  showcaseApi,
  type ShowcaseProjectRecord,
} from "@/lib/api-showcase";
import { getCached, invalidateCache, setCached } from "@/lib/client-cache";
import { cn } from "@/lib/utils";

const FALLBACK_PROJECTS: Record<string, ShowcaseProjectRecord> = {
  "line-follower-robot": {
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
  },
  "solar-study-lamp": {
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
  "tank-level-alarm": {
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
};

export default function ShowcaseProjectDetailPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const slug = params?.slug ?? "";

  const [project, setProject] = useState<ShowcaseProjectRecord | null>(
    () => FALLBACK_PROJECTS[slug] ?? null
  );
  const [loading, setLoading] = useState(() => !FALLBACK_PROJECTS[slug]);
  const [toggling, setToggling] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((curr) => (curr === message ? null : curr));
    }, 2600);
  }, []);

  const loadProject = useCallback(
    async (isPull = false) => {
      if (!slug) return;
      try {
        const res = await showcaseApi.getProject(slug);
        setProject(res.project);
        setCached(`showcase:project:${slug}`, res.project);
        if (isPull) triggerHaptic(6);
      } catch {
        if (isPull) showToast("Could not refresh project.");
      } finally {
        setLoading(false);
      }
    },
    [slug, showToast]
  );

  useEffect(() => {
    if (!slug) return;
    let active = true;
    (async () => {
      const cached = getCached<ShowcaseProjectRecord>(
        `showcase:project:${slug}`
      );
      if (active && cached) {
        setProject(cached);
        setLoading(false);
      }
      if (active) await loadProject(false);
    })();
    return () => {
      active = false;
    };
  }, [slug, loadProject]);

  const handleToggleApplause = async () => {
    if (!project || toggling) return;
    setToggling(true);
    triggerHaptic(10);

    const prevApplauded = project.isApplauded;
    const prevCount = project.applauseCount;
    const nextApplauded = !prevApplauded;
    const nextCount = Math.max(0, prevCount + (nextApplauded ? 1 : -1));

    const optimistic: ShowcaseProjectRecord = {
      ...project,
      isApplauded: nextApplauded,
      applauseCount: nextCount,
    };
    setProject(optimistic);
    setCached(`showcase:project:${project.slug}`, optimistic);

    try {
      const res = await showcaseApi.toggleApplause(project.slug);
      const synced: ShowcaseProjectRecord = {
        ...project,
        isApplauded: res.isApplauded,
        applauseCount: res.applauseCount,
      };
      setProject(synced);
      setCached(`showcase:project:${project.slug}`, synced);
      invalidateCache("showcase:overview");
    } catch (err) {
      // Revert optimistic state
      const reverted: ShowcaseProjectRecord = {
        ...project,
        isApplauded: prevApplauded,
        applauseCount: prevCount,
      };
      setProject(reverted);
      setCached(`showcase:project:${project.slug}`, reverted);

      if (err instanceof ApiError && err.status === 401) {
        showToast("Please sign in to applaud projects.");
        window.setTimeout(() => router.push("/login"), 900);
      } else {
        showToast("Could not update applause right now.");
      }
    } finally {
      setToggling(false);
    }
  };

  return (
    <PhaseGate minPhase={9} title="Innovation Showcase Paused">
      <MobileShell
        surface="white"
        fixedLayout
        bleedTop
        bleedBottom
        enableSwipeBack
        swipeBackHref="/showcase"
      >
        <PullToRefresh
          onRefresh={() => loadProject(true)}
          scrollKey={`showcase:project:${slug}`}
          topBgClass="bg-[#1b1e23]"
          spinnerTone="light"
          className="pb-6"
        >
          {/* Full-Bleed Hero Cover */}
          <div className="relative h-[330px] w-full shrink-0 overflow-hidden bg-[#1b1e23]">
            {project?.heroImageUrl ? (
              <Image
                src={project.heroImageUrl}
                alt={project.title}
                fill
                unoptimized
                priority
                className="object-cover"
              />
            ) : null}

            {/* Floating Back + Home Buttons */}
            <div className="pwa-safe-top absolute inset-x-0 top-0 z-20 flex items-center justify-between px-6 pt-3">
              <button
                type="button"
                aria-label="Go back"
                onClick={() => {
                  triggerHaptic(6);
                  router.push("/showcase");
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
          </div>

          {/* Body Content */}
          {loading && !project ? (
            <div className="px-6 pt-6">
              <div className="h-3 w-20 animate-pulse rounded bg-[#eef1f7]" />
              <div className="mt-3 h-7 w-56 animate-pulse rounded bg-[#eef1f7]" />
              <div className="mt-4 h-16 w-full animate-pulse rounded bg-[#eef1f7]" />
            </div>
          ) : project ? (
            <div className="px-6 pt-6">
              <FadeUp>
                <p className="text-[11px] font-extrabold uppercase leading-normal text-[#0a47c2]">
                  {project.category}
                </p>
                <h1 className="mt-[6px] text-[25px] font-extrabold leading-[1.2] tracking-[-0.5px] text-[#071a52]">
                  {project.title}
                </h1>
                <p className="mt-[14px] text-[14px] font-normal leading-[1.52] text-[#333a46]">
                  {project.summary}
                </p>
              </FadeUp>

              {/* Team Avatars */}
              {project.teamMembers.length > 0 && (
                <FadeUp delay={0.06} className="mt-[30px]">
                  <h2 className="text-[16px] font-bold leading-normal text-[#111111]">
                    The team
                  </h2>
                  <div className="mt-3 flex items-center">
                    {project.teamMembers.map((member, index) => (
                      <div
                        key={`${member.initials}-${index}`}
                        title={member.name}
                        className={cn(
                          "relative size-[48px] shrink-0 overflow-hidden rounded-[24px] border-[3px] border-white bg-[#eaf0fd]",
                          index > 0 && "-ml-[12px]"
                        )}
                      >
                        <Image
                          src="/assets/showcase/team-sprite.png"
                          alt={member.name}
                          width={192}
                          height={144}
                          unoptimized
                          className="pointer-events-none absolute h-[300%] w-[400%] max-w-none"
                          style={{
                            left: `${-member.spriteCol * 100}%`,
                            top: `${-member.spriteRow * 100}%`,
                          }}
                        />
                      </div>
                    ))}
                  </div>
                </FadeUp>
              )}

              {/* Tags */}
              {project.tags.length > 0 && (
                <FadeUp delay={0.1} className="mt-[26px] flex flex-wrap gap-[10px]">
                  {project.tags.map((tag) => (
                    <span
                      key={tag}
                      className="flex h-[34px] min-w-[94px] items-center justify-center rounded-[17px] bg-[#f4f6fb] px-4 text-[12px] font-bold text-[#5b6472]"
                    >
                      {tag}
                    </span>
                  ))}
                </FadeUp>
              )}
            </div>
          ) : (
            <div className="px-6 py-12 text-center">
              <p className="text-[16px] font-bold text-[#071a52]">
                Project not found
              </p>
              <Link
                href="/showcase"
                className="mt-4 inline-flex h-[44px] items-center justify-center rounded-[14px] bg-[#0a47c2] px-5 text-[14px] font-bold text-white"
              >
                Back to Showcase
              </Link>
            </div>
          )}
        </PullToRefresh>

        {/* Bottom Applaud CTA Bar (27 / 27b) */}
        {project && (
          <div className="pwa-safe-bottom shrink-0 bg-white px-6 pb-6 pt-3">
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              transition={SPRING_SNAPPY}
              disabled={toggling}
              onClick={() => void handleToggleApplause()}
              className={cn(
                "flex h-[56px] w-full cursor-pointer items-center justify-center gap-[10px] rounded-[18px] text-[15px] font-bold text-[#111111] transition-colors",
                project.isApplauded ? "bg-[#ff7a00]" : "bg-[#fff1e3]"
              )}
            >
              <Image
                src={
                  project.isApplauded
                    ? "/assets/showcase/icon-heart-filled.svg"
                    : "/assets/showcase/icon-heart-outline.svg"
                }
                alt=""
                width={22}
                height={22}
                unoptimized
                className="size-[22px]"
              />
              <span>
                {project.isApplauded
                  ? `Applauded · ${project.applauseCount}`
                  : `Applaud · ${project.applauseCount}`}
              </span>
            </motion.button>
          </div>
        )}

        {/* Toast feedback */}
        <AnimatePresence>
          {toast && (
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 16 }}
              className="pointer-events-none fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-full bg-[#071a52] px-4 py-2 text-[12px] font-semibold text-white shadow-lg"
            >
              {toast}
            </motion.div>
          )}
        </AnimatePresence>
      </MobileShell>
    </PhaseGate>
  );
}

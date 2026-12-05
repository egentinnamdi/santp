"use client";

import { motion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import { FadeUp, SPRING_SNAPPY } from "@/components/motion/primitives";
import { PullToRefresh } from "@/components/native/pull-to-refresh";
import { triggerHaptic } from "@/components/navigation/page-top-bar";
import { PhaseGate } from "@/components/providers/phase-provider";
import {
  careersApi,
  type JobListingItem,
  type JobListingType,
  type TalentProfileItem,
} from "@/lib/api-careers";
import { getCached, setCached } from "@/lib/client-cache";
import { cn } from "@/lib/utils";

type CareersTab = "job" | "it_placement" | "skills";

function parseTab(raw: string | null): CareersTab {
  if (raw === "it_placement" || raw === "placements") return "it_placement";
  if (raw === "skills" || raw === "talents") return "skills";
  return "job";
}

function CareersHubContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tab = parseTab(searchParams.get("tab"));

  const [jobsByType, setJobsByType] = useState<
    Record<JobListingType, JobListingItem[]>
  >({
    job: [],
    it_placement: [],
  });
  const [talents, setTalents] = useState<TalentProfileItem[]>([]);
  const [skillQuery, setSkillQuery] = useState("");
  const [loadingJobs, setLoadingJobs] = useState(true);
  const [loadingTalents, setLoadingTalents] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const switchTab = useCallback(
    (next: CareersTab) => {
      triggerHaptic(6);
      const url = next === "job" ? "/careers" : `/careers?tab=${next}`;
      router.replace(url, { scroll: false });
    },
    [router]
  );

  const loadJobs = useCallback(
    async (listingType: JobListingType, isPull = false) => {
      try {
        setErrorMessage(null);
        const res = await careersApi.listJobs({ type: listingType });
        setJobsByType((prev) => ({ ...prev, [listingType]: res.jobs }));
        setCached(`careers:jobs:${listingType}`, res.jobs);
        if (isPull) triggerHaptic(6);
      } catch {
        setErrorMessage("Could not load roles right now.");
      } finally {
        setLoadingJobs(false);
      }
    },
    []
  );

  const loadTalents = useCallback(async (isPull = false) => {
    try {
      setErrorMessage(null);
      const res = await careersApi.listTalents();
      setTalents(res.talents);
      setCached("careers:talents", res.talents);
      if (isPull) triggerHaptic(6);
    } catch {
      setErrorMessage("Could not load skills right now.");
    } finally {
      setLoadingTalents(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const cachedJobs = getCached<JobListingItem[]>("careers:jobs:job");
      const cachedPlacements = getCached<JobListingItem[]>(
        "careers:jobs:it_placement"
      );
      const cachedTalents = getCached<TalentProfileItem[]>("careers:talents");

      if (active) {
        if (cachedJobs || cachedPlacements) {
          setJobsByType({
            job: cachedJobs ?? [],
            it_placement: cachedPlacements ?? [],
          });
          setLoadingJobs(false);
        }
        if (cachedTalents) {
          setTalents(cachedTalents);
          setLoadingTalents(false);
        }
      }

      if (active) {
        await Promise.all([
          loadJobs("job", false),
          loadJobs("it_placement", false),
          loadTalents(false),
        ]);
      }
    })();

    return () => {
      active = false;
    };
  }, [loadJobs, loadTalents]);

  const activeJobs = useMemo(() => {
    if (tab === "it_placement") return jobsByType.it_placement;
    return jobsByType.job;
  }, [jobsByType, tab]);

  const filteredTalents = useMemo(() => {
    const q = skillQuery.trim().toLowerCase();
    if (!q) return talents;
    return talents.filter((t) => {
      const haystack = [
        t.fullName,
        t.roleTitle,
        t.department ?? "",
        t.bio,
        ...t.skills,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [talents, skillQuery]);

  const handleRefresh = useCallback(async () => {
    if (tab === "skills") {
      await loadTalents(true);
    } else {
      await loadJobs(tab, true);
    }
  }, [loadJobs, loadTalents, tab]);

  if (tab === "skills") {
    return (
      <MobileShell
        surface="white"
        fixedLayout
        bleedTop
        bleedBottom
        enableSwipeBack
        swipeBackHref="/careers"
      >
        {/* 49 Skills for hire — Top Bar */}
        <header className="native-chrome pwa-safe-top z-30 flex shrink-0 items-center justify-between bg-white/95 px-6 pb-3 backdrop-blur-md">
          <button
            type="button"
            aria-label="Back to Careers"
            onClick={() => switchTab("job")}
            className="native-press flex size-[44px] shrink-0 cursor-pointer items-center justify-center rounded-[22px] border border-[#e6e9f0] bg-white"
          >
            <Image
              src="/assets/careers/icon-back.svg"
              alt=""
              width={24}
              height={24}
              unoptimized
              className="size-[24px]"
            />
          </button>

          <h1 className="truncate px-3 text-center text-[17px] font-bold text-[#111111]">
            Skills for hire
          </h1>

          <div className="size-[44px] shrink-0" aria-hidden="true" />
        </header>

        <PullToRefresh
          onRefresh={handleRefresh}
          scrollKey="careers-skills"
          className="px-6 pb-8 pt-3"
        >
          {/* Search Input */}
          <FadeUp>
            <div className="relative">
              <input
                type="search"
                value={skillQuery}
                onChange={(e) => setSkillQuery(e.target.value)}
                placeholder="Search a skill"
                aria-label="Search a skill"
                className="h-[50px] w-full rounded-[16px] bg-[#f4f6fb] px-[18px] text-[13px] font-normal text-[#111111] placeholder:text-[#5b6472] outline-none transition-shadow focus:ring-2 focus:ring-[#0a47c2]/25"
              />
            </div>
          </FadeUp>

          {errorMessage && (
            <p className="mt-4 rounded-[14px] bg-[#fff1e3] px-4 py-3 text-[12px] font-semibold text-[#7a3a00]">
              {errorMessage}
            </p>
          )}

          {/* 2-Column Talent Grid */}
          {loadingTalents && talents.length === 0 ? (
            <div className="mt-[22px] grid grid-cols-2 gap-[12px]">
              {[0, 1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="h-[202px] animate-pulse rounded-[24px] bg-[#f4f6fb]"
                />
              ))}
            </div>
          ) : filteredTalents.length === 0 ? (
            <div className="mt-[28px] rounded-[24px] bg-[#f4f6fb] px-6 py-10 text-center">
              <p className="text-[14px] font-bold text-[#111111]">
                No matching skills found
              </p>
              <button
                type="button"
                onClick={() => setSkillQuery("")}
                className="native-press mt-4 inline-flex h-[34px] cursor-pointer items-center justify-center rounded-full bg-white px-4 text-[12px] font-bold text-[#0a47c2]"
              >
                Clear search
              </button>
            </div>
          ) : (
            <div className="mt-[22px] grid grid-cols-2 gap-[12px]">
              {filteredTalents.map((talent, index) => (
                <FadeUp key={talent.id} delay={index * 0.04}>
                  <Link
                    href={`/careers/talent/${encodeURIComponent(talent.slug)}`}
                    onClick={() => triggerHaptic(6)}
                    className="native-press flex h-[202px] flex-col items-center rounded-[24px] bg-[#f4f6fb] px-3 pt-[22px]"
                  >
                    <div className="size-[72px] shrink-0 overflow-hidden rounded-[36px] bg-white">
                      <Image
                        src={talent.avatarUrl}
                        alt={talent.fullName}
                        width={72}
                        height={72}
                        unoptimized
                        className="size-full object-cover"
                      />
                    </div>
                    <p className="mt-[14px] w-full truncate text-center text-[14px] font-bold leading-normal text-[#111111]">
                      {talent.fullName}
                    </p>
                    <p className="mt-[4px] w-full truncate text-center text-[11px] font-normal leading-normal text-[#5b6472]">
                      {talent.roleTitle}
                    </p>
                    <span className="mt-[14px] inline-flex h-[26px] w-[100px] items-center justify-center rounded-[13px] bg-white text-[11px] font-bold text-[#0a47c2]">
                      View profile
                    </span>
                  </Link>
                </FadeUp>
              ))}
            </div>
          )}
        </PullToRefresh>
      </MobileShell>
    );
  }

  return (
    <MobileShell
      surface="white"
      fixedLayout
      bleedTop
      bleedBottom
      enableSwipeBack
      swipeBackHref="/home"
    >
      {/* 45 Careers · Jobs / 45b IT placements — Top Bar */}
      <header className="native-chrome pwa-safe-top z-30 flex shrink-0 items-center justify-between bg-white/95 px-6 pb-3 backdrop-blur-md">
        <Link
          href="/home"
          aria-label="Go back"
          onClick={() => triggerHaptic(6)}
          className="native-press flex size-[44px] shrink-0 items-center justify-center rounded-[22px] border border-[#e6e9f0] bg-white"
        >
          <Image
            src="/assets/careers/icon-back.svg"
            alt=""
            width={24}
            height={24}
            unoptimized
            className="size-[24px]"
          />
        </Link>

        <h1 className="truncate px-3 text-center text-[17px] font-bold text-[#111111]">
          Careers
        </h1>

        <Link
          href="/careers/post"
          aria-label="Post a job"
          onClick={() => triggerHaptic(6)}
          className="native-press flex size-[44px] shrink-0 items-center justify-center rounded-[22px] bg-[#ff7a00]"
        >
          <Image
            src="/assets/careers/icon-plus.svg"
            alt=""
            width={22}
            height={22}
            unoptimized
            className="size-[22px]"
          />
        </Link>
      </header>

      <PullToRefresh
        onRefresh={handleRefresh}
        scrollKey={`careers-${tab}`}
        className="px-6 pb-6 pt-2"
      >
        {/* Headline */}
        <FadeUp>
          <h2 className="text-[28px] font-extrabold leading-[1.2] tracking-[-0.56px] text-[#071a52]">
            Find work that
            <br />
            fits your skill.
          </h2>
        </FadeUp>

        {/* Segmented Control: Jobs | IT placements */}
        <FadeUp delay={0.04}>
          <div
            role="tablist"
            aria-label="Opportunity type"
            className="mt-[20px] grid h-[46px] grid-cols-2 rounded-[14px] bg-[#f4f6fb] p-[4px]"
          >
            {(
              [
                { id: "job", label: "Jobs" },
                { id: "it_placement", label: "IT placements" },
              ] as const
            ).map((item) => {
              const isActive = tab === item.id;
              return (
                <button
                  key={item.id}
                  role="tab"
                  type="button"
                  aria-selected={isActive}
                  onClick={() => switchTab(item.id)}
                  className={cn(
                    "relative z-10 flex h-[38px] cursor-pointer items-center justify-center rounded-[11px] text-[13px] font-bold transition-colors",
                    isActive ? "text-white" : "text-[#5b6472]"
                  )}
                >
                  {isActive && (
                    <motion.span
                      layoutId="careers-segmented-pill"
                      transition={SPRING_SNAPPY}
                      className="absolute inset-0 -z-10 rounded-[11px] bg-[#071a52]"
                    />
                  )}
                  {item.label}
                </button>
              );
            })}
          </div>
        </FadeUp>

        {errorMessage && (
          <p className="mt-4 rounded-[14px] bg-[#fff1e3] px-4 py-3 text-[12px] font-semibold text-[#7a3a00]">
            {errorMessage}
          </p>
        )}

        {/* Role Cards */}
        {loadingJobs && activeJobs.length === 0 ? (
          <div className="mt-[22px] space-y-[14px]">
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className="h-[114px] animate-pulse rounded-[22px] border border-[#e6e9f0] bg-[#f4f6fb]/60"
              />
            ))}
          </div>
        ) : activeJobs.length === 0 ? (
          <div className="mt-[22px] rounded-[22px] border border-[#e6e9f0] bg-[#f4f6fb] px-6 py-10 text-center">
            <p className="text-[14px] font-bold text-[#111111]">
              No open roles yet
            </p>
          </div>
        ) : (
          <div className="mt-[22px] space-y-[14px]">
            {activeJobs.map((job, index) => (
              <FadeUp key={job.id} delay={index * 0.04}>
                <Link
                  href={`/careers/jobs/${encodeURIComponent(job.slug)}`}
                  onClick={() => triggerHaptic(6)}
                  className="native-press block rounded-[22px] border border-[#e6e9f0] bg-white p-[15px]"
                >
                  <div className="flex items-center gap-[12px]">
                    <div
                      className="flex size-[48px] shrink-0 items-center justify-center rounded-[15px] text-[13px] font-extrabold"
                      style={{
                        backgroundColor: job.logoBg,
                        color: job.logoTextColor,
                      }}
                    >
                      {job.logoInitials}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12px] font-medium leading-normal text-[#5b6472]">
                        {job.company}
                      </p>
                      <p className="mt-[2px] truncate text-[14px] font-bold leading-normal text-[#111111]">
                        {job.title}
                      </p>
                    </div>
                  </div>

                  <div className="mt-[12px] flex items-center justify-between gap-3">
                    <span className="inline-flex h-[26px] min-w-[160px] items-center justify-center rounded-[13px] bg-[#f4f6fb] px-3 text-[11px] font-bold text-[#5b6472]">
                      {job.location} · {job.workMode}
                    </span>
                    <span className="text-[12px] font-bold text-[#0a47c2]">
                      {job.hasApplied ? "Applied" : "View"}
                    </span>
                  </div>
                </Link>
              </FadeUp>
            ))}
          </div>
        )}
      </PullToRefresh>

      {/* Bottom Sticky Button: Browse skills for hire */}
      <div className="pwa-safe-bottom shrink-0 bg-white/95 px-6 pb-5 pt-3 backdrop-blur-md">
        <button
          type="button"
          onClick={() => switchTab("skills")}
          className="native-press flex h-[56px] w-full cursor-pointer items-center justify-center rounded-[18px] bg-[#071a52] text-[15px] font-bold text-white"
        >
          Browse skills for hire
        </button>
      </div>
    </MobileShell>
  );
}

export default function CareersPage() {
  return (
    <PhaseGate minPhase={12} title="Careers Paused">
      <Suspense
        fallback={
          <MobileShell surface="white" fixedLayout bleedTop bleedBottom>
            <div className="flex flex-1 items-center justify-center">
              <div className="size-8 animate-spin rounded-full border-2 border-[#e6e9f0] border-t-[#071a52]" />
            </div>
          </MobileShell>
        }
      >
        <CareersHubContent />
      </Suspense>
    </PhaseGate>
  );
}

"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import { FadeUp, ScalePop } from "@/components/motion/primitives";
import { PullToRefresh } from "@/components/native/pull-to-refresh";
import {
  PageTopBar,
  triggerHaptic,
} from "@/components/navigation/page-top-bar";
import { PhaseGate } from "@/components/providers/phase-provider";
import {
  ApiError,
  healthSportsApi,
  type SportsTeamItem,
} from "@/lib/api-health-sports";
import { getCached, invalidateCache, setCached } from "@/lib/client-cache";

function TeamDetailContent() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const slug = typeof params?.slug === "string" ? params.slug : "";

  const [team, setTeam] = useState<SportsTeamItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [requiresAuth, setRequiresAuth] = useState(false);

  const loadTeam = useCallback(
    async (isPull = false) => {
      if (!slug) return;
      try {
        setErrorMessage(null);
        const res = await healthSportsApi.getTeam(slug);
        setTeam(res.team);
        setCached(`health-sports:team:${slug}`, res.team);
        if (isPull) triggerHaptic(6);
      } catch (err) {
        if (err instanceof ApiError && err.status === 404) {
          setErrorMessage("Team not found.");
        } else {
          setErrorMessage("Could not load team details right now.");
        }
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
      const cached = getCached<SportsTeamItem>(`health-sports:team:${slug}`);
      if (active && cached) {
        setTeam(cached);
        setLoading(false);
      }
      if (active) {
        await loadTeam(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [slug, loadTeam]);

  const handleJoin = async () => {
    if (!team || submitting) return;
    triggerHaptic(8);
    setSubmitting(true);
    setErrorMessage(null);
    setRequiresAuth(false);

    try {
      const res = await healthSportsApi.joinTeam(team.slug);
      setTeam(res.team);
      invalidateCache("health-sports:");
      setCached(`health-sports:team:${team.slug}`, res.team);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setRequiresAuth(true);
        setErrorMessage("Sign in to send a join request.");
      } else if (err instanceof ApiError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("Could not send request. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (loading && !team) {
    return (
      <MobileShell
        surface="white"
        fixedLayout
        bleedTop
        bleedBottom
        enableSwipeBack
        swipeBackHref="/health-sports/teams"
      >
        <div className="h-[360px] w-full shrink-0 animate-pulse bg-[#e6e9f0]" />
        <div className="space-y-3 px-6 pt-7">
          <div className="h-5 w-48 animate-pulse rounded bg-[#f4f6fb]" />
          <div className="h-10 w-full animate-pulse rounded bg-[#f4f6fb]" />
          <div className="mt-6 h-[56px] w-full animate-pulse rounded-[14px] bg-[#f4f6fb]" />
          <div className="h-[56px] w-full animate-pulse rounded-[14px] bg-[#f4f6fb]" />
          <div className="h-[56px] w-full animate-pulse rounded-[14px] bg-[#f4f6fb]" />
        </div>
      </MobileShell>
    );
  }

  if (!team) {
    return (
      <MobileShell
        surface="white"
        fixedLayout
        bleedTop
        bleedBottom
        enableSwipeBack
        swipeBackHref="/health-sports/teams"
      >
        <PageTopBar title="Teams" backHref="/health-sports/teams" showHome />
        <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
          <p className="text-[16px] font-bold text-[#071a52]">
            {errorMessage || "Team not found."}
          </p>
          <Link
            href="/health-sports/teams"
            onClick={() => triggerHaptic(6)}
            className="native-press mt-6 flex h-[56px] w-full items-center justify-center rounded-[16px] bg-[#0a47c2] text-[15px] font-bold text-white"
          >
            Back to teams
          </Link>
        </div>
      </MobileShell>
    );
  }

  // 70b Join request sent state
  if (team.hasRequested) {
    return (
      <MobileShell
        surface="white"
        fixedLayout
        bleedTop
        bleedBottom
        enableSwipeBack
        swipeBackHref="/health-sports/teams"
      >
        <PageTopBar backHref="/health-sports/teams" showHome />

        <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
          <ScalePop>
            <div className="relative flex size-[120px] items-center justify-center">
              <Image
                src="/assets/health-sports/icon-success-circle.svg"
                alt=""
                width={120}
                height={120}
                unoptimized
                className="size-[120px]"
              />
              <Image
                src="/assets/health-sports/icon-success-check.svg"
                alt=""
                width={56}
                height={56}
                unoptimized
                className="absolute size-[56px]"
              />
            </div>
          </ScalePop>

          <FadeUp delay={0.08}>
            <h1 className="mt-[40px] text-[26px] font-extrabold leading-normal text-[#071a52]">
              Request sent.
            </h1>
          </FadeUp>

          <FadeUp delay={0.14}>
            <p className="mt-[10px] max-w-[302px] text-[13px] font-normal leading-normal text-[#5b6472]">
              The team captain will reply in your chats.
            </p>
          </FadeUp>
        </div>

        <div className="pwa-safe-bottom shrink-0 space-y-[12px] bg-white px-6 pb-5 pt-3">
          <Link
            href="/chats"
            onClick={() => triggerHaptic(6)}
            className="native-press flex h-[56px] w-full items-center justify-center rounded-[16px] bg-[#0a47c2] text-[15px] font-bold text-white"
          >
            Open chats
          </Link>
          <Link
            href="/health-sports/teams"
            onClick={() => triggerHaptic(6)}
            className="native-press flex h-[56px] w-full items-center justify-center rounded-[16px] bg-[#eaf0fd] text-[15px] font-bold text-[#0a47c2]"
          >
            Back to teams
          </Link>
        </div>
      </MobileShell>
    );
  }

  // 70 Team detail state
  return (
    <MobileShell
      surface="white"
      fixedLayout
      bleedTop
      bleedBottom
      enableSwipeBack
      swipeBackHref="/health-sports/teams"
    >
      <PullToRefresh
        onRefresh={() => loadTeam(true)}
        scrollKey={`health-sports-team-${slug}`}
        topBgClass="bg-[#071a52]"
        spinnerTone="light"
        className="pb-6"
      >
        {/* Full-Bleed Hero */}
        <div className="relative h-[360px] w-full overflow-hidden">
          <Image
            src={team.imageUrl}
            alt={team.name}
            fill
            unoptimized
            priority
            className="object-cover"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage:
                "linear-gradient(180deg, rgba(7, 26, 82, 0.75) 0%, rgba(7, 26, 82, 0) 40%, rgba(7, 26, 82, 0) 55%, rgba(7, 26, 82, 0.85) 100%)",
            }}
          />

          {/* Floating Back & Home Controls */}
          <div className="pwa-safe-top absolute inset-x-0 top-0 z-20 flex items-center justify-between px-6">
            <Link
              href="/health-sports/teams"
              aria-label="Go back"
              onClick={() => triggerHaptic(6)}
              className="native-press flex size-[44px] items-center justify-center rounded-[22px] border border-[#e6e9f0] bg-white"
            >
              <Image
                src="/assets/health-sports/icon-back.svg"
                alt=""
                width={24}
                height={24}
                unoptimized
                className="size-[24px]"
              />
            </Link>

            <Link
              href="/home"
              aria-label="Home"
              onClick={() => triggerHaptic(6)}
              className="native-press flex size-[44px] items-center justify-center rounded-[22px] border border-[#e6e9f0] bg-white"
            >
              <Image
                src="/assets/health-sports/icon-home.svg"
                alt=""
                width={20}
                height={20}
                unoptimized
                className="size-[20px]"
              />
            </Link>
          </div>

          <h1 className="absolute inset-x-6 bottom-[24px] text-[28px] font-extrabold leading-normal text-white">
            {team.name}
          </h1>
        </div>

        {/* Team Details Body */}
        <div className="px-6 pt-[28px]">
          <FadeUp>
            <p className="text-[14px] font-bold leading-normal text-[#111111]">
              {team.scheduleLabel}
            </p>
            <p className="mt-[6px] text-[13px] font-normal leading-normal text-[#5b6472]">
              {team.description}
            </p>
          </FadeUp>

          <FadeUp delay={0.06}>
            <div className="mt-[28px] space-y-[10px]">
              <div className="flex h-[56px] items-center justify-between gap-3 rounded-[14px] bg-[#f4f6fb] px-[16px] text-[12px]">
                <span className="font-normal text-[#5b6472]">Venue</span>
                <span className="truncate text-right font-bold text-[#111111]">
                  {team.venue}
                </span>
              </div>

              <div className="flex h-[56px] items-center justify-between gap-3 rounded-[14px] bg-[#f4f6fb] px-[16px] text-[12px]">
                <span className="font-normal text-[#5b6472]">Coach</span>
                <span className="truncate text-right font-bold text-[#111111]">
                  {team.coachName}
                </span>
              </div>

              <div className="flex h-[56px] items-center justify-between gap-3 rounded-[14px] bg-[#f4f6fb] px-[16px] text-[12px]">
                <span className="font-normal text-[#5b6472]">Next match</span>
                <span className="truncate text-right font-bold text-[#111111]">
                  {team.nextMatchLabel}
                </span>
              </div>
            </div>
          </FadeUp>

          {errorMessage && (
            <div className="mt-4 flex items-center justify-between gap-3 rounded-[14px] bg-[#fff1e3] px-4 py-3 text-[12px] font-semibold text-[#7a3b00]">
              <span>{errorMessage}</span>
              {requiresAuth && (
                <button
                  type="button"
                  onClick={() => router.push("/login")}
                  className="shrink-0 cursor-pointer font-bold text-[#0a47c2] underline"
                >
                  Sign in
                </button>
              )}
            </div>
          )}
        </div>
      </PullToRefresh>

      {/* Bottom Sticky Button: Ask to join */}
      <div className="pwa-safe-bottom shrink-0 bg-white/95 px-6 pb-5 pt-3 backdrop-blur-md">
        <button
          type="button"
          disabled={submitting}
          onClick={() => void handleJoin()}
          className="native-press flex h-[56px] w-full cursor-pointer items-center justify-center rounded-[16px] bg-[#ff7a00] text-[15px] font-bold text-[#111111] disabled:opacity-60"
        >
          {submitting ? "Sending..." : "Ask to join"}
        </button>
      </div>
    </MobileShell>
  );
}

export default function TeamDetailPage() {
  return (
    <PhaseGate minPhase={13} title="Team Paused">
      <TeamDetailContent />
    </PhaseGate>
  );
}

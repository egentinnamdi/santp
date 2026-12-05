"use client";

import { motion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import { FadeUp, STANDARD_EASE } from "@/components/motion/primitives";
import { PullToRefresh } from "@/components/native/pull-to-refresh";
import { triggerHaptic } from "@/components/navigation/page-top-bar";
import { PhaseGate } from "@/components/providers/phase-provider";
import {
  ApiError,
  healthSportsApi,
  type FitnessChallengeItem,
} from "@/lib/api-health-sports";
import { getCached, invalidateCache, setCached } from "@/lib/client-cache";
import { cn } from "@/lib/utils";

const FALLBACK_CHALLENGE: FitnessChallengeItem = {
  id: "fallback",
  slug: "30-day-move-challenge",
  title: "30-day move challenge",
  description: "Walk or jog for 20 minutes a day, at your own pace.",
  safetyNote:
    "Stop if you feel unwell, and check with a health worker if unsure.",
  durationDays: 30,
  heroImageUrl: "/assets/health-sports/photo-athletics.png",
  isActive: true,
  hasJoined: false,
  currentDay: 0,
  participantCount: 0,
  joinedAt: null,
};

function FitnessChallengeContent() {
  const router = useRouter();
  const [challenge, setChallenge] =
    useState<FitnessChallengeItem>(FALLBACK_CHALLENGE);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [requiresAuth, setRequiresAuth] = useState(false);

  const loadChallenge = useCallback(async (isPull = false) => {
    try {
      setErrorMessage(null);
      const res = await healthSportsApi.getChallenge();
      setChallenge(res.challenge);
      setCached("health-sports:challenge", res.challenge);
      if (isPull) triggerHaptic(6);
    } catch {
      // Keep fallback or cached challenge visible
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const cached = getCached<FitnessChallengeItem>("health-sports:challenge");
      if (active && cached) {
        setChallenge(cached);
      }
      if (active) {
        await loadChallenge(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [loadChallenge]);

  const handleJoin = async () => {
    if (submitting) return;
    triggerHaptic(8);
    setSubmitting(true);
    setErrorMessage(null);
    setRequiresAuth(false);

    try {
      const res = await healthSportsApi.joinChallenge(challenge.slug);
      setChallenge(res.challenge);
      invalidateCache("health-sports:");
      setCached("health-sports:challenge", res.challenge);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setRequiresAuth(true);
        setErrorMessage("Sign in to join the challenge.");
      } else if (err instanceof ApiError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("Could not join right now. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const progressWidth = challenge.hasJoined
    ? `${Math.max(4.6, Math.min(100, (challenge.currentDay / Math.max(1, challenge.durationDays)) * 100))}%`
    : "2px";

  return (
    <MobileShell
      surface="white"
      fixedLayout
      bleedTop
      bleedBottom
      enableSwipeBack
      swipeBackHref="/health-sports"
    >
      <PullToRefresh
        onRefresh={() => loadChallenge(true)}
        scrollKey="health-sports-challenge"
        topBgClass="bg-[#071a52]"
        spinnerTone="light"
        className="pb-6"
      >
        {/* Full-Bleed Hero */}
        <div className="relative h-[330px] w-full overflow-hidden">
          <Image
            src={challenge.heroImageUrl}
            alt={challenge.title}
            fill
            unoptimized
            priority
            className="object-cover object-top"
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
              href="/health-sports"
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

          <h1 className="absolute inset-x-6 bottom-[18px] text-[24px] font-extrabold leading-normal text-white">
            {challenge.title}
          </h1>
        </div>

        {/* Body */}
        <div className="px-6 pt-[24px]">
          <FadeUp>
            <p className="text-[13px] font-normal leading-normal text-[#5b6472]">
              {challenge.description}
            </p>
          </FadeUp>

          {/* Progress Card: 72 Not started -> 72b Joined */}
          <FadeUp delay={0.05}>
            <div
              className={cn(
                "mt-[22px] h-[110px] rounded-[18px] px-[18px] pt-[20px] transition-colors duration-300",
                challenge.hasJoined ? "bg-[#eaf0fd]" : "bg-[#f4f6fb]"
              )}
            >
              <p className="text-[18px] font-extrabold leading-normal text-[#071a52]">
                {challenge.hasJoined
                  ? `Day ${challenge.currentDay} of ${challenge.durationDays}`
                  : "Not started"}
              </p>
              <p className="mt-[4px] text-[12px] font-normal leading-normal text-[#5b6472]">
                {challenge.hasJoined
                  ? "You’re in. Log today’s walk."
                  : "Join to track your days"}
              </p>

              <div className="mt-[16px] h-[8px] w-full overflow-hidden rounded-[4px] bg-[#e6e9f0]">
                <motion.div
                  initial={false}
                  animate={{ width: progressWidth }}
                  transition={{ duration: 0.4, ease: STANDARD_EASE }}
                  className="h-full rounded-[4px] bg-[#ff7a00]"
                />
              </div>
            </div>
          </FadeUp>

          <FadeUp delay={0.1}>
            <p className="mt-[24px] text-[11px] font-normal leading-normal text-[#5b6472]">
              {challenge.safetyNote}
            </p>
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

      {/* Bottom Sticky Button */}
      <div className="pwa-safe-bottom shrink-0 bg-white/95 px-6 pb-5 pt-3 backdrop-blur-md">
        {challenge.hasJoined ? (
          <Link
            href="/health-sports"
            onClick={() => triggerHaptic(6)}
            className="native-press flex h-[56px] w-full items-center justify-center rounded-[16px] bg-[#0a47c2] text-[15px] font-bold text-white"
          >
            Back to Health &amp; sports
          </Link>
        ) : (
          <button
            type="button"
            disabled={submitting}
            onClick={() => void handleJoin()}
            className="native-press flex h-[56px] w-full cursor-pointer items-center justify-center rounded-[16px] bg-[#ff7a00] text-[15px] font-bold text-[#111111] disabled:opacity-60"
          >
            {submitting ? "Joining..." : "Join challenge"}
          </button>
        )}
      </div>
    </MobileShell>
  );
}

export default function FitnessChallengePage() {
  return (
    <PhaseGate minPhase={13} title="Fitness challenge Paused">
      <FitnessChallengeContent />
    </PhaseGate>
  );
}

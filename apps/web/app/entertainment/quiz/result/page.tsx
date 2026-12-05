"use client";

import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import { FadeUp, ScalePop } from "@/components/motion/primitives";
import { triggerHaptic } from "@/components/navigation/page-top-bar";
import { PhaseGate } from "@/components/providers/phase-provider";
import {
  entertainmentApi,
  readLastQuizResult,
} from "@/lib/api-entertainment";

function QuizResultContent() {
  const searchParams = useSearchParams();
  const queryScore = searchParams.get("score");
  const queryTotal = searchParams.get("total");

  const parsedScore =
    queryScore !== null ? Number.parseInt(queryScore, 10) : Number.NaN;
  const parsedTotal =
    queryTotal !== null ? Number.parseInt(queryTotal, 10) : Number.NaN;

  const [score, setScore] = useState<number>(
    Number.isFinite(parsedScore) ? parsedScore : 0
  );
  const [total, setTotal] = useState<number>(
    Number.isFinite(parsedTotal) && parsedTotal > 0 ? parsedTotal : 5
  );

  useEffect(() => {
    let active = true;
    (async () => {
      if (Number.isFinite(parsedScore) && Number.isFinite(parsedTotal)) {
        if (active) {
          setScore(parsedScore);
          setTotal(parsedTotal);
        }
        return;
      }

      const stored = readLastQuizResult();
      if (stored && active) {
        setScore(stored.score);
        setTotal(stored.total);
        return;
      }

      try {
        const res = await entertainmentApi.getActiveQuiz();
        if (res.latestAttempt && active) {
          setScore(res.latestAttempt.score);
          setTotal(res.latestAttempt.totalQuestions);
        } else if (active) {
          setTotal(res.quiz.questionsCount || 5);
        }
      } catch {
        // Keep defaults gracefully
      }
    })();
    return () => {
      active = false;
    };
  }, [parsedScore, parsedTotal]);

  const perfect = total > 0 && score === total;
  const subtitle = perfect
    ? "Perfect score. Come back for the next quiz."
    : score >= Math.ceil(total * 0.6)
      ? "Great score. Come back for the next quiz."
      : "Good try. Play again to beat your score.";

  return (
    <MobileShell
      surface="navy"
      fixedLayout
      bleedTop
      bleedBottom
      enableSwipeBack
      swipeBackHref="/entertainment"
    >
      <header className="native-chrome pwa-safe-top z-30 flex shrink-0 items-center justify-between bg-[#071a52] px-6 pb-3">
        <Link
          href="/entertainment/quiz"
          aria-label="Go back"
          onClick={() => triggerHaptic(6)}
          className="native-press flex size-[44px] shrink-0 items-center justify-center rounded-[22px] border border-[#e6e9f0] bg-white"
        >
          <Image
            src="/assets/entertainment/icon-back.svg"
            alt=""
            width={24}
            height={24}
            unoptimized
            className="size-[24px]"
          />
        </Link>

        <div className="size-[44px] shrink-0" aria-hidden="true" />

        <Link
          href="/home"
          aria-label="Home"
          onClick={() => triggerHaptic(6)}
          className="native-press flex size-[44px] shrink-0 items-center justify-center rounded-[22px] border border-[#e6e9f0] bg-white"
        >
          <Image
            src="/assets/entertainment/icon-home.svg"
            alt=""
            width={20}
            height={20}
            unoptimized
            className="size-[20px]"
          />
        </Link>
      </header>

      <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-6 text-center">
        <ScalePop className="relative flex size-[220px] items-center justify-center">
          <Image
            src="/assets/entertainment/quiz-score-ring.svg"
            alt=""
            width={220}
            height={220}
            unoptimized
            className="size-[220px]"
          />
          <span className="absolute text-[56px] font-extrabold leading-none text-white">
            {score}/{total}
          </span>
        </ScalePop>

        <FadeUp delay={0.08} className="mt-10">
          <h1 className="text-[28px] font-extrabold leading-tight text-white">
            Quiz complete!
          </h1>
          <p className="mx-auto mt-3 max-w-[302px] text-[13px] font-normal leading-relaxed text-white/90">
            {subtitle}
          </p>
        </FadeUp>
      </div>

      <div className="pwa-safe-bottom flex shrink-0 flex-col gap-[12px] bg-[#071a52] px-6 pt-3 pb-6">
        <Link
          href="/entertainment/quiz"
          onClick={() => triggerHaptic(8)}
          className="native-press flex h-[56px] w-full items-center justify-center rounded-[16px] bg-[#ff7a00] text-[15px] font-bold text-[#111111]"
        >
          Play again
        </Link>
        <Link
          href="/entertainment"
          onClick={() => triggerHaptic(6)}
          className="native-press flex h-[56px] w-full items-center justify-center rounded-[16px] bg-[#eaf0fd] text-[15px] font-bold text-[#0a47c2]"
        >
          Back to Entertainment
        </Link>
      </div>
    </MobileShell>
  );
}

export default function QuizResultPage() {
  return (
    <PhaseGate minPhase={14} title="Quiz result">
      <Suspense
        fallback={
          <MobileShell surface="navy" fixedLayout bleedTop bleedBottom>
            <div className="flex flex-1 items-center justify-center">
              <div className="size-[220px] animate-pulse rounded-full border-[16px] border-[#ff7a00]/40" />
            </div>
          </MobileShell>
        }
      >
        <QuizResultContent />
      </Suspense>
    </PhaseGate>
  );
}

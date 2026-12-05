"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import { FadeUp } from "@/components/motion/primitives";
import { PageTopBar, triggerHaptic } from "@/components/navigation/page-top-bar";
import { PhaseGate } from "@/components/providers/phase-provider";
import {
  ApiError,
  entertainmentApi,
  type QuizWithQuestions,
  saveLastQuizResult,
} from "@/lib/api-entertainment";
import { getCached, setCached } from "@/lib/client-cache";
import { cn } from "@/lib/utils";

const CACHE_KEY = "entertainment:quiz:active";

export default function CampusQuizPage() {
  const router = useRouter();
  const [quiz, setQuiz] = useState<QuizWithQuestions | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<
    Record<string, number>
  >({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadQuiz = useCallback(async () => {
    try {
      setError(null);
      const res = await entertainmentApi.getActiveQuiz();
      setQuiz(res.quiz);
      setCached(CACHE_KEY, res.quiz);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load campus quiz."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const cached = getCached<QuizWithQuestions>(CACHE_KEY);
      if (cached && active) {
        setQuiz(cached);
        setLoading(false);
      }
      await loadQuiz();
    })();
    return () => {
      active = false;
    };
  }, [loadQuiz]);

  const totalQuestions = quiz?.questions.length ?? 0;
  const currentQuestion = quiz?.questions[currentIndex] ?? null;
  const selectedIndex = currentQuestion
    ? selectedAnswers[currentQuestion.id]
    : undefined;
  const hasAnsweredCurrent = selectedIndex !== undefined;
  const isLastQuestion =
    totalQuestions > 0 && currentIndex === totalQuestions - 1;

  const handleSelectOption = (optionIndex: number) => {
    if (!currentQuestion || hasAnsweredCurrent) return;
    triggerHaptic(8);
    setSelectedAnswers((prev) => ({
      ...prev,
      [currentQuestion.id]: optionIndex,
    }));
  };

  const handleAdvance = async () => {
    if (!quiz || !hasAnsweredCurrent || submitting) return;
    triggerHaptic(8);

    if (!isLastQuestion) {
      setCurrentIndex((idx) => idx + 1);
      return;
    }

    setSubmitting(true);
    const payload = quiz.questions.map((q) => ({
      questionId: q.id,
      selectedIndex: selectedAnswers[q.id] ?? 0,
    }));

    try {
      const res = await entertainmentApi.submitQuiz(quiz.slug, payload);
      saveLastQuizResult({
        quizSlug: quiz.slug,
        score: res.score,
        total: res.total,
        savedToServer: true,
        completedAt: new Date().toISOString(),
      });
      router.push(
        `/entertainment/quiz/result?score=${res.score}&total=${res.total}`
      );
    } catch (err) {
      // Allow guests (401) to view their local score seamlessly
      if (err instanceof ApiError && err.status === 401) {
        const localScore = quiz.questions.reduce((acc, q) => {
          return acc + (selectedAnswers[q.id] === q.correctIndex ? 1 : 0);
        }, 0);
        saveLastQuizResult({
          quizSlug: quiz.slug,
          score: localScore,
          total: quiz.questions.length,
          savedToServer: false,
          completedAt: new Date().toISOString(),
        });
        router.push(
          `/entertainment/quiz/result?score=${localScore}&total=${quiz.questions.length}`
        );
      } else {
        setError(
          err instanceof Error ? err.message : "Could not submit quiz."
        );
        setSubmitting(false);
      }
    }
  };

  const progressPercent =
    totalQuestions > 0 ? ((currentIndex + 1) / totalQuestions) * 100 : 0;

  return (
    <PhaseGate minPhase={14} title="Campus quiz">
      <MobileShell
        surface="white"
        fixedLayout
        bleedTop
        bleedBottom
        enableSwipeBack
        swipeBackHref="/entertainment"
      >
        <PageTopBar title="Campus quiz" backHref="/entertainment" />

        <div className="native-scroll min-h-0 flex-1 px-6 pb-6">
          {loading && !quiz ? (
            <div className="mt-4 space-y-4">
              <div className="h-4 w-28 animate-pulse rounded bg-[#f4f6fb]" />
              <div className="h-[8px] w-full animate-pulse rounded-full bg-[#e6e9f0]" />
              <div className="mt-6 h-16 w-full animate-pulse rounded-[12px] bg-[#f4f6fb]" />
              {[0, 1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-[60px] w-full animate-pulse rounded-[16px] bg-[#f4f6fb]"
                />
              ))}
            </div>
          ) : error && !quiz ? (
            <div className="mt-6 rounded-[18px] bg-[#f4f6fb] p-5 text-center">
              <p className="text-[13px] font-semibold text-[#071a52]">
                {error}
              </p>
              <button
                type="button"
                onClick={() => void loadQuiz()}
                className="native-press mt-3 inline-flex h-[40px] cursor-pointer items-center justify-center rounded-[12px] bg-[#0a47c2] px-4 text-[13px] font-bold text-white"
              >
                Try again
              </button>
            </div>
          ) : currentQuestion ? (
            <FadeUp key={currentQuestion.id}>
              <p className="mt-4 text-[12px] font-bold text-[#0a47c2]">
                Question {currentIndex + 1} of {totalQuestions}
              </p>

              <div className="mt-2.5 h-[8px] w-full overflow-hidden rounded-[4px] bg-[#e6e9f0]">
                <div
                  className="h-full rounded-[4px] bg-[#ff7a00] transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>

              <h2 className="mt-7 text-[24px] font-extrabold leading-[1.28] text-[#071a52]">
                {currentQuestion.prompt}
              </h2>

              <div className="mt-8 flex flex-col gap-[12px]">
                {currentQuestion.options.map((option, idx) => {
                  const isSelected = selectedIndex === idx;
                  const isCorrectOption = idx === currentQuestion.correctIndex;
                  const showCorrect = hasAnsweredCurrent && isCorrectOption;
                  const showWrong =
                    hasAnsweredCurrent && isSelected && !isCorrectOption;

                  return (
                    <button
                      key={`${currentQuestion.id}-${idx}`}
                      type="button"
                      disabled={hasAnsweredCurrent}
                      onClick={() => handleSelectOption(idx)}
                      className={cn(
                        "native-press flex min-h-[60px] w-full items-center justify-between rounded-[16px] px-[18px] py-3 text-left transition-colors",
                        !hasAnsweredCurrent &&
                          "cursor-pointer bg-[#f4f6fb] active:bg-[#eaf0fd]",
                        hasAnsweredCurrent &&
                          !showCorrect &&
                          !showWrong &&
                          "bg-[#f4f6fb]",
                        showCorrect &&
                          "border-2 border-[#2e9e2e] bg-[#e4f4e4]",
                        showWrong && "border-2 border-[#d93025] bg-[#fdeaea]"
                      )}
                    >
                      <span className="pr-3 text-[15px] font-bold text-[#111111]">
                        {option}
                      </span>
                      {showCorrect ? (
                        <span className="shrink-0 text-[12px] font-bold text-[#1e6b1e]">
                          Correct
                        </span>
                      ) : showWrong ? (
                        <span className="shrink-0 text-[12px] font-bold text-[#b42318]">
                          Wrong
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>

              {error ? (
                <p className="mt-4 text-[12px] font-semibold text-[#b42318]">
                  {error}
                </p>
              ) : null}
            </FadeUp>
          ) : null}
        </div>

        {hasAnsweredCurrent ? (
          <div className="pwa-safe-bottom shrink-0 bg-white px-6 pt-3 pb-6">
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleAdvance()}
              className="native-press flex h-[56px] w-full cursor-pointer items-center justify-center rounded-[16px] bg-[#0a47c2] text-[15px] font-bold text-white disabled:opacity-60"
            >
              {submitting
                ? "Calculating…"
                : isLastQuestion
                  ? "See result"
                  : "Next question"}
            </button>
          </div>
        ) : (
          <div className="pwa-safe-bottom shrink-0 bg-white pb-6" />
        )}
      </MobileShell>
    </PhaseGate>
  );
}

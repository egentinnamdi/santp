"use client";

import { AnimatePresence, motion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import { FadeUp, STANDARD_EASE } from "@/components/motion/primitives";
import {
  PageTopBar,
  triggerHaptic,
} from "@/components/navigation/page-top-bar";
import { PhaseGate } from "@/components/providers/phase-provider";
import {
  ApiError,
  authApi,
  learnApi,
  type LearnCourseDetail,
} from "@/lib/api";
import { cn } from "@/lib/utils";

export default function LessonPlayerPage() {
  const params = useParams<{ slug: string; order: string }>();
  const router = useRouter();
  const slug = params?.slug ?? "";
  const lessonOrder = Number.parseInt(params?.order ?? "1", 10) || 1;

  const [course, setCourse] = useState<LearnCourseDetail | null>(null);
  const [authenticated, setAuthenticated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [finishing, setFinishing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((current) => (current === message ? null : current));
    }, 2800);
  };

  useEffect(() => {
    if (!slug) return;
    let active = true;
    (async () => {
      try {
        const [courseRes, meRes] = await Promise.all([
          learnApi.getCourse(slug),
          authApi.getMe(),
        ]);
        if (!active) return;
        setCourse(courseRes.course);
        setAuthenticated(Boolean(meRes.authenticated && meRes.user));
      } catch {
        if (active) showToast("Could not load this lesson.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [slug, lessonOrder]);

  const currentLesson = course?.lessons.find(
    (l) => l.lessonOrder === lessonOrder
  );
  const totalLessons = course?.lessons.length ?? 4;

  const handleFinishLesson = async () => {
    if (!course || !currentLesson || finishing) return;
    triggerHaptic(10);

    if (!authenticated) {
      showToast("Sign in to save your lesson progress.");
      router.push("/login");
      return;
    }

    setFinishing(true);
    try {
      const res = await learnApi.completeLesson(course.slug, lessonOrder);
      showToast(res.message);
      if (res.nextLessonOrder) {
        router.push(
          `/learn/courses/${course.slug}/lessons/${res.nextLessonOrder}`
        );
      } else {
        window.setTimeout(() => {
          router.push(`/learn/courses/${course.slug}`);
        }, 700);
      }
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Could not save lesson progress."
      );
    } finally {
      setFinishing(false);
    }
  };

  return (
    <PhaseGate minPhase={3} title="Learning Hub Paused">
      <MobileShell surface="white" fixedLayout bleedTop bleedBottom>
        <PageTopBar
          title={`Lesson ${lessonOrder}`}
          backHref={`/learn/courses/${slug}`}
          bordered
        />

        {/* Scrollable Lesson Content */}
        <div className="native-scroll min-h-0 flex-1 px-6 pb-8 pt-4">
          {loading ? (
            <div className="space-y-4">
              <div className="h-[196px] animate-pulse rounded-[22px] bg-[#f4f6fb]" />
              <div className="h-7 w-2/3 animate-pulse rounded bg-[#f4f6fb]" />
              <div className="h-24 w-full animate-pulse rounded-[16px] bg-[#f4f6fb]" />
            </div>
          ) : !course || !currentLesson ? (
            <div className="flex min-h-[50vh] flex-col items-center justify-center text-center">
              <p className="text-[18px] font-extrabold text-[#071a52]">
                Lesson not found
              </p>
              <Link
                href={`/learn/courses/${slug}`}
                className="native-press mt-4 inline-flex h-[46px] items-center rounded-[14px] bg-[#0a47c2] px-6 text-[14px] font-bold text-white"
              >
                Back to Training
              </Link>
            </div>
          ) : (
            <FadeUp>
              {/* Hero */}
              <div className="relative h-[196px] w-full overflow-hidden rounded-[22px] bg-[#f4f6fb]">
                <Image
                  src={course.heroImageUrl}
                  alt={currentLesson.title}
                  fill
                  unoptimized
                  className="object-cover"
                />
                <span className="absolute bottom-4 left-4 inline-flex h-[28px] items-center rounded-[14px] bg-[#ff7a00] px-4 text-[11px] font-bold uppercase text-[#111111]">
                  {course.badgeLabel}
                </span>
              </div>

              {/* Title & Meta */}
              <h2 className="mt-5 text-[22px] font-extrabold leading-tight text-[#071a52]">
                {currentLesson.title}
              </h2>
              <p className="mt-1.5 text-[12px] font-normal text-[#5b6472]">
                Lesson {currentLesson.lessonOrder} of {totalLessons} ·{" "}
                {currentLesson.durationMinutes} min
              </p>

              {/* Lesson Body */}
              <p className="mt-6 text-[15px] font-normal leading-[24px] text-[#111111]">
                {currentLesson.content}
              </p>

              {currentLesson.takeaway && (
                <div className="mt-6 rounded-[18px] border border-[#e6e9f0] bg-[#f4f6fb] p-4">
                  <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#0a47c2]">
                    Quick Practice
                  </p>
                  <p className="mt-1.5 text-[13px] leading-[20px] text-[#111111]">
                    {currentLesson.takeaway}
                  </p>
                </div>
              )}
            </FadeUp>
          )}
        </div>

        {/* Fixed Bottom Progress Segments + CTA */}
        {course && currentLesson && (
          <div className="native-chrome pwa-safe-bottom z-30 shrink-0 border-t border-[#f0f2f7] bg-white/95 px-6 pt-4 backdrop-blur-md">
            <div className="mb-4 grid gap-1.5" style={{ gridTemplateColumns: `repeat(${totalLessons}, minmax(0, 1fr))` }}>
              {course.lessons.map((l) => {
                const filled =
                  l.isCompleted || l.lessonOrder <= currentLesson.lessonOrder;
                return (
                  <div
                    key={l.id}
                    className={cn(
                      "h-[6px] rounded-[3px] transition-colors",
                      filled ? "bg-[#ff7a00]" : "bg-[#e6e9f0]"
                    )}
                  />
                );
              })}
            </div>

            <button
              type="button"
              disabled={finishing}
              onClick={() => void handleFinishLesson()}
              className="native-press flex h-[56px] w-full cursor-pointer items-center justify-center rounded-[16px] bg-[#0a47c2] text-[15px] font-bold text-white disabled:opacity-60"
            >
              {finishing
                ? "Saving..."
                : currentLesson.lessonOrder < totalLessons
                  ? "Finish lesson"
                  : "Complete training"}
            </button>
          </div>
        )}

        <AnimatePresence>
          {toast && (
            <motion.div
              key="lesson-toast"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              transition={{ duration: 0.22, ease: STANDARD_EASE }}
              className="pointer-events-none fixed bottom-28 left-1/2 z-40 w-[calc(100%-3rem)] max-w-[360px] -translate-x-1/2 rounded-[14px] bg-[#071a52] px-4 py-3 text-center text-[13px] font-semibold text-white shadow-lg"
            >
              {toast}
            </motion.div>
          )}
        </AnimatePresence>
      </MobileShell>
    </PhaseGate>
  );
}

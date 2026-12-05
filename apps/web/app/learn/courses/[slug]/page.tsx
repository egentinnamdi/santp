"use client";

import { Check } from "lucide-react";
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

export default function CourseDetailPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const slug = params?.slug ?? "";

  const [course, setCourse] = useState<LearnCourseDetail | null>(null);
  const [authenticated, setAuthenticated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);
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
        if (active) {
          showToast("Could not load this training.");
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [slug]);

  const handlePrimaryAction = async () => {
    if (!course || joining) return;
    triggerHaptic(8);

    if (course.isJoined) {
      const nextLesson =
        course.lessons.find((l) => !l.isCompleted) ?? course.lessons[0];
      if (nextLesson) {
        router.push(
          `/learn/courses/${course.slug}/lessons/${nextLesson.lessonOrder}`
        );
      }
      return;
    }

    if (!authenticated) {
      showToast("Log in to join this training and unlock all lessons.");
      router.push("/login");
      return;
    }

    setJoining(true);
    try {
      const res = await learnApi.joinCourse(course.slug);
      setCourse(res.course);
      showToast(res.message);
    } catch (err) {
      showToast(
        err instanceof ApiError
          ? err.message
          : "Could not join training right now."
      );
    } finally {
      setJoining(false);
    }
  };

  const nextUnreadLesson = course?.lessons.find((l) => !l.isCompleted);
  const allCompleted =
    Boolean(course) &&
    (course?.lessons.length ?? 0) > 0 &&
    course?.lessons.every((l) => l.isCompleted);

  return (
    <PhaseGate minPhase={3} title="Learning Hub Paused">
      <MobileShell surface="white" fixedLayout bleedTop bleedBottom>
        <PageTopBar title="Training" backHref="/learn" bordered />

        {/* Scrollable Content */}
        <div className="native-scroll min-h-0 flex-1 px-6 pb-8 pt-4">
          {loading ? (
            <div className="space-y-4">
              <div className="h-[196px] animate-pulse rounded-[22px] bg-[#f4f6fb]" />
              <div className="h-7 w-2/3 animate-pulse rounded bg-[#f4f6fb]" />
              <div className="h-4 w-1/2 animate-pulse rounded bg-[#f4f6fb]" />
              <div className="space-y-2.5 pt-4">
                {[0, 1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-[64px] animate-pulse rounded-[16px] bg-[#f4f6fb]"
                  />
                ))}
              </div>
            </div>
          ) : !course ? (
            <div className="flex min-h-[50vh] flex-col items-center justify-center text-center">
              <p className="text-[18px] font-extrabold text-[#071a52]">
                Training not found
              </p>
              <Link
                href="/learn"
                className="native-press mt-4 inline-flex h-[46px] items-center rounded-[14px] bg-[#0a47c2] px-6 text-[14px] font-bold text-white"
              >
                Back to Learning Hub
              </Link>
            </div>
          ) : (
            <FadeUp>
              {/* Hero Photo */}
              <div className="relative h-[196px] w-full overflow-hidden rounded-[22px] bg-[#f4f6fb]">
                <Image
                  src={course.heroImageUrl}
                  alt={course.title}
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
                {course.title}
              </h2>
              <p className="mt-1.5 text-[12px] font-normal text-[#5b6472]">
                {course.lessonsCount} lessons · {course.level} · Certificate on
                completion
              </p>

              {/* Instructor Row */}
              <div className="mt-4 flex items-center gap-3">
                <div className="relative size-[36px] shrink-0 overflow-hidden rounded-full bg-[#eaf0fd]">
                  <Image
                    src={course.instructorAvatarUrl}
                    alt={course.instructorName}
                    fill
                    unoptimized
                    className="object-cover"
                  />
                </div>
                <div>
                  <p className="text-[12px] font-bold text-[#111111]">
                    {course.instructorName}
                  </p>
                  <p className="text-[11px] font-normal text-[#5b6472]">
                    {course.instructorRole}
                  </p>
                </div>
              </div>

              {/* Lessons List */}
              <div className="mt-6 space-y-2.5">
                {course.lessons.map((lesson) => {
                  const rowBody = (
                    <div className="native-press flex h-[64px] w-full items-center justify-between rounded-[16px] bg-[#f4f6fb] px-3.5">
                      <div className="flex min-w-0 items-center gap-3.5">
                        <div
                          className={cn(
                            "flex size-[34px] shrink-0 items-center justify-center rounded-full text-[13px] font-bold",
                            lesson.isCompleted
                              ? "bg-[#22a052] text-white"
                              : lesson.isUnlocked
                                ? "bg-[#0a47c2] text-white"
                                : "bg-white text-[#0a47c2]"
                          )}
                        >
                          {lesson.isCompleted ? (
                            <Check className="size-4 stroke-[2.6]" />
                          ) : (
                            lesson.lessonOrder
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-[13px] font-bold text-[#111111]">
                            {lesson.title}
                          </p>
                          <p className="mt-0.5 text-[11px] font-normal text-[#5b6472]">
                            {lesson.durationMinutes} min
                            {lesson.isCompleted ? " · Completed" : ""}
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0 pl-2">
                        {lesson.isUnlocked ? (
                          <Image
                            src="/assets/learn/icon-play.svg"
                            alt=""
                            width={20}
                            height={20}
                            unoptimized
                            className="size-[20px]"
                          />
                        ) : (
                          <Image
                            src="/assets/learn/icon-lock.svg"
                            alt=""
                            width={20}
                            height={20}
                            unoptimized
                            className="size-[20px]"
                          />
                        )}
                      </div>
                    </div>
                  );

                  if (lesson.isUnlocked) {
                    return (
                      <Link
                        key={lesson.id}
                        href={`/learn/courses/${course.slug}/lessons/${lesson.lessonOrder}`}
                        onClick={() => triggerHaptic(6)}
                        className="block"
                      >
                        {rowBody}
                      </Link>
                    );
                  }

                  return (
                    <button
                      key={lesson.id}
                      type="button"
                      onClick={() => {
                        triggerHaptic(6);
                        showToast("Tap Join training below to unlock this lesson.");
                      }}
                      className="block w-full cursor-pointer text-left"
                    >
                      {rowBody}
                    </button>
                  );
                })}
              </div>
            </FadeUp>
          )}
        </div>

        {/* Fixed Bottom CTA Bar */}
        {course && (
          <div className="native-chrome pwa-safe-bottom z-30 shrink-0 border-t border-[#f0f2f7] bg-white/95 px-6 pt-3 backdrop-blur-md">
            <button
              type="button"
              disabled={joining}
              onClick={() => void handlePrimaryAction()}
              className="native-press flex h-[56px] w-full cursor-pointer items-center justify-center rounded-[16px] bg-[#0a47c2] text-[15px] font-bold text-white disabled:opacity-60"
            >
              {joining
                ? "Joining..."
                : !course.isJoined
                  ? "Join training"
                  : allCompleted
                    ? "Review Lesson 1"
                    : nextUnreadLesson
                      ? `Continue Lesson ${nextUnreadLesson.lessonOrder}`
                      : "Start Lesson 1"}
            </button>
          </div>
        )}

        {/* Toast */}
        <AnimatePresence>
          {toast && (
            <motion.div
              key="course-toast"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              transition={{ duration: 0.22, ease: STANDARD_EASE }}
              className="pointer-events-none fixed bottom-24 left-1/2 z-40 w-[calc(100%-3rem)] max-w-[360px] -translate-x-1/2 rounded-[14px] bg-[#071a52] px-4 py-3 text-center text-[13px] font-semibold text-white shadow-lg"
            >
              {toast}
            </motion.div>
          )}
        </AnimatePresence>
      </MobileShell>
    </PhaseGate>
  );
}

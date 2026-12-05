"use client";

import { AnimatePresence, motion } from "motion/react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import { FadeUp, STANDARD_EASE } from "@/components/motion/primitives";
import {
  PageTopBar,
  triggerHaptic,
} from "@/components/navigation/page-top-bar";
import { PhaseGate } from "@/components/providers/phase-provider";
import { ApiError, learnApi } from "@/lib/api";

export default function RequestTutorPage() {
  const router = useRouter();
  const [courseTitle, setCourseTitle] = useState("Web Development Basics");
  const [preferredTime, setPreferredTime] = useState("Weekday evenings");
  const [helpTopic, setHelpTopic] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    triggerHaptic(8);
    setError(null);

    if (courseTitle.trim().length < 2) {
      setError("Please enter the course you need help with.");
      return;
    }
    if (preferredTime.trim().length < 2) {
      setError("Please share your preferred meeting time.");
      return;
    }
    if (helpTopic.trim().length < 6) {
      setError("Briefly describe what you need help with.");
      return;
    }

    setSubmitting(true);
    try {
      await learnApi.createTutorRequest({
        tutorName: "Tutor Ada",
        courseTitle: courseTitle.trim(),
        preferredTime: preferredTime.trim(),
        helpTopic: helpTopic.trim(),
      });
      router.replace("/learn/tutor/sent");
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setError("Please sign in first to request a personal tutor.");
        window.setTimeout(() => router.push("/login"), 1200);
      } else {
        setError(
          err instanceof ApiError
            ? err.message
            : "Could not send tutor request right now."
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PhaseGate minPhase={3} title="Learning Hub Paused">
      <MobileShell surface="white" fixedLayout bleedTop bleedBottom>
        <PageTopBar title="Personal tutor" backHref="/learn" bordered />

        <form
          id="tutor-request-form"
          onSubmit={(e) => void handleSubmit(e)}
          className="native-scroll min-h-0 flex-1 px-6 pb-8 pt-4"
        >
          <FadeUp>
            {/* Navy Tutor Card */}
            <div className="relative flex h-[112px] items-center gap-4 overflow-hidden rounded-[22px] bg-[#071a52] px-[18px] text-white">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-[42px] -top-[48px] size-[130px] rounded-full bg-[#0a47c2]"
              />
              <div className="relative z-10 size-[68px] shrink-0 overflow-hidden rounded-full border-[3px] border-[#ff7a00] bg-[#19307a]">
                <Image
                  src="/assets/learn/tutor-ada-lg.png"
                  alt="Tutor Ada"
                  fill
                  unoptimized
                  className="object-cover"
                />
              </div>
              <div className="relative z-10 min-w-0">
                <p className="text-[18px] font-extrabold leading-tight text-white">
                  Tutor Ada
                </p>
                <p className="mt-1 text-[12px] font-normal text-white/85">
                  Usually replies within a day
                </p>
              </div>
            </div>

            {/* Form Fields */}
            <div className="mt-6 space-y-5">
              <div>
                <label
                  htmlFor="tutor-course"
                  className="block text-[12px] font-semibold text-[#111111]"
                >
                  Course
                </label>
                <div className="mt-2 flex h-[56px] items-center gap-3 rounded-[16px] border border-transparent bg-[#f4f6fb] px-4 focus-within:border-[#0a47c2] focus-within:bg-white">
                  <Image
                    src="/assets/learn/icon-book-input.svg"
                    alt=""
                    width={20}
                    height={20}
                    unoptimized
                    className="size-[20px] shrink-0"
                  />
                  <input
                    id="tutor-course"
                    type="text"
                    value={courseTitle}
                    onChange={(e) => setCourseTitle(e.target.value)}
                    placeholder="Web Development Basics"
                    className="h-full w-full bg-transparent text-[14px] text-[#111111] outline-none placeholder:text-[#8a93a5]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="tutor-time"
                  className="block text-[12px] font-semibold text-[#111111]"
                >
                  Preferred time
                </label>
                <div className="mt-2 flex h-[56px] items-center gap-3 rounded-[16px] border border-transparent bg-[#f4f6fb] px-4 focus-within:border-[#0a47c2] focus-within:bg-white">
                  <Image
                    src="/assets/learn/icon-clock-input.svg"
                    alt=""
                    width={20}
                    height={20}
                    unoptimized
                    className="size-[20px] shrink-0"
                  />
                  <input
                    id="tutor-time"
                    type="text"
                    value={preferredTime}
                    onChange={(e) => setPreferredTime(e.target.value)}
                    placeholder="Weekday evenings"
                    className="h-full w-full bg-transparent text-[14px] text-[#111111] outline-none placeholder:text-[#8a93a5]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="tutor-help"
                  className="block text-[12px] font-semibold text-[#111111]"
                >
                  What do you need help with?
                </label>
                <textarea
                  id="tutor-help"
                  rows={4}
                  value={helpTopic}
                  onChange={(e) => setHelpTopic(e.target.value)}
                  placeholder="Layouts and forms. I get stuck when the page has to fit a phone."
                  className="mt-2 w-full resize-none rounded-[16px] border border-transparent bg-[#f4f6fb] p-4 text-[14px] leading-relaxed text-[#111111] outline-none placeholder:text-[#8a93a5] focus:border-[#0a47c2] focus:bg-white"
                />
              </div>
            </div>

            <AnimatePresence>
              {error && (
                <motion.p
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2, ease: STANDARD_EASE }}
                  className="mt-4 rounded-[12px] bg-[#fdecec] px-3.5 py-2.5 text-[12px] font-semibold text-[#b42318]"
                >
                  {error}
                </motion.p>
              )}
            </AnimatePresence>
          </FadeUp>
        </form>

        {/* Fixed Bottom Submit Bar */}
        <div className="native-chrome pwa-safe-bottom z-30 shrink-0 border-t border-[#f0f2f7] bg-white/95 px-6 pt-3 backdrop-blur-md">
          <button
            type="submit"
            form="tutor-request-form"
            disabled={submitting}
            className="native-press flex h-[56px] w-full cursor-pointer items-center justify-center rounded-[16px] bg-[#0a47c2] text-[15px] font-bold text-white disabled:opacity-60"
          >
            {submitting ? "Sending..." : "Send request"}
          </button>
        </div>
      </MobileShell>
    </PhaseGate>
  );
}

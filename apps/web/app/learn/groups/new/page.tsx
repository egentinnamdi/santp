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
import { ApiError, type GroupType, learnApi } from "@/lib/api";
import { cn } from "@/lib/utils";

const GROUP_TYPES: Array<{
  key: GroupType;
  label: string;
  limit: string;
}> = [
  { key: "study", label: "Study", limit: "Up to 20" },
  { key: "training", label: "Training", limit: "Up to 50" },
  { key: "tutorial", label: "Tutorial", limit: "Up to 100" },
];

export default function CreateGroupPage() {
  const router = useRouter();
  const [groupType, setGroupType] = useState<GroupType>("study");
  const [name, setName] = useState("");
  const [meetingDay, setMeetingDay] = useState("Saturday");
  const [topic, setTopic] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    triggerHaptic(8);
    setError(null);

    if (name.trim().length < 3) {
      setError("Please enter a group name (at least 3 characters).");
      return;
    }
    if (!meetingDay.trim()) {
      setError("Please enter a meeting day.");
      return;
    }
    if (topic.trim().length < 3) {
      setError("Tell members what you will study.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await learnApi.createGroup({
        name: name.trim(),
        groupType,
        meetingDay: meetingDay.trim(),
        topic: topic.trim(),
      });
      router.replace(`/learn/groups/${res.group.slug}`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setError("Please log in first to create a group.");
        window.setTimeout(() => router.push("/login"), 1200);
      } else {
        setError(
          err instanceof ApiError ? err.message : "Could not create group."
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PhaseGate minPhase={3} title="Learning Hub Paused">
      <MobileShell surface="white" fixedLayout bleedTop bleedBottom>
        <PageTopBar title="New group" backHref="/learn" bordered />

        <form
          id="create-group-form"
          onSubmit={(e) => void handleSubmit(e)}
          className="native-scroll min-h-0 flex-1 px-6 pb-8 pt-4"
        >
          <FadeUp>
            <h2 className="text-[26px] font-extrabold leading-tight text-[#071a52]">
              Start a circle.
            </h2>
            <p className="mt-1.5 text-[13px] font-normal text-[#5b6472]">
              Choose a size that fits how you learn.
            </p>

            {/* 3 Selectable Group Size Cards */}
            <div className="mt-5 grid grid-cols-3 gap-3">
              {GROUP_TYPES.map((item) => {
                const active = groupType === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      triggerHaptic(6);
                      setGroupType(item.key);
                    }}
                    className={cn(
                      "native-press flex h-[112px] cursor-pointer flex-col justify-between rounded-[18px] p-3 text-left transition-colors",
                      active
                        ? "border-2 border-[#0a47c2] bg-[#eaf0fd]"
                        : "border-2 border-transparent bg-[#f4f6fb]"
                    )}
                  >
                    <Image
                      src={
                        active
                          ? "/assets/learn/icon-users-active.svg"
                          : "/assets/learn/icon-users-muted.svg"
                      }
                      alt=""
                      width={24}
                      height={24}
                      unoptimized
                      className="size-[24px]"
                    />
                    <div>
                      <p className="text-[14px] font-bold text-[#111111]">
                        {item.label}
                      </p>
                      <p className="mt-0.5 text-[11px] font-normal text-[#5b6472]">
                        {item.limit}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Form Fields */}
            <div className="mt-6 space-y-5">
              <div>
                <label
                  htmlFor="group-name"
                  className="block text-[12px] font-semibold text-[#111111]"
                >
                  Group name
                </label>
                <div className="mt-2 flex h-[56px] items-center gap-3 rounded-[16px] border-[1.5px] border-[#0a47c2] bg-white px-4 focus-within:ring-2 focus-within:ring-[#0a47c2]/15">
                  <Image
                    src="/assets/learn/icon-users-input.svg"
                    alt=""
                    width={20}
                    height={20}
                    unoptimized
                    className="size-[20px] shrink-0"
                  />
                  <input
                    id="group-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Robotics study circle"
                    className="h-full w-full bg-transparent text-[14px] text-[#111111] outline-none placeholder:text-[#8a93a5]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="meeting-day"
                  className="block text-[12px] font-semibold text-[#111111]"
                >
                  Meeting day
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
                    id="meeting-day"
                    type="text"
                    value={meetingDay}
                    onChange={(e) => setMeetingDay(e.target.value)}
                    placeholder="Saturday"
                    className="h-full w-full bg-transparent text-[14px] text-[#111111] outline-none placeholder:text-[#8a93a5]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="group-topic"
                  className="block text-[12px] font-semibold text-[#111111]"
                >
                  What will you study?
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
                    id="group-topic"
                    type="text"
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    placeholder="Sensors and wiring"
                    className="h-full w-full bg-transparent text-[14px] text-[#111111] outline-none placeholder:text-[#8a93a5]"
                  />
                </div>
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
            form="create-group-form"
            disabled={submitting}
            className="native-press flex h-[56px] w-full cursor-pointer items-center justify-center rounded-[16px] bg-[#0a47c2] text-[15px] font-bold text-white disabled:opacity-60"
          >
            {submitting ? "Creating..." : "Create group"}
          </button>
        </div>
      </MobileShell>
    </PhaseGate>
  );
}

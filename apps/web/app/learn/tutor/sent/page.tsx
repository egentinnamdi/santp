"use client";

import { motion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { MobileShell } from "@/components/auth/mobile-shell";
import { FadeUp, SPRING_SNAPPY } from "@/components/motion/primitives";
import {
  PageTopBar,
  triggerHaptic,
} from "@/components/navigation/page-top-bar";
import { PhaseGate } from "@/components/providers/phase-provider";

export default function TutorRequestSentPage() {
  return (
    <PhaseGate minPhase={3} title="Learning Hub Paused">
      <MobileShell surface="white" fixedLayout bleedTop bleedBottom>
        <PageTopBar backHref="/learn" />

        <div className="native-scroll flex min-h-0 flex-1 flex-col items-center justify-center px-6 pb-8 text-center">
          {/* Concentric Success Emblem (exact Figma 57 Request sent) */}
          <div className="relative flex size-[240px] items-center justify-center">
            <div className="animate-santp-ripple absolute inset-0 rounded-full bg-[#f4f6fb]" />
            <div className="absolute size-[180px] rounded-full bg-[#eaf0fd]" />
            <motion.div
              initial={{ scale: 0.72, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={SPRING_SNAPPY}
              className="relative z-10 flex size-[120px] items-center justify-center rounded-full bg-[#ff7a00] shadow-[0_14px_32px_rgba(255,122,0,0.3)]"
            >
              <Image
                src="/assets/learn/icon-check-white.svg"
                alt=""
                width={56}
                height={56}
                unoptimized
                className="size-[56px]"
              />
            </motion.div>

            {/* Decorative Accent Dots */}
            <span
              aria-hidden="true"
              className="animate-santp-float absolute left-[18px] top-[40px] size-[14px] rounded-full bg-[#f5b400]"
            />
            <span
              aria-hidden="true"
              className="absolute bottom-[36px] right-[16px] size-[10px] rounded-full bg-[#0a47c2]"
            />
          </div>

          <FadeUp delay={0.08}>
            <h1 className="mt-7 text-[26px] font-extrabold leading-tight text-[#071a52]">
              Request sent.
            </h1>
            <p className="mt-2 text-[13px] font-normal text-[#5b6472]">
              A tutor will reply in your chats.
            </p>
          </FadeUp>
        </div>

        {/* Fixed Bottom Dual CTA Bar */}
        <div className="native-chrome pwa-safe-bottom z-30 shrink-0 space-y-3 bg-white/95 px-6 pt-3 backdrop-blur-md">
          <Link
            href="/learn"
            onClick={() => triggerHaptic(6)}
            className="native-press flex h-[56px] w-full items-center justify-center rounded-[16px] bg-[#0a47c2] text-[15px] font-bold text-white"
          >
            Back to Learning Hub
          </Link>
          <Link
            href="/home"
            onClick={() => triggerHaptic(6)}
            className="native-press flex h-[56px] w-full items-center justify-center rounded-[16px] bg-[#eaf0fd] text-[15px] font-bold text-[#0a47c2]"
          >
            Go to Home
          </Link>
        </div>
      </MobileShell>
    </PhaseGate>
  );
}

"use client";

import { motion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { MobileShell } from "@/components/auth/mobile-shell";
import { FadeUp, SPRING_SNAPPY } from "@/components/motion/primitives";
import { triggerHaptic } from "@/components/navigation/page-top-bar";
import { PhaseGate } from "@/components/providers/phase-provider";

export default function PostSubmittedPage() {
  return (
    <PhaseGate minPhase={4} title="News & Posts Paused">
      <MobileShell surface="white" fixedLayout bleedTop bleedBottom>
        <div className="native-scroll pwa-safe-top flex min-h-0 flex-1 flex-col items-center px-6 pb-8 pt-6">
          {/* Warm Peach Art Card with Tilted Post Preview & Clock Badge (exact Figma 16) */}
          <div className="relative flex h-[340px] w-full items-center justify-center overflow-hidden rounded-[32px] bg-[#fff1e3]">
            <motion.div
              initial={{ rotate: -8, scale: 0.9, opacity: 0 }}
              animate={{ rotate: -14, scale: 1, opacity: 1 }}
              transition={SPRING_SNAPPY}
              className="relative h-[204px] w-[224px] rounded-[22px] bg-white p-4 shadow-[0_14px_30px_rgba(7,26,82,0.08)]"
            >
              <div className="relative h-[94px] w-full overflow-hidden rounded-[14px] bg-[#f4f6fb]">
                <Image
                  src="/assets/news/post-review-photo.png"
                  alt=""
                  fill
                  unoptimized
                  className="object-cover"
                />
              </div>
              <div className="mt-4 h-[11px] w-[85%] rounded-full bg-[#d5dae6]" />
              <div className="mt-2.5 h-[11px] w-[62%] rounded-full bg-[#e6e9f0]" />
              <div className="mt-2.5 h-[11px] w-[72%] rounded-full bg-[#e6e9f0]" />
            </motion.div>

            {/* Orange Clock Review Badge */}
            <motion.div
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ ...SPRING_SNAPPY, delay: 0.1 }}
              className="absolute right-7 top-9 flex size-[74px] items-center justify-center rounded-full bg-[#ff7a00] shadow-[0_10px_24px_rgba(255,122,0,0.34)]"
            >
              <Image
                src="/assets/news/icon-clock-review.svg"
                alt=""
                width={38}
                height={38}
                unoptimized
                className="size-[38px]"
              />
            </motion.div>
          </div>

          <FadeUp delay={0.1} className="mt-8 text-center">
            <h1 className="text-[30px] font-extrabold leading-[1.2] tracking-[-0.6px] text-[#071a52]">
              Sent for review.
            </h1>
            <p className="mt-3 text-[14px] leading-[1.55] text-[#5b6472]">
              Your post is waiting for an admin.
              <br />
              We&rsquo;ll notify you once it is approved.
            </p>
          </FadeUp>
        </div>

        {/* Fixed Bottom Dual CTA */}
        <div className="native-chrome pwa-safe-bottom z-30 shrink-0 space-y-3 bg-white/95 px-6 pt-3 backdrop-blur-md">
          <Link
            href="/news"
            onClick={() => triggerHaptic(6)}
            className="native-press flex h-[56px] w-full items-center justify-center rounded-[18px] bg-[#0a47c2] text-[15px] font-bold text-white"
          >
            Back to News
          </Link>
          <Link
            href="/news/new"
            onClick={() => triggerHaptic(6)}
            className="native-press flex h-[52px] w-full items-center justify-center rounded-[18px] bg-[#eaf0fd] text-[14px] font-bold text-[#0a47c2]"
          >
            Write another post
          </Link>
        </div>
      </MobileShell>
    </PhaseGate>
  );
}

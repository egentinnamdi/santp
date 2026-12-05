"use client";

import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import { FadeUp, ScalePop } from "@/components/motion/primitives";
import {
  PageTopBar,
  triggerHaptic,
} from "@/components/navigation/page-top-bar";
import { PhaseGate } from "@/components/providers/phase-provider";

function CheckBookedContent() {
  const searchParams = useSearchParams();
  const day = searchParams.get("day") || "Friday, 18 Dec";
  const time = searchParams.get("time") || "11:00 AM";

  return (
    <MobileShell
      surface="white"
      fixedLayout
      bleedTop
      bleedBottom
      enableSwipeBack
      swipeBackHref="/health-sports/outreach"
    >
      <PageTopBar backHref="/health-sports/outreach" showHome />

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
            You’re booked.
          </h1>
        </FadeUp>

        <FadeUp delay={0.14}>
          <p className="mt-[10px] max-w-[302px] text-[13px] font-normal leading-normal text-[#5b6472]">
            {day} at {time}. We’ll remind you.
          </p>
        </FadeUp>
      </div>

      <div className="pwa-safe-bottom shrink-0 space-y-[12px] bg-white px-6 pb-5 pt-3">
        <Link
          href="/health-sports"
          onClick={() => triggerHaptic(6)}
          className="native-press flex h-[56px] w-full items-center justify-center rounded-[16px] bg-[#0a47c2] text-[15px] font-bold text-white"
        >
          Back to Health &amp; sports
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
  );
}

export default function CheckBookedPage() {
  return (
    <PhaseGate minPhase={13} title="Check booked Paused">
      <Suspense
        fallback={
          <MobileShell surface="white" fixedLayout bleedTop bleedBottom>
            <div className="flex flex-1 items-center justify-center">
              <div className="size-8 animate-spin rounded-full border-2 border-[#e6e9f0] border-t-[#071a52]" />
            </div>
          </MobileShell>
        }
      >
        <CheckBookedContent />
      </Suspense>
    </PhaseGate>
  );
}

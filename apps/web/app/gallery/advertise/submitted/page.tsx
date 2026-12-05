"use client";

import Image from "next/image";
import Link from "next/link";
import { MobileShell } from "@/components/auth/mobile-shell";
import { FadeUp, ScalePop } from "@/components/motion/primitives";
import {
  PageTopBar,
  triggerHaptic,
} from "@/components/navigation/page-top-bar";
import { PhaseGate } from "@/components/providers/phase-provider";

export default function AdvertSubmittedPage() {
  return (
    <PhaseGate minPhase={15} title="Adverts Paused">
      <MobileShell
        surface="white"
        fixedLayout
        bleedTop
        bleedBottom
        enableSwipeBack
        swipeBackHref="/gallery/advertise"
      >
        <PageTopBar backHref="/gallery/advertise" showHome />

        <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
          <ScalePop>
            <div className="relative size-[120px]">
              <Image
                src="/assets/gallery/submitted-ellipse.svg"
                alt=""
                width={120}
                height={120}
                unoptimized
                className="size-[120px]"
              />
              <Image
                src="/assets/gallery/submitted-check.svg"
                alt=""
                width={56}
                height={56}
                unoptimized
                className="absolute left-1/2 top-1/2 size-[56px] -translate-x-1/2 -translate-y-1/2"
              />
            </div>
          </ScalePop>

          <FadeUp delay={0.08} className="mt-10 flex flex-col items-center">
            <h1 className="text-[26px] font-extrabold leading-tight text-[#071a52]">
              Sent for review.
            </h1>
            <p className="mt-3 max-w-[302px] text-[13px] font-normal leading-[1.45] text-[#5b6472]">
              We’ll notify you once an admin approves your advert.
            </p>
          </FadeUp>
        </div>

        <div className="native-chrome pwa-safe-bottom z-30 shrink-0 space-y-3 bg-white px-6 pb-2 pt-3">
          <Link
            href="/gallery/advertise/mine"
            onClick={() => triggerHaptic(8)}
            className="native-press flex h-[56px] w-full items-center justify-center rounded-[16px] bg-[#0a47c2] text-[15px] font-bold text-white"
          >
            View my adverts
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

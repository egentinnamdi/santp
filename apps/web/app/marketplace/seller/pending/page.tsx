"use client";

import Image from "next/image";
import Link from "next/link";
import { MobileShell } from "@/components/auth/mobile-shell";
import { FadeUp, ScalePop } from "@/components/motion/primitives";
import { triggerHaptic } from "@/components/navigation/page-top-bar";
import { PhaseGate } from "@/components/providers/phase-provider";

export default function SellerVerificationPendingPage() {
  return (
    <PhaseGate minPhase={11} title="Marketplace">
      <MobileShell
        surface="white"
        fixedLayout
        bleedTop
        bleedBottom
        enableSwipeBack
        swipeBackHref="/marketplace"
      >
        <div className="native-scroll relative flex min-h-0 flex-1 flex-col px-6 pt-6 pb-6">
          {/* Top-right floating Home button (Figma 43) */}
          <div className="pwa-safe-top relative w-full">
            <Link
              href="/home"
              aria-label="Home"
              onClick={() => triggerHaptic(6)}
              className="native-press absolute top-[2px] right-0 z-20 flex size-[44px] items-center justify-center rounded-[22px] border border-[#e6e9f0] bg-white"
            >
              <Image
                src="/assets/marketplace/icon-home.svg"
                alt=""
                width={20}
                height={20}
                unoptimized
                className="size-[20px]"
              />
            </Link>

            {/* Verification Pending Artwork */}
            <ScalePop delay={0.04} className="pt-[18px]">
              <Image
                src="/assets/marketplace/verification-pending-art.svg"
                alt="Checking your shop"
                width={342}
                height={372}
                unoptimized
                priority
                className="h-auto w-full"
              />
            </ScalePop>
          </div>

          <FadeUp delay={0.09} className="mt-[36px] text-center">
            <h1 className="text-[28px] font-extrabold leading-[1.2] tracking-[-0.56px] text-[#071a52]">
              Checking your shop.
            </h1>
            <div className="mt-[12px] text-[14px] font-normal leading-[1.52] text-[#5b6472]">
              <p>An admin will verify your details.</p>
              <p>You can list items once approved.</p>
            </div>
          </FadeUp>
        </div>

        <div className="pwa-safe-bottom shrink-0 bg-white px-6 pt-2 pb-6">
          <Link
            href="/marketplace"
            onClick={() => triggerHaptic(8)}
            className="native-press flex h-[56px] w-full items-center justify-center rounded-[18px] bg-[#0a47c2] text-[15px] font-bold text-white"
          >
            Back to Marketplace
          </Link>
        </div>
      </MobileShell>
    </PhaseGate>
  );
}

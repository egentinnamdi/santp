"use client";

import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import { FadeUp, ScalePop } from "@/components/motion/primitives";
import { triggerHaptic } from "@/components/navigation/page-top-bar";
import { PhaseGate } from "@/components/providers/phase-provider";

function ApplicationSentContent() {
  const searchParams = useSearchParams();
  const company = searchParams.get("company")?.trim() || "Solar Works";

  return (
    <MobileShell
      surface="navy"
      fixedLayout
      bleedTop
      bleedBottom
      enableSwipeBack
      swipeBackHref="/careers"
    >
      <div className="relative flex min-h-0 flex-1 flex-col items-center justify-between overflow-hidden px-6 pb-5 pt-10">
        {/* Concentric Rings + Orange Send Badge */}
        <div className="relative flex flex-1 w-full items-center justify-center">
          <div className="relative flex size-[320px] items-center justify-center">
            <Image
              src="/assets/careers/sent-ring-1.svg"
              alt=""
              width={520}
              height={520}
              unoptimized
              className="pointer-events-none absolute max-w-none size-[520px]"
            />
            <Image
              src="/assets/careers/sent-ring-2.svg"
              alt=""
              width={400}
              height={400}
              unoptimized
              className="pointer-events-none absolute max-w-none size-[400px]"
            />
            <Image
              src="/assets/careers/sent-ring-3.svg"
              alt=""
              width={280}
              height={280}
              unoptimized
              className="pointer-events-none absolute max-w-none size-[280px]"
            />
            <ScalePop className="relative flex size-[160px] items-center justify-center">
              <Image
                src="/assets/careers/sent-circle.svg"
                alt=""
                width={160}
                height={160}
                unoptimized
                className="absolute inset-0 size-[160px]"
              />
              <Image
                src="/assets/careers/icon-send.svg"
                alt=""
                width={76}
                height={76}
                unoptimized
                className="relative z-10 size-[76px]"
              />
            </ScalePop>
          </div>
        </div>

        {/* Title & Copy */}
        <FadeUp delay={0.08} className="relative z-10 w-full pb-12 text-center">
          <h1 className="text-[30px] font-extrabold leading-[1.2] tracking-[-0.6px] text-white">
            Application sent!
          </h1>
          <div className="mt-[14px] text-[14px] font-medium leading-[1.52] text-[#b9c6ea]">
            <p>{company} will see your details.</p>
            <p>We’ll notify you of any reply.</p>
          </div>
        </FadeUp>

        {/* Bottom CTA */}
        <div className="pwa-safe-bottom relative z-10 w-full">
          <Link
            href="/careers"
            onClick={() => triggerHaptic(8)}
            className="native-press flex h-[56px] w-full items-center justify-center rounded-[18px] bg-[#ff7a00] text-[15px] font-bold text-[#111111]"
          >
            Back to Careers
          </Link>
        </div>
      </div>
    </MobileShell>
  );
}

export default function ApplicationSentPage() {
  return (
    <PhaseGate minPhase={12} title="Careers Paused">
      <Suspense
        fallback={
          <MobileShell surface="navy" fixedLayout bleedTop bleedBottom>
            <div className="flex flex-1 items-center justify-center">
              <div className="size-8 animate-spin rounded-full border-2 border-white/20 border-t-[#ff7a00]" />
            </div>
          </MobileShell>
        }
      >
        <ApplicationSentContent />
      </Suspense>
    </PhaseGate>
  );
}

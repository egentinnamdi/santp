"use client";

import Image from "next/image";
import Link from "next/link";
import { MobileShell } from "@/components/auth/mobile-shell";
import { FadeUp, ScalePop } from "@/components/motion/primitives";
import { triggerHaptic } from "@/components/navigation/page-top-bar";
import { PhaseGate } from "@/components/providers/phase-provider";

export default function ShowcaseSubmittedPage() {
  return (
    <PhaseGate minPhase={9} title="Innovation Showcase Paused">
      <MobileShell
        surface="white"
        fixedLayout
        bleedTop
        bleedBottom
        className="!bg-[#ff7a00] text-[#111111]"
      >
        {/* Top-right floating Home button */}
        <div className="pwa-safe-top absolute right-6 top-0 z-20 pt-3">
          <Link
            href="/home"
            aria-label="Home"
            onClick={() => triggerHaptic(6)}
            className="native-press flex size-[44px] items-center justify-center rounded-[22px] border border-[#e6e9f0] bg-white"
          >
            <Image
              src="/assets/showcase/icon-home.svg"
              alt=""
              width={20}
              height={20}
              unoptimized
              className="size-[20px]"
            />
          </Link>
        </div>

        {/* Concentric Rings + Trophy + Confirmation Copy */}
        <div className="relative flex min-h-0 flex-1 flex-col items-center justify-end overflow-hidden pb-10">
          {/* Concentric rings centered behind trophy */}
          <div className="pointer-events-none absolute left-1/2 top-[40px] size-[520px] -translate-x-1/2">
            <Image
              src="/assets/showcase/received-ring-1.svg"
              alt=""
              width={520}
              height={520}
              unoptimized
              className="absolute inset-0 size-[520px]"
            />
            <Image
              src="/assets/showcase/received-ring-2.svg"
              alt=""
              width={400}
              height={400}
              unoptimized
              className="absolute left-[60px] top-[60px] size-[400px]"
            />
            <Image
              src="/assets/showcase/received-ring-3.svg"
              alt=""
              width={280}
              height={280}
              unoptimized
              className="absolute left-[120px] top-[120px] size-[280px]"
            />
            <ScalePop
              delay={0.06}
              className="absolute left-[180px] top-[180px] flex size-[160px] items-center justify-center"
            >
              <Image
                src="/assets/showcase/received-circle-navy.svg"
                alt=""
                width={160}
                height={160}
                unoptimized
                className="absolute inset-0 size-[160px]"
              />
              <Image
                src="/assets/showcase/icon-cup-gold.svg"
                alt=""
                width={80}
                height={80}
                unoptimized
                className="relative z-10 size-[80px]"
              />
            </ScalePop>
          </div>

          <FadeUp delay={0.14} className="relative z-10 px-6 text-center">
            <h1 className="text-[30px] font-extrabold leading-[1.2] tracking-[-0.6px] text-[#071a52]">
              Entry received!
            </h1>
            <p className="mt-3 text-[14px] font-medium leading-[1.52] text-[#111111]">
              We’ll notify you when an admin
              <br />
              has reviewed your project.
            </p>
          </FadeUp>
        </div>

        {/* Bottom Primary CTA */}
        <div className="pwa-safe-bottom relative z-10 shrink-0 px-6 pb-6 pt-3">
          <Link
            href="/showcase"
            onClick={() => triggerHaptic(8)}
            className="native-press flex h-[56px] w-full items-center justify-center rounded-[18px] bg-[#071a52] text-[15px] font-bold text-white"
          >
            Back to Showcase
          </Link>
        </div>
      </MobileShell>
    </PhaseGate>
  );
}

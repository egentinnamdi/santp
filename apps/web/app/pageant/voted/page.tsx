"use client";

import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import { FadeUp, ScalePop } from "@/components/motion/primitives";
import { triggerHaptic } from "@/components/navigation/page-top-bar";
import { PhaseGate } from "@/components/providers/phase-provider";
import type { PageantCategory } from "@/lib/api-pageant";

function VotedContent() {
  const searchParams = useSearchParams();
  const voteType = searchParams.get("type") === "paid" ? "paid" : "free";
  const contestantName = searchParams.get("name")?.trim() || "Adaeze";
  const category: PageantCategory =
    searchParams.get("category") === "mr" ? "mr" : "miss";

  return (
    <PhaseGate minPhase={10} title="Vote counted">
      <MobileShell surface="navy" fixedLayout bleedTop bleedBottom>
        <div className="relative flex min-h-0 flex-1 flex-col justify-between overflow-hidden">
          {/* Floating Home Button */}
          <div className="pwa-safe-top pointer-events-none absolute inset-x-0 top-0 z-20 flex justify-end px-6">
            <Link
              href="/home"
              aria-label="Home"
              onClick={() => triggerHaptic(6)}
              className="native-press pointer-events-auto flex size-[44px] items-center justify-center rounded-[22px] border border-[#e6e9f0] bg-white"
            >
              <Image
                src="/assets/pageant/icon-home.svg"
                alt=""
                width={20}
                height={20}
                unoptimized
                className="size-[20px]"
              />
            </Link>
          </div>

          {/* Concentric Celebration Rings + Copy */}
          <div className="relative flex flex-1 flex-col items-center justify-center px-6 pt-12">
            <div className="relative flex size-[340px] items-center justify-center">
              <Image
                src="/assets/pageant/voted-ring-1.svg"
                alt=""
                width={520}
                height={520}
                unoptimized
                className="pointer-events-none absolute max-w-none size-[520px]"
              />
              <Image
                src="/assets/pageant/voted-ring-2.svg"
                alt=""
                width={400}
                height={400}
                unoptimized
                className="pointer-events-none absolute max-w-none size-[400px]"
              />
              <Image
                src="/assets/pageant/voted-ring-3.svg"
                alt=""
                width={280}
                height={280}
                unoptimized
                className="pointer-events-none absolute max-w-none size-[280px]"
              />

              {/* Decorative Stars */}
              <Image
                src="/assets/pageant/star-1.svg"
                alt=""
                width={18}
                height={18}
                unoptimized
                className="pointer-events-none absolute left-[31px] top-[50px] size-[18px]"
              />
              <Image
                src="/assets/pageant/star-2.svg"
                alt=""
                width={12}
                height={12}
                unoptimized
                className="pointer-events-none absolute right-[35px] top-[96px] size-[12px]"
              />
              <Image
                src="/assets/pageant/star-3.svg"
                alt=""
                width={20}
                height={20}
                unoptimized
                className="pointer-events-none absolute bottom-[32px] right-[49px] size-[20px]"
              />
              <Image
                src="/assets/pageant/star-4.svg"
                alt=""
                width={10}
                height={10}
                unoptimized
                className="pointer-events-none absolute bottom-[36px] left-[47px] size-[10px]"
              />

              <ScalePop className="relative flex size-[160px] items-center justify-center">
                <Image
                  src="/assets/pageant/voted-circle.svg"
                  alt=""
                  width={160}
                  height={160}
                  unoptimized
                  className="absolute inset-0 size-[160px]"
                />
                <Image
                  src="/assets/pageant/voted-check.svg"
                  alt=""
                  width={96}
                  height={96}
                  unoptimized
                  className="relative z-10 size-[96px]"
                />
              </ScalePop>
            </div>

            <FadeUp delay={0.1} className="relative z-10 mt-6 text-center">
              <h1 className="text-[30px] font-extrabold leading-[1.2] tracking-[-0.6px] text-white">
                {voteType === "paid" ? "Votes added!" : "Vote counted!"}
              </h1>

              {voteType === "paid" ? (
                <p className="mt-[14px] text-[14px] font-medium leading-[1.52] text-[#b9c6ea]">
                  Your payment went through and
                  <br />
                  {contestantName} has your votes.
                </p>
              ) : (
                <p className="mt-[14px] text-[14px] font-medium leading-[1.52] text-[#b9c6ea]">
                  Your free vote went to {contestantName}.
                </p>
              )}
            </FadeUp>
          </div>

          {/* Bottom Actions */}
          <div className="relative z-10 flex shrink-0 flex-col gap-[12px] px-6 pb-[calc(env(safe-area-inset-bottom,0px)+24px)] pt-4">
            <Link
              href={`/pageant/leaderboard?category=${category}`}
              onClick={() => triggerHaptic(8)}
              className="native-press flex h-[56px] w-full items-center justify-center rounded-[18px] bg-[#ff7a00] text-[15px] font-bold text-[#111111]"
            >
              See leaderboard
            </Link>
            <Link
              href={`/pageant?tab=${category}`}
              onClick={() => triggerHaptic(6)}
              className="native-press flex h-[56px] w-full items-center justify-center rounded-[18px] bg-[#19307a] text-[15px] font-bold text-white"
            >
              Back to contestants
            </Link>
          </div>
        </div>
      </MobileShell>
    </PhaseGate>
  );
}

export default function VotedPage() {
  return (
    <Suspense fallback={null}>
      <VotedContent />
    </Suspense>
  );
}

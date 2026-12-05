"use client";

import { motion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import {
  FadeUp,
  ScalePop,
  SPRING_SNAPPY,
} from "@/components/motion/primitives";
import { useRedirectIfAuthenticated } from "@/hooks/use-auth-redirect";
import { hasSeenOnboarding } from "@/lib/api";

const subscribeNoop = () => () => {};

export default function SplashPage() {
  const { checking } = useRedirectIfAuthenticated();
  const seenOnboarding = useSyncExternalStore(
    subscribeNoop,
    hasSeenOnboarding,
    () => false
  );

  return (
    <MobileShell surface="navy" className="justify-between px-6 pb-10 pt-16">
      <div className="flex flex-1 flex-col items-center justify-center pt-6">
        <ScalePop>
          <div className="flex size-[160px] items-center justify-center rounded-[44px] bg-white shadow-[0_20px_48px_rgba(0,0,0,0.22)]">
            <Image
              src="/assets/brand/santp-mark.svg"
              alt="SANTP EdTech Academy"
              width={120}
              height={120}
              unoptimized
              className="size-[120px]"
            />
          </div>
        </ScalePop>

        <FadeUp delay={0.1}>
          <h1 className="mt-10 text-center text-[46px] font-extrabold leading-[1.2] tracking-[-0.92px] text-white">
            SANTP
          </h1>
        </FadeUp>

        <FadeUp delay={0.16}>
          <p className="mt-0.5 text-center text-[22px] font-bold leading-[1.2] tracking-[-0.44px] text-[#ff7a00]">
            EdTech Academy
          </p>
        </FadeUp>

        <FadeUp delay={0.22}>
          <p className="mt-5 max-w-[300px] text-center text-[14px] font-medium leading-[1.45] text-[#b9c6ea]">
            Innovation · Learning
            <br />
            Development · Excellence
          </p>
        </FadeUp>
      </div>

      {checking ? (
        <div className="mt-10 flex h-[96px] items-center justify-center">
          <div className="size-6 animate-spin rounded-full border-2 border-white/25 border-t-[#ff7a00]" />
        </div>
      ) : (
        <FadeUp delay={0.06} className="mt-10 space-y-5">
          <motion.div whileTap={{ scale: 0.98 }} transition={SPRING_SNAPPY}>
            <Link
              href={seenOnboarding ? "/choose-role" : "/onboarding"}
              className="flex h-[54px] w-full items-center justify-center rounded-[16px] bg-[#ff7a00] text-[15px] font-bold text-[#111111]"
            >
              Get started
            </Link>
          </motion.div>

          <Link
            href="/login"
            className="block w-full py-1 text-center text-[14px] font-semibold text-white transition-opacity hover:opacity-85"
          >
            I already have an account
          </Link>
        </FadeUp>
      )}
    </MobileShell>
  );
}

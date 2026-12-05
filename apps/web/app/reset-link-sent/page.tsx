"use client";

import { motion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import { BackButton, HomeButton } from "@/components/auth/nav-buttons";
import {
  FadeUp,
  ScalePop,
  SPRING_SNAPPY,
} from "@/components/motion/primitives";

const subscribeNoop = () => () => {};

function getDevResetPath(): string | null {
  if (process.env.NODE_ENV !== "development") return null;
  return window.sessionStorage.getItem("santp_dev_reset_path");
}

export default function ResetLinkSentPage() {
  const devResetPath = useSyncExternalStore(
    subscribeNoop,
    getDevResetPath,
    () => null
  );

  return (
    <MobileShell surface="white" className="justify-between px-6 pb-8 pt-6">
      <div>
        <header className="flex items-center justify-between">
          <BackButton href="/forgot-password" />
          <HomeButton href="/" />
        </header>

        {/* Concentric circles + orange mail badge */}
        <div className="mt-14 flex flex-col items-center">
          <div className="relative flex size-[240px] items-center justify-center">
            <div
              aria-hidden="true"
              className="animate-santp-ripple absolute inset-0 rounded-full bg-[#f4f6fb]"
            />
            <div
              aria-hidden="true"
              style={{ animationDelay: "0.5s" }}
              className="animate-santp-ripple absolute size-[180px] rounded-full bg-[#eaf0fd]"
            />
            <ScalePop delay={0.06} className="relative z-10">
              <div className="flex size-[120px] items-center justify-center rounded-full bg-[#ff7a00] shadow-[0_14px_32px_rgba(255,122,0,0.28)]">
                <Image
                  src="/assets/icons/mail-dark.svg"
                  alt="Check email"
                  width={56}
                  height={56}
                  unoptimized
                  className="size-[56px]"
                />
              </div>
            </ScalePop>

            <span
              aria-hidden="true"
              className="animate-santp-float absolute left-[18px] top-[38px] size-[14px] rounded-full bg-[#f5b700]"
            />
            <span
              aria-hidden="true"
              style={{ animationDelay: "0.9s" }}
              className="animate-santp-float absolute bottom-[36px] right-[10px] size-[10px] rounded-full bg-[#0a47c2]"
            />
          </div>

          <FadeUp delay={0.16}>
            <h1 className="mt-11 text-center text-[26px] font-extrabold text-[#071a52]">
              Check your email.
            </h1>
            <p className="mt-2.5 text-center text-[13px] font-normal text-[#5b6472]">
              Open the link to set a new password.
            </p>
          </FadeUp>

          {devResetPath && (
            <FadeUp delay={0.22}>
              <Link
                href={devResetPath}
                className="mt-5 inline-flex items-center rounded-full border border-dashed border-[#0a47c2]/40 bg-[#eaf0fd]/60 px-4 py-2 text-[12px] font-bold text-[#0a47c2]"
              >
                Dev mode: Open reset link
              </Link>
            </FadeUp>
          )}
        </div>
      </div>

      <FadeUp delay={0.24} className="mt-10 space-y-3">
        <motion.div whileTap={{ scale: 0.98 }} transition={SPRING_SNAPPY}>
          <Link
            href="/login"
            className="flex h-[56px] w-full items-center justify-center rounded-[16px] bg-[#0a47c2] text-[15px] font-bold text-white"
          >
            Back to log in
          </Link>
        </motion.div>

        <motion.div whileTap={{ scale: 0.98 }} transition={SPRING_SNAPPY}>
          <Link
            href="/home"
            className="flex h-[56px] w-full items-center justify-center rounded-[16px] bg-[#eaf0fd] text-[15px] font-bold text-[#0a47c2]"
          >
            Go to Home
          </Link>
        </motion.div>
      </FadeUp>
    </MobileShell>
  );
}

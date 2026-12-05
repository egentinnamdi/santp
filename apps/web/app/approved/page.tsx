"use client";

import { motion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import {
  FadeUp,
  ScalePop,
  SPRING_SNAPPY,
} from "@/components/motion/primitives";
import { authApi, type AuthUser } from "@/lib/api";

export default function ApprovedPage() {
  const [user, setUser] = useState<AuthUser | null>(null);

  useEffect(() => {
    void authApi
      .getMe()
      .then((res) => {
        if (res.authenticated && res.user) {
          setUser(res.user);
        }
      })
      .catch(() => {});
  }, []);

  const firstName = user?.fullName.split(" ")[0] || "Member";

  return (
    <MobileShell
      surface="blue"
      className="relative justify-between overflow-hidden px-6 pb-8 pt-12"
    >
      {/* Concentric celebratory rings + check mark */}
      <div className="relative flex flex-1 flex-col items-center justify-center">
        <div className="relative flex size-[290px] items-center justify-center">
          {/* Outer rings with subtle ambient ripple */}
          <div
            aria-hidden="true"
            className="animate-santp-ripple pointer-events-none absolute size-[560px] rounded-full border border-white/15"
          />
          <div
            aria-hidden="true"
            style={{ animationDelay: "0.4s" }}
            className="animate-santp-ripple pointer-events-none absolute size-[420px] rounded-full border border-white/20"
          />
          <div
            aria-hidden="true"
            style={{ animationDelay: "0.8s" }}
            className="animate-santp-ripple pointer-events-none absolute size-[290px] rounded-full border border-white/25"
          />

          {/* Decorative floating dots */}
          <span
            aria-hidden="true"
            className="animate-santp-float absolute -left-2 top-5 size-[14px] rounded-full bg-[#f5b700]"
          />
          <span
            aria-hidden="true"
            style={{ animationDelay: "0.7s" }}
            className="animate-santp-float absolute right-1 top-14 size-[10px] rounded-full bg-white"
          />
          <span
            aria-hidden="true"
            style={{ animationDelay: "1.2s" }}
            className="animate-santp-float absolute bottom-6 right-2 size-[18px] rounded-full bg-[#f5b700]"
          />
          <span
            aria-hidden="true"
            style={{ animationDelay: "1.8s" }}
            className="animate-santp-float absolute bottom-4 left-4 size-[9px] rounded-full bg-white"
          />

          {/* Center orange circle with spring pop */}
          <ScalePop delay={0.08} className="relative z-10">
            <div className="flex size-[152px] items-center justify-center rounded-full bg-[#ff7a00] shadow-[0_20px_48px_rgba(7,26,82,0.28)]">
              <Image
                src="/assets/icons/check-lg-dark.svg"
                alt="Approved"
                width={96}
                height={96}
                unoptimized
                className="size-[96px]"
              />
            </div>
          </ScalePop>
        </div>

        <FadeUp delay={0.2}>
          <h1 className="mt-14 text-center text-[31px] font-extrabold leading-[1.16] tracking-[-0.775px] text-white">
            You&rsquo;re confirmed!
          </h1>
        </FadeUp>

        <FadeUp delay={0.28}>
          <p className="mt-3 max-w-[320px] text-center text-[14px] font-normal leading-[1.55] text-[#d5e0ff]">
            Welcome to SANTP EdTech Academy, {firstName}.
            <br />
            Your member tag is now active.
          </p>
        </FadeUp>
      </div>

      <FadeUp delay={0.34} className="relative z-10 mt-8">
        <motion.div whileTap={{ scale: 0.98 }} transition={SPRING_SNAPPY}>
          <Link
            href="/home"
            className="flex h-[56px] w-full items-center justify-center rounded-[18px] bg-[#ff7a00] text-[15px] font-bold text-[#111111]"
          >
            Go to Home
          </Link>
        </motion.div>
      </FadeUp>
    </MobileShell>
  );
}

"use client";

import { motion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import { BackButton, HomeButton } from "@/components/auth/nav-buttons";
import {
  FadeUp,
  ScalePop,
  SPRING_SNAPPY,
} from "@/components/motion/primitives";
import { ApiError, authApi } from "@/lib/api";

const subscribeNoop = () => () => {};

function getResetEmail(): string {
  return window.sessionStorage.getItem("santp_reset_email") ?? "";
}

function getDevResetPath(): string | null {
  if (process.env.NODE_ENV !== "development") return null;
  return window.sessionStorage.getItem("santp_dev_reset_path");
}

export default function ResetLinkSentPage() {
  const resetEmail = useSyncExternalStore(
    subscribeNoop,
    getResetEmail,
    () => ""
  );
  const devResetPath = useSyncExternalStore(
    subscribeNoop,
    getDevResetPath,
    () => null
  );

  const [cooldown, setCooldown] = useState(60);
  const [resending, setResending] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  const handleResend = async () => {
    if (!resetEmail || cooldown > 0 || resending) return;
    setResending(true);
    setStatusMessage(null);

    try {
      await authApi.forgotPassword(resetEmail);
      setStatusMessage("Reset link resent! Check your inbox.");
      setCooldown(60);
    } catch (err) {
      if (err instanceof ApiError) {
        setStatusMessage(err.message);
      } else {
        setStatusMessage("Could not resend reset link right now.");
      }
    } finally {
      setResending(false);
    }
  };

  return (
    <MobileShell surface="white" className="justify-between px-6 pb-8 pt-6">
      <div>
        <header className="flex items-center justify-between">
          <BackButton href="/forgot-password" />
          <HomeButton href="/" />
        </header>

        {/* Concentric circles + orange mail badge */}
        <div className="mt-12 flex flex-col items-center">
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

          <FadeUp delay={0.16} className="text-center">
            <h1 className="mt-10 text-center text-[26px] font-extrabold text-[#071a52]">
              Check your email.
            </h1>
            <p className="mt-2.5 max-w-[310px] text-center text-[13px] font-normal leading-relaxed text-[#5b6472]">
              {resetEmail ? (
                <>
                  We sent a reset link to{" "}
                  <strong className="font-bold text-[#111111]">
                    {resetEmail}
                  </strong>
                  . Open it to set a new password.
                </>
              ) : (
                "Open the link to set a new password."
              )}
            </p>
          </FadeUp>

          {resetEmail && (
            <FadeUp delay={0.2} className="mt-5 text-center">
              <button
                type="button"
                disabled={cooldown > 0 || resending}
                onClick={() => void handleResend()}
                className="cursor-pointer text-[13px] font-bold text-[#0a47c2] disabled:cursor-not-allowed disabled:text-[#8a94a6]"
              >
                {resending
                  ? "Resending..."
                  : cooldown > 0
                    ? `Resend link in ${cooldown}s`
                    : "Resend reset link"}
              </button>
              {statusMessage && (
                <p className="mt-2 text-[12px] font-semibold text-[#1c6b1c]">
                  {statusMessage}
                </p>
              )}
            </FadeUp>
          )}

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

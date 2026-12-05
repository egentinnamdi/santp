"use client";

import { AnimatePresence, motion } from "motion/react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import { BackButton, HomeButton } from "@/components/auth/nav-buttons";
import {
  FadeUp,
  ScalePop,
  SPRING_SNAPPY,
  STANDARD_EASE,
} from "@/components/motion/primitives";
import { ApiError, authApi } from "@/lib/api";

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await authApi.forgotPassword(email);
      if (typeof window !== "undefined") {
        window.sessionStorage.setItem("santp_reset_email", email);
        if (res.devResetPath) {
          window.sessionStorage.setItem(
            "santp_dev_reset_path",
            res.devResetPath
          );
        } else {
          window.sessionStorage.removeItem("santp_dev_reset_path");
        }
      }
      router.push("/reset-link-sent");
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Could not send reset link. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <MobileShell surface="white" className="px-6 pb-8 pt-6">
      <header className="flex items-center justify-between">
        <BackButton href="/login" />
        <p className="text-[16px] font-bold text-[#111111]">Reset password</p>
        <HomeButton href="/" />
      </header>

      <form onSubmit={handleSubmit} className="mt-8 flex flex-1 flex-col">
        <div className="flex flex-col items-center">
          <ScalePop delay={0.04}>
            <div className="flex size-[120px] items-center justify-center rounded-full bg-[#eaf0fd]">
              <Image
                src="/assets/icons/lock-blue.svg"
                alt=""
                width={56}
                height={56}
                unoptimized
                className="size-[56px]"
              />
            </div>
          </ScalePop>

          <FadeUp delay={0.1}>
            <h1 className="mt-8 text-center text-[24px] font-extrabold text-[#071a52]">
              Forgot your password?
            </h1>

            <p className="mt-2.5 text-center text-[13px] font-normal text-[#5b6472]">
              Enter your email and we&rsquo;ll send a reset link.
            </p>
          </FadeUp>
        </div>

        <FadeUp delay={0.16} className="mt-8 space-y-2">
          <label
            htmlFor="forgot-email"
            className="block text-[12px] font-semibold text-[#111111]"
          >
            Email
          </label>
          <div className="flex h-[56px] w-full items-center gap-3 rounded-[16px] border-[1.5px] border-[#0a47c2] bg-white px-4">
            <Image
              src="/assets/icons/mail-blue.svg"
              alt=""
              width={20}
              height={20}
              unoptimized
              className="size-[20px] shrink-0"
            />
            <input
              id="forgot-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="chidera@example.com"
              className="h-full w-full bg-transparent text-[14px] font-normal text-[#111111] outline-none placeholder:text-[#5b6472]"
            />
          </div>
        </FadeUp>

        <AnimatePresence>
          {error && (
            <motion.div
              key="forgot-error"
              role="alert"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: STANDARD_EASE }}
              className="mt-4 rounded-[14px] bg-[#fdecec] px-4 py-3 text-[13px] font-medium text-[#b42318]"
            >
              {error}
            </motion.div>
          )}
        </AnimatePresence>

        <FadeUp delay={0.22} className="mt-auto pt-8">
          <motion.button
            type="submit"
            whileTap={{ scale: 0.98 }}
            transition={SPRING_SNAPPY}
            disabled={submitting}
            className="flex h-[56px] w-full cursor-pointer items-center justify-center rounded-[16px] bg-[#0a47c2] text-[15px] font-bold text-white disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? "Sending..." : "Send reset link"}
          </motion.button>
        </FadeUp>
      </form>
    </MobileShell>
  );
}

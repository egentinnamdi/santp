"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import { BackButton, HomeButton } from "@/components/auth/nav-buttons";
import { PasswordField } from "@/components/auth/password-field";
import {
  FadeUp,
  SPRING_SNAPPY,
  STANDARD_EASE,
} from "@/components/motion/primitives";
import { ApiError, authApi } from "@/lib/api";

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    if (!token) {
      setError("Reset token is missing or invalid.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      await authApi.resetPassword({ token, password });
      setSuccess(true);
      setTimeout(() => router.push("/login"), 1200);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Could not reset password. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <MobileShell surface="white" className="px-6 pb-8 pt-6">
      <header className="flex items-center justify-between">
        <BackButton href="/login" />
        <p className="text-[16px] font-bold text-[#111111]">New password</p>
        <HomeButton href="/" />
      </header>

      <FadeUp>
        <h1 className="mt-7 text-[28px] font-extrabold leading-[1.16] tracking-[-0.7px] text-[#071a52]">
          Set a new password
        </h1>
        <p className="mt-2 text-[14px] text-[#5b6472]">
          Choose a strong password for your SANTP account.
        </p>
      </FadeUp>

      {success ? (
        <FadeUp className="mt-8 space-y-6">
          <div className="rounded-[18px] bg-[#e0f3e0] p-4 text-[14px] font-semibold text-[#1c6b1c]">
            Password updated! Redirecting you to log in...
          </div>
          <Link
            href="/login"
            className="flex h-[56px] w-full items-center justify-center rounded-[16px] bg-[#0a47c2] text-[15px] font-bold text-white"
          >
            Back to log in
          </Link>
        </FadeUp>
      ) : (
        <form onSubmit={handleSubmit} className="mt-7 flex flex-1 flex-col">
          <FadeUp delay={0.08} className="space-y-4">
            <PasswordField
              id="new-password"
              label="New password"
              value={password}
              onChange={setPassword}
              placeholder="At least 8 characters"
              autoComplete="new-password"
              showStrength
            />
            <PasswordField
              id="confirm-password"
              label="Confirm password"
              value={confirmPassword}
              onChange={setConfirmPassword}
              placeholder="Re-enter your new password"
              autoComplete="new-password"
            />
          </FadeUp>

          <AnimatePresence>
            {error && (
              <motion.div
                key="reset-error"
                role="alert"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: STANDARD_EASE }}
                className="mt-4 space-y-2 rounded-[14px] bg-[#fdecec] px-4 py-3 text-[13px] font-medium text-[#b42318]"
              >
                <p>{error}</p>
                <Link
                  href="/forgot-password"
                  className="inline-block font-bold text-[#0a47c2] underline"
                >
                  Request a new reset link
                </Link>
              </motion.div>
            )}
          </AnimatePresence>

          <FadeUp delay={0.16} className="mt-auto pt-8">
            <motion.button
              type="submit"
              whileTap={{ scale: 0.98 }}
              transition={SPRING_SNAPPY}
              disabled={submitting}
              className="flex h-[56px] w-full cursor-pointer items-center justify-center rounded-[16px] bg-[#0a47c2] text-[15px] font-bold text-white disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? "Updating..." : "Update password"}
            </motion.button>
          </FadeUp>
        </form>
      )}
    </MobileShell>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <MobileShell surface="white" className="items-center justify-center">
          <p className="text-[14px] font-medium text-[#5b6472]">Loading...</p>
        </MobileShell>
      }
    >
      <ResetPasswordForm />
    </Suspense>
  );
}

"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import { BackButton, HomeButton } from "@/components/auth/nav-buttons";
import { PasswordField } from "@/components/auth/password-field";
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

      <h1 className="mt-7 text-[28px] font-extrabold leading-[1.16] tracking-[-0.7px] text-[#071a52]">
        Set a new password
      </h1>
      <p className="mt-2 text-[14px] text-[#5b6472]">
        Choose a strong password for your SANTP account.
      </p>

      {success ? (
        <div className="mt-8 space-y-6">
          <div className="rounded-[18px] bg-[#e0f3e0] p-4 text-[14px] font-semibold text-[#1c6b1c]">
            Password updated! Redirecting you to log in...
          </div>
          <Link
            href="/login"
            className="flex h-[56px] w-full items-center justify-center rounded-[16px] bg-[#0a47c2] text-[15px] font-bold text-white"
          >
            Back to log in
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-7 flex flex-1 flex-col">
          <div className="space-y-4">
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
          </div>

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-[14px] bg-[#fdecec] px-4 py-3 text-[13px] font-medium text-[#b42318]"
            >
              {error}
            </div>
          )}

          <div className="mt-auto pt-8">
            <button
              type="submit"
              disabled={submitting}
              className="flex h-[56px] w-full cursor-pointer items-center justify-center rounded-[16px] bg-[#0a47c2] text-[15px] font-bold text-white transition-transform active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? "Updating..." : "Update password"}
            </button>
          </div>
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

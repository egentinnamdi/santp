"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import { BackButton } from "@/components/auth/nav-buttons";
import { PasswordField } from "@/components/auth/password-field";
import { ApiError, authApi, setGuestMode } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const { user } = await authApi.login({ email, password });
      setGuestMode(false);
      if (user.approvalStatus === "pending") {
        router.push("/pending");
      } else {
        router.push("/home");
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Could not log in. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleGuestBrowse = () => {
    setGuestMode(true);
    router.push("/home");
  };

  return (
    <MobileShell surface="white" className="justify-between px-6 pb-8 pt-6">
      <div>
        <BackButton href="/" />

        <div className="mt-7 flex size-[80px] items-center justify-center rounded-[22px] border-[0.5px] border-[#e6e9f0] bg-white shadow-[0_4px_16px_rgba(7,26,82,0.06)]">
          <Image
            src="/assets/brand/santp-mark.svg"
            alt="SANTP EdTech Academy"
            width={60}
            height={60}
            unoptimized
            className="size-[60px]"
          />
        </div>

        <h1 className="mt-6 text-[31px] font-extrabold leading-[1.16] tracking-[-0.775px] text-[#071a52]">
          Welcome back.
        </h1>
        <p className="mt-2.5 text-[14px] font-normal text-[#5b6472]">
          Log in to continue learning.
        </p>

        <form onSubmit={handleSubmit} className="mt-8 space-y-4">
          <div className="space-y-2">
            <label
              htmlFor="login-email"
              className="block text-[13px] font-bold text-[#111111]"
            >
              Email address
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="chidera@example.com"
              className="h-[52px] w-full rounded-[16px] border-2 border-transparent bg-[#f4f6fb] px-4 text-[14px] font-semibold text-[#111111] outline-none transition-colors placeholder:font-normal placeholder:text-[#5b6472] focus:border-[#0a47c2] focus:bg-white"
            />
          </div>

          <PasswordField
            id="login-password"
            value={password}
            onChange={setPassword}
            placeholder="Enter your password"
            autoComplete="current-password"
          />

          <div className="flex justify-end pt-0.5">
            <Link
              href="/forgot-password"
              className="text-[13px] font-bold text-[#0a47c2] hover:underline"
            >
              Forgot password?
            </Link>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-[14px] bg-[#fdecec] px-4 py-3 text-[13px] font-medium text-[#b42318]"
            >
              {error}
            </div>
          )}

          <div className="space-y-3 pt-4">
            <button
              type="submit"
              disabled={submitting}
              className="flex h-[56px] w-full cursor-pointer items-center justify-center rounded-[18px] bg-[#0a47c2] text-[15px] font-bold text-white transition-transform active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? "Logging in..." : "Log in"}
            </button>

            <button
              type="button"
              onClick={handleGuestBrowse}
              className="flex h-[56px] w-full cursor-pointer items-center justify-center rounded-[18px] bg-[#eaf0fd] text-[15px] font-bold text-[#0a47c2] transition-transform active:scale-[0.99]"
            >
              Browse as guest
            </button>
          </div>
        </form>
      </div>

      <div className="pt-8 text-center">
        <Link
          href="/choose-role"
          className="text-[14px] font-bold text-[#071a52] hover:underline"
        >
          New here?&nbsp;&nbsp;Create an account
        </Link>
      </div>
    </MobileShell>
  );
}

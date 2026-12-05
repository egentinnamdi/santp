"use client";

import { AnimatePresence, motion } from "motion/react";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import { BackButton } from "@/components/auth/nav-buttons";
import { PasswordField } from "@/components/auth/password-field";
import {
  FadeUp,
  SPRING_SNAPPY,
  STANDARD_EASE,
} from "@/components/motion/primitives";
import { useRedirectIfAuthenticated } from "@/hooks/use-auth-redirect";
import {
  ApiError,
  authApi,
  markOnboardingSeen,
  MEMBER_TYPE_META,
  setGuestMode,
  UNN_DEPARTMENTS,
} from "@/lib/api";
import { cn } from "@/lib/utils";

function SignUpForm() {
  useRedirectIfAuthenticated();
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawType = searchParams.get("type");
  const memberType: "within" | "outside" =
    rawType === "outside" ? "outside" : "within";
  const badge = MEMBER_TYPE_META[memberType];

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [department, setDepartment] = useState("");
  const [registrationNumber, setRegistrationNumber] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await authApi.signup({
        fullName,
        email,
        password,
        memberType,
        department: department || undefined,
        registrationNumber: registrationNumber || undefined,
      });
      markOnboardingSeen();
      setGuestMode(false);
      if (typeof window !== "undefined") {
        window.sessionStorage.setItem("santp_pending_verify_email", res.email);
      }
      router.push(`/verify-email?email=${encodeURIComponent(res.email)}`);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.code === "EMAIL_NOT_VERIFIED") {
          const pendingEmail =
            (err.details as { email?: string } | undefined)?.email || email;
          if (typeof window !== "undefined") {
            window.sessionStorage.setItem(
              "santp_pending_verify_email",
              pendingEmail
            );
          }
          router.push(
            `/verify-email?email=${encodeURIComponent(pendingEmail)}`
          );
          return;
        }
        setError(err.message);
      } else {
        setError("Could not create your account. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <MobileShell surface="white" className="px-6 pb-8 pt-6">
      <div className="flex items-center justify-between">
        <BackButton href="/choose-role" />
        <motion.span
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={SPRING_SNAPPY}
          className={cn(
            "inline-flex h-[30px] items-center rounded-full px-3.5 text-[12px] font-bold",
            badge.pillBg,
            badge.pillText
          )}
        >
          {badge.label}
        </motion.span>
      </div>

      <FadeUp>
        <h1 className="mt-5 text-[29px] font-extrabold leading-[1.16] tracking-[-0.725px] text-[#071a52]">
          Create account
        </h1>
        <p className="mt-2 text-[14px] font-normal text-[#5b6472]">
          Use your real details so we can confirm you.
        </p>
      </FadeUp>

      <form onSubmit={handleSubmit} className="mt-6 flex flex-1 flex-col">
        <FadeUp delay={0.08} className="space-y-4">
          {/* Full name */}
          <div className="space-y-2">
            <label
              htmlFor="signup-name"
              className="block text-[13px] font-bold text-[#111111]"
            >
              Full name
            </label>
            <input
              id="signup-name"
              type="text"
              autoComplete="name"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Chidera Okafor"
              className="h-[52px] w-full rounded-[16px] border-2 border-transparent bg-[#f4f6fb] px-4 text-[14px] font-semibold text-[#111111] outline-none transition-colors placeholder:font-normal placeholder:text-[#5b6472] focus:border-[#0a47c2] focus:bg-white"
            />
          </div>

          {/* Email */}
          <div className="space-y-2">
            <label
              htmlFor="signup-email"
              className="block text-[13px] font-bold text-[#111111]"
            >
              Email address
            </label>
            <input
              id="signup-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="chidera@example.com"
              className="h-[52px] w-full rounded-[16px] border-2 border-transparent bg-[#f4f6fb] px-4 text-[14px] font-semibold text-[#111111] outline-none transition-colors placeholder:font-normal placeholder:text-[#5b6472] focus:border-[#0a47c2] focus:bg-white"
            />
          </div>

          {/* Department */}
          <div className="space-y-2">
            <label
              htmlFor="signup-department"
              className="block text-[13px] font-bold text-[#111111]"
            >
              Department{memberType === "outside" ? " (optional)" : ""}
            </label>
            <div className="relative">
              <select
                id="signup-department"
                required={memberType === "within"}
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className={cn(
                  "h-[52px] w-full appearance-none rounded-[16px] border-2 border-transparent bg-[#f4f6fb] pl-4 pr-11 text-[14px] outline-none transition-colors focus:border-[#0a47c2] focus:bg-white",
                  department
                    ? "font-semibold text-[#111111]"
                    : "font-normal text-[#5b6472]"
                )}
              >
                <option value="">Select your department</option>
                {UNN_DEPARTMENTS.map((dept) => (
                  <option key={dept} value={dept} className="text-[#111111]">
                    {dept}
                  </option>
                ))}
              </select>
              <Image
                src="/assets/icons/chevron-down.svg"
                alt=""
                width={24}
                height={24}
                unoptimized
                className="pointer-events-none absolute right-3.5 top-1/2 size-[24px] -translate-y-1/2"
              />
            </div>
          </div>

          {/* Registration number */}
          <div className="space-y-2">
            <label
              htmlFor="signup-reg"
              className="block text-[13px] font-bold text-[#111111]"
            >
              Registration number{memberType === "outside" ? " (optional)" : ""}
            </label>
            <input
              id="signup-reg"
              type="text"
              required={memberType === "within"}
              value={registrationNumber}
              onChange={(e) => setRegistrationNumber(e.target.value)}
              placeholder="e.g. 2023/000000"
              className="h-[52px] w-full rounded-[16px] border-2 border-transparent bg-[#f4f6fb] px-4 text-[14px] font-semibold text-[#111111] outline-none transition-colors placeholder:font-normal placeholder:text-[#5b6472] focus:border-[#0a47c2] focus:bg-white"
            />
          </div>

          {/* Password with strength bar */}
          <PasswordField
            id="signup-password"
            value={password}
            onChange={setPassword}
            placeholder="Create a strong password"
            autoComplete="new-password"
            showStrength
          />
        </FadeUp>

        <AnimatePresence>
          {error && (
            <motion.div
              key="signup-error"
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

        <FadeUp delay={0.16} className="mt-auto pt-6">
          <motion.button
            type="submit"
            whileTap={{ scale: 0.98 }}
            transition={SPRING_SNAPPY}
            disabled={submitting}
            className="flex h-[56px] w-full cursor-pointer items-center justify-center rounded-[18px] bg-[#0a47c2] text-[15px] font-bold text-white disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? "Creating account..." : "Create account"}
          </motion.button>

          <p className="mt-4 text-center text-[11px] font-normal text-[#5b6472]">
            By continuing you agree to the Terms and Privacy Policy.
          </p>
        </FadeUp>
      </form>
    </MobileShell>
  );
}

export default function SignUpPage() {
  return (
    <Suspense
      fallback={
        <MobileShell surface="white" className="items-center justify-center">
          <p className="text-[14px] font-medium text-[#5b6472]">Loading...</p>
        </MobileShell>
      }
    >
      <SignUpForm />
    </Suspense>
  );
}

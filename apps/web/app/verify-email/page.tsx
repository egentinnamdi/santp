"use client";

import { CheckCircle2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import { BackButton, HomeButton } from "@/components/auth/nav-buttons";
import {
  FadeUp,
  ScalePop,
  SPRING_BOUNCY,
  SPRING_SNAPPY,
  STANDARD_EASE,
} from "@/components/motion/primitives";
import { useRedirectIfAuthenticated } from "@/hooks/use-auth-redirect";
import {
  ApiError,
  authApi,
  getAuthenticatedHomeRoute,
  markOnboardingSeen,
  setGuestMode,
} from "@/lib/api";
import { cn } from "@/lib/utils";

const CODE_LENGTH = 6;
const RESEND_COOLDOWN_SECONDS = 60;
const subscribeNoop = () => () => {};

function getStoredVerifyEmail(): string {
  return window.sessionStorage.getItem("santp_pending_verify_email") ?? "";
}

function VerifyEmailContent() {
  useRedirectIfAuthenticated();
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryEmail = searchParams.get("email") ?? "";
  const storedEmail = useSyncExternalStore(
    subscribeNoop,
    getStoredVerifyEmail,
    () => ""
  );
  const email = queryEmail || storedEmail;

  const [digits, setDigits] = useState<string[]>(Array(CODE_LENGTH).fill(""));
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [verified, setVerified] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(RESEND_COOLDOWN_SECONDS);

  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  const submitCode = useCallback(
    async (code: string) => {
      if (!email) {
        setError("Email address is missing. Please sign up or log in again.");
        return;
      }

      setError(null);
      setInfo(null);
      setSubmitting(true);

      try {
        const res = await authApi.verifyEmail({ email, code });
        markOnboardingSeen();
        setGuestMode(false);
        if (typeof window !== "undefined") {
          window.sessionStorage.removeItem("santp_pending_verify_email");
        }
        setVerified(true);
        window.setTimeout(() => {
          router.replace(getAuthenticatedHomeRoute(res.user));
        }, 1200);
      } catch (err) {
        if (err instanceof ApiError) {
          setError(err.message);
        } else {
          setError("Could not verify code. Please try again.");
        }
        setDigits(Array(CODE_LENGTH).fill(""));
        inputRefs.current[0]?.focus();
      } finally {
        setSubmitting(false);
      }
    },
    [email, router]
  );

  const handleDigitChange = (index: number, rawValue: string) => {
    const cleaned = rawValue.replace(/\D/g, "");
    if (!cleaned) {
      const next = [...digits];
      next[index] = "";
      setDigits(next);
      return;
    }

    // Handle autofill or multi-character paste inside one box
    if (cleaned.length > 1) {
      const next = Array(CODE_LENGTH).fill("");
      for (let i = 0; i < Math.min(CODE_LENGTH, cleaned.length); i++) {
        next[i] = cleaned[i];
      }
      setDigits(next);
      const focusIdx = Math.min(cleaned.length, CODE_LENGTH - 1);
      inputRefs.current[focusIdx]?.focus();
      if (cleaned.length >= CODE_LENGTH && !submitting) {
        void submitCode(cleaned.slice(0, CODE_LENGTH));
      }
      return;
    }

    const next = [...digits];
    next[index] = cleaned;
    setDigits(next);
    setError(null);

    if (index < CODE_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }

    const fullCode = next.join("");
    if (fullCode.length === CODE_LENGTH && !submitting) {
      void submitCode(fullCode);
    }
  };

  const handleKeyDown = (
    index: number,
    e: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (e.key === "Backspace" && !digits[index] && index > 0) {
      const next = [...digits];
      next[index - 1] = "";
      setDigits(next);
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowLeft" && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < CODE_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "");
    if (!pasted) return;

    const next = Array(CODE_LENGTH).fill("");
    for (let i = 0; i < Math.min(CODE_LENGTH, pasted.length); i++) {
      next[i] = pasted[i];
    }
    setDigits(next);
    setError(null);

    const focusIdx = Math.min(pasted.length, CODE_LENGTH - 1);
    inputRefs.current[focusIdx]?.focus();

    if (pasted.length >= CODE_LENGTH && !submitting) {
      void submitCode(pasted.slice(0, CODE_LENGTH));
    }
  };

  const handleFormSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fullCode = digits.join("");
    if (fullCode.length < CODE_LENGTH) {
      setError("Enter all 6 digits from your email.");
      return;
    }
    void submitCode(fullCode);
  };

  const handleResend = async () => {
    if (!email || cooldown > 0 || resending) return;
    setError(null);
    setInfo(null);
    setResending(true);

    try {
      const res = await authApi.resendVerification(email);
      setInfo(res.message);
      setCooldown(RESEND_COOLDOWN_SECONDS);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        const retryAfter = (
          err.details as { retryAfterSeconds?: number } | undefined
        )?.retryAfterSeconds;
        if (retryAfter) {
          setCooldown(retryAfter);
        }
      } else {
        setError("Could not resend verification code. Please try again.");
      }
    } finally {
      setResending(false);
    }
  };

  const joinedCode = digits.join("");

  return (
    <MobileShell surface="white" className="px-6 pb-8 pt-6">
      <header className="flex items-center justify-between">
        <BackButton href="/signup" />
        <p className="text-[16px] font-bold text-[#111111]">Verify email</p>
        <HomeButton href="/" />
      </header>

      {verified ? (
        <div className="flex flex-1 flex-col items-center justify-center text-center">
          <motion.div
            initial={{ scale: 0.7, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={SPRING_BOUNCY}
            className="flex size-[112px] items-center justify-center rounded-full bg-[#e0f3e0] text-[#1c6b1c]"
          >
            <CheckCircle2 className="size-14" />
          </motion.div>
          <FadeUp delay={0.1}>
            <h1 className="mt-7 text-[26px] font-extrabold text-[#071a52]">
              Email verified!
            </h1>
            <p className="mt-2.5 max-w-[300px] text-[13px] leading-relaxed text-[#5b6472]">
              Your SANTP account is created. We&rsquo;ve sent a confirmation
              email to your inbox — taking you to your member pass now...
            </p>
          </FadeUp>
        </div>
      ) : (
        <form onSubmit={handleFormSubmit} className="mt-8 flex flex-1 flex-col">
          <div className="flex flex-col items-center text-center">
            <ScalePop delay={0.04}>
              <div className="relative flex size-[120px] items-center justify-center">
                <div
                  aria-hidden="true"
                  className="animate-santp-ripple absolute inset-0 rounded-full bg-[#eaf0fd]"
                />
                <div className="relative z-10 flex size-[88px] items-center justify-center rounded-full bg-[#ff7a00] shadow-[0_12px_28px_rgba(255,122,0,0.28)]">
                  <Image
                    src="/assets/icons/mail-dark.svg"
                    alt="Verification email"
                    width={42}
                    height={42}
                    unoptimized
                    className="size-[42px]"
                  />
                </div>
              </div>
            </ScalePop>

            <FadeUp delay={0.1}>
              <h1 className="mt-6 text-[26px] font-extrabold leading-[1.18] tracking-[-0.6px] text-[#071a52]">
                Enter verification code
              </h1>
              <p className="mt-2.5 max-w-[320px] text-[13px] leading-[1.55] text-[#5b6472]">
                We sent a 6-digit code to{" "}
                <strong className="font-bold text-[#111111]">
                  {email || "your email address"}
                </strong>
                . Enter it below to verify your account.
              </p>
            </FadeUp>
          </div>

          {/* 6-digit OTP input grid */}
          <FadeUp delay={0.16} className="mt-8">
            <div
              className="grid grid-cols-6 gap-2.5"
              role="group"
              aria-label="6-digit verification code"
            >
              {digits.map((digit, index) => (
                <input
                  key={index}
                  ref={(el) => {
                    inputRefs.current[index] = el;
                  }}
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  autoComplete={index === 0 ? "one-time-code" : "off"}
                  maxLength={6}
                  aria-label={`Digit ${index + 1}`}
                  value={digit}
                  disabled={submitting}
                  onChange={(e) => handleDigitChange(index, e.target.value)}
                  onKeyDown={(e) => handleKeyDown(index, e)}
                  onPaste={handlePaste}
                  onFocus={(e) => e.currentTarget.select()}
                  className={cn(
                    "h-[58px] w-full rounded-[16px] text-center font-mono text-[22px] font-extrabold text-[#071a52] outline-none transition-all",
                    digit
                      ? "border-2 border-[#0a47c2] bg-white shadow-[0_4px_12px_rgba(10,71,194,0.1)]"
                      : "border-2 border-transparent bg-[#f4f6fb] focus:border-[#0a47c2] focus:bg-white"
                  )}
                />
              ))}
            </div>
          </FadeUp>

          <AnimatePresence>
            {error && (
              <motion.div
                key="verify-error"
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

            {info && !error && (
              <motion.div
                key="verify-info"
                role="status"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: STANDARD_EASE }}
                className="mt-4 rounded-[14px] bg-[#e0f3e0] px-4 py-3 text-[13px] font-semibold text-[#1c6b1c]"
              >
                {info}
              </motion.div>
            )}
          </AnimatePresence>

          <FadeUp delay={0.2} className="mt-6 text-center">
            <p className="text-[13px] text-[#5b6472]">
              Didn&rsquo;t receive the code?{" "}
              <button
                type="button"
                disabled={cooldown > 0 || resending}
                onClick={() => void handleResend()}
                className="cursor-pointer font-bold text-[#0a47c2] disabled:cursor-not-allowed disabled:text-[#8a94a6]"
              >
                {resending
                  ? "Sending..."
                  : cooldown > 0
                    ? `Resend in ${cooldown}s`
                    : "Resend code"}
              </button>
            </p>
            <p className="mt-1.5 text-[11px] text-[#8a94a6]">
              Check your spam or promotions folder if it takes more than a
              minute.
            </p>
          </FadeUp>

          <FadeUp delay={0.24} className="mt-auto pt-8">
            <motion.button
              type="submit"
              whileTap={{ scale: 0.98 }}
              transition={SPRING_SNAPPY}
              disabled={submitting || joinedCode.length < CODE_LENGTH}
              className="flex h-[56px] w-full cursor-pointer items-center justify-center rounded-[18px] bg-[#0a47c2] text-[15px] font-bold text-white disabled:cursor-not-allowed disabled:opacity-55"
            >
              {submitting ? "Verifying..." : "Verify email"}
            </motion.button>
          </FadeUp>
        </form>
      )}
    </MobileShell>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <MobileShell surface="white" className="items-center justify-center">
          <p className="text-[14px] font-medium text-[#5b6472]">Loading...</p>
        </MobileShell>
      }
    >
      <VerifyEmailContent />
    </Suspense>
  );
}

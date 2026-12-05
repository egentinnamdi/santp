"use client";

import { AnimatePresence, motion } from "motion/react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import { FadeUp, STANDARD_EASE } from "@/components/motion/primitives";
import {
  PageTopBar,
  triggerHaptic,
} from "@/components/navigation/page-top-bar";
import { PhaseGate } from "@/components/providers/phase-provider";
import { ApiError, profileApi } from "@/lib/api";
import { cn } from "@/lib/utils";

function evaluatePasswordStrength(pw: string): {
  bars: number;
  label: string;
  barColor: string;
  textColor: string;
} {
  if (!pw) {
    return {
      bars: 0,
      label: "",
      barColor: "bg-[#e6e9f0]",
      textColor: "text-[#5b6472]",
    };
  }

  let score = 0;
  if (pw.length >= 8) score++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
  if (/\d/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw) || pw.length >= 12) score++;

  if (score <= 1) {
    return {
      bars: 1,
      label: "Weak password",
      barColor: "bg-[#d92d20]",
      textColor: "text-[#c62828]",
    };
  }
  if (score === 2) {
    return {
      bars: 2,
      label: "Fair password",
      barColor: "bg-[#ff7a00]",
      textColor: "text-[#c45c00]",
    };
  }
  if (score === 3) {
    return {
      bars: 3,
      label: "Strong password",
      barColor: "bg-[#2e9e2e]",
      textColor: "text-[#1e6b1e]",
    };
  }
  return {
    bars: 4,
    label: "Very strong password",
    barColor: "bg-[#2e9e2e]",
    textColor: "text-[#1e6b1e]",
  };
}

export default function ChangePasswordPage() {
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [focusedField, setFocusedField] = useState<
    "current" | "new" | "confirm" | null
  >("new");
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const strength = useMemo(
    () => evaluatePasswordStrength(newPassword),
    [newPassword]
  );

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((curr) => (curr === message ? null : curr));
    }, 2600);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    if (newPassword.length < 8) {
      showToast("New password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast("Passwords do not match.");
      return;
    }

    triggerHaptic(10);
    setSubmitting(true);
    try {
      await profileApi.changePassword({ currentPassword, newPassword });
      showToast("Password updated.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      window.setTimeout(() => {
        router.back();
      }, 750);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        router.replace("/login");
      } else {
        showToast(
          err instanceof ApiError
            ? err.message
            : "Could not update password right now."
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PhaseGate minPhase={8} title="Password Paused">
      <MobileShell
        surface="white"
        fixedLayout
        bleedTop
        bleedBottom
        enableSwipeBack
        swipeBackHref="/profile/settings"
      >
        <PageTopBar title="Password" backHref="/profile/settings" showHome />

        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="native-scroll min-h-0 flex-1 px-6 pb-8 pt-3">
            <FadeUp>
              <h2 className="text-[26px] font-extrabold leading-tight text-[#071a52]">
                Keep it safe.
              </h2>

              <div className="mt-6 space-y-5">
                {/* Current password */}
                <div>
                  <label
                    htmlFor="current-password"
                    className="block text-[12px] font-semibold text-[#111111]"
                  >
                    Current password
                  </label>
                  <div
                    className={cn(
                      "mt-2 flex h-[56px] items-center gap-3 rounded-[16px] px-4 transition-colors",
                      focusedField === "current"
                        ? "border-[1.5px] border-[#0a47c2] bg-white"
                        : "bg-[#f4f6fb]"
                    )}
                  >
                    <Image
                      src={
                        focusedField === "current"
                          ? "/assets/profile/field-lock-active.svg"
                          : "/assets/profile/field-lock.svg"
                      }
                      alt=""
                      width={20}
                      height={20}
                      unoptimized
                      className="size-[20px] shrink-0"
                    />
                    <input
                      id="current-password"
                      type="password"
                      required
                      autoComplete="current-password"
                      value={currentPassword}
                      onFocus={() => setFocusedField("current")}
                      onBlur={() => setFocusedField(null)}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="••••••••"
                      className="h-full min-w-0 flex-1 bg-transparent text-[14px] text-[#111111] outline-none placeholder:text-[#8a93a5]"
                    />
                  </div>
                </div>

                {/* New password + 4-bar strength indicator */}
                <div>
                  <label
                    htmlFor="new-password"
                    className="block text-[12px] font-semibold text-[#111111]"
                  >
                    New password
                  </label>
                  <div
                    className={cn(
                      "mt-2 flex h-[56px] items-center gap-3 rounded-[16px] px-4 transition-colors",
                      focusedField === "new"
                        ? "border-[1.5px] border-[#0a47c2] bg-white"
                        : "bg-[#f4f6fb]"
                    )}
                  >
                    <Image
                      src={
                        focusedField === "new"
                          ? "/assets/profile/field-lock-active.svg"
                          : "/assets/profile/field-lock.svg"
                      }
                      alt=""
                      width={20}
                      height={20}
                      unoptimized
                      className="size-[20px] shrink-0"
                    />
                    <input
                      id="new-password"
                      type="password"
                      required
                      autoComplete="new-password"
                      value={newPassword}
                      onFocus={() => setFocusedField("new")}
                      onBlur={() => setFocusedField(null)}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="••••••••••"
                      className="h-full min-w-0 flex-1 bg-transparent text-[14px] text-[#111111] outline-none placeholder:text-[#8a93a5]"
                    />
                  </div>

                  {/* 4-segment strength bar */}
                  <div className="mt-3.5 grid grid-cols-4 gap-1.5">
                    {[1, 2, 3, 4].map((seg) => (
                      <div
                        key={seg}
                        className={cn(
                          "h-[6px] rounded-[3px] transition-colors",
                          seg <= strength.bars
                            ? strength.barColor
                            : "bg-[#e6e9f0]"
                        )}
                      />
                    ))}
                  </div>
                  {strength.label && (
                    <p
                      className={cn(
                        "mt-2 text-[11px] font-bold",
                        strength.textColor
                      )}
                    >
                      {strength.label}
                    </p>
                  )}
                </div>

                {/* Confirm password */}
                <div>
                  <label
                    htmlFor="confirm-password"
                    className="block text-[12px] font-semibold text-[#111111]"
                  >
                    Confirm password
                  </label>
                  <div
                    className={cn(
                      "mt-2 flex h-[56px] items-center gap-3 rounded-[16px] px-4 transition-colors",
                      focusedField === "confirm"
                        ? "border-[1.5px] border-[#0a47c2] bg-white"
                        : "bg-[#f4f6fb]"
                    )}
                  >
                    <Image
                      src={
                        focusedField === "confirm"
                          ? "/assets/profile/field-lock-active.svg"
                          : "/assets/profile/field-lock.svg"
                      }
                      alt=""
                      width={20}
                      height={20}
                      unoptimized
                      className="size-[20px] shrink-0"
                    />
                    <input
                      id="confirm-password"
                      type="password"
                      required
                      autoComplete="new-password"
                      value={confirmPassword}
                      onFocus={() => setFocusedField("confirm")}
                      onBlur={() => setFocusedField(null)}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="••••••••••"
                      className="h-full min-w-0 flex-1 bg-transparent text-[14px] text-[#111111] outline-none placeholder:text-[#8a93a5]"
                    />
                  </div>
                </div>
              </div>
            </FadeUp>
          </div>

          {/* Fixed Bottom Update Button */}
          <div className="native-chrome pwa-safe-bottom z-30 shrink-0 bg-white/95 px-6 pt-3 backdrop-blur-md">
            <button
              type="submit"
              disabled={
                !currentPassword ||
                !newPassword ||
                !confirmPassword ||
                submitting
              }
              className="native-press flex h-[56px] w-full cursor-pointer items-center justify-center rounded-[16px] bg-[#0a47c2] text-[15px] font-bold text-white disabled:opacity-55"
            >
              {submitting ? "Updating..." : "Update password"}
            </button>
          </div>
        </form>

        <AnimatePresence>
          {toast && (
            <motion.div
              key="password-toast"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              transition={{ duration: 0.2, ease: STANDARD_EASE }}
              className="pointer-events-none fixed bottom-24 left-1/2 z-40 w-[calc(100%-3rem)] max-w-[360px] -translate-x-1/2 rounded-[14px] bg-[#071a52] px-4 py-3 text-center text-[13px] font-semibold text-white shadow-lg"
            >
              {toast}
            </motion.div>
          )}
        </AnimatePresence>
      </MobileShell>
    </PhaseGate>
  );
}

"use client";

import { motion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import { FadeUp, SPRING_SNAPPY } from "@/components/motion/primitives";
import {
  authApi,
  type AuthUser,
  isGuestMode,
  MEMBER_TYPE_META,
  setGuestMode,
} from "@/lib/api";
import { cn } from "@/lib/utils";

export default function PhaseOneHomeHandoffPage() {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [guest, setGuest] = useState(false);
  const [loading, setLoading] = useState(true);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    void authApi
      .getMe()
      .then((res) => {
        if (res.authenticated && res.user) {
          setUser(res.user);
        }
        setGuest(isGuestMode());
      })
      .catch(() => {
        setGuest(isGuestMode());
      })
      .finally(() => setLoading(false));
  }, []);

  const handleLogout = async () => {
    setSigningOut(true);
    try {
      await authApi.logout();
    } finally {
      setGuestMode(false);
      router.push("/");
    }
  };

  const badge = user
    ? MEMBER_TYPE_META[user.memberType]
    : MEMBER_TYPE_META.guest;

  return (
    <MobileShell surface="white" className="justify-between px-6 pb-8 pt-10">
      <div>
        <FadeUp className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex size-[48px] items-center justify-center rounded-[14px] border border-[#e6e9f0] bg-white">
              <Image
                src="/assets/brand/santp-mark.svg"
                alt="SANTP"
                width={32}
                height={32}
                unoptimized
                className="size-[32px]"
              />
            </div>
            <div>
              <p className="text-[12px] font-semibold text-[#5b6472]">
                SANTP EdTech Academy
              </p>
              <p className="text-[16px] font-extrabold text-[#071a52]">
                {loading
                  ? "Checking session..."
                  : user
                    ? user.fullName
                    : guest
                      ? "Guest Explorer"
                      : "Visitor"}
              </p>
            </div>
          </div>

          <span
            className={cn(
              "inline-flex h-[28px] items-center rounded-full px-3 text-[11px] font-bold",
              badge.pillBg,
              badge.pillText
            )}
          >
            {badge.label}
          </span>
        </FadeUp>

        <FadeUp delay={0.1}>
          <div className="mt-8 rounded-[24px] bg-[#071a52] p-6 text-white shadow-[0_14px_32px_rgba(7,26,82,0.18)]">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.06em] text-[#ff7a00]">
              PHASE 1 COMPLETE
            </p>
            <h1 className="mt-2 text-[24px] font-extrabold leading-tight">
              Onboarding &amp; Sign In Verified
            </h1>
            <p className="mt-2.5 text-[13px] leading-relaxed text-[#b9c6ea]">
              {user
                ? `Signed in as ${user.email} (${user.approvalStatus}).`
                : "Browsing in guest mode."}{" "}
              Phase 2 (Home, search &amp; notifications) will mount right here
              next.
            </p>

            {user?.approvalStatus === "pending" && (
              <Link
                href="/pending"
                className="mt-4 inline-flex h-[40px] items-center rounded-[12px] bg-[#ff7a00] px-4 text-[13px] font-bold text-[#111111]"
              >
                View pending pass
              </Link>
            )}
          </div>
        </FadeUp>
      </div>

      <FadeUp delay={0.18} className="mt-8 space-y-3">
        {user ? (
          <motion.button
            type="button"
            whileTap={{ scale: 0.98 }}
            transition={SPRING_SNAPPY}
            onClick={() => void handleLogout()}
            disabled={signingOut}
            className="flex h-[54px] w-full cursor-pointer items-center justify-center rounded-[16px] bg-[#eaf0fd] text-[15px] font-bold text-[#0a47c2]"
          >
            {signingOut ? "Signing out..." : "Sign out"}
          </motion.button>
        ) : (
          <motion.div whileTap={{ scale: 0.98 }} transition={SPRING_SNAPPY}>
            <Link
              href="/login"
              className="flex h-[54px] w-full items-center justify-center rounded-[16px] bg-[#0a47c2] text-[15px] font-bold text-white"
            >
              Log in or create account
            </Link>
          </motion.div>
        )}

        <Link
          href="/"
          className="block py-2 text-center text-[13px] font-semibold text-[#5b6472] hover:text-[#071a52]"
        >
          Back to Splash
        </Link>
      </FadeUp>
    </MobileShell>
  );
}

"use client";

import { motion } from "motion/react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import { BackButton } from "@/components/auth/nav-buttons";
import {
  FadeUp,
  SPRING_SNAPPY,
  StaggerItem,
  StaggerList,
} from "@/components/motion/primitives";
import { authApi, type AuthUser, setGuestMode } from "@/lib/api";

const isDev = process.env.NODE_ENV === "development";

export default function PendingApprovalPage() {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadUser() {
      try {
        const res = await authApi.getMe();
        if (!active) return;
        if (!res.authenticated || !res.user) {
          router.replace("/login");
          return;
        }
        setUser(res.user);
        if (res.user.approvalStatus === "approved") {
          router.replace("/approved");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadUser();
    return () => {
      active = false;
    };
  }, [router]);

  const handleRefreshStatus = async () => {
    setChecking(true);
    setStatusNote(null);

    try {
      const res = await authApi.getMe();
      if (!res.authenticated || !res.user) {
        router.replace("/login");
        return;
      }
      setUser(res.user);
      if (res.user.approvalStatus === "approved") {
        router.replace("/approved");
        return;
      }
      setStatusNote("Still awaiting admin confirmation.");
    } catch {
      setStatusNote("Could not refresh status right now.");
    } finally {
      setChecking(false);
    }
  };

  const handleDevApprove = async () => {
    if (!user) return;
    setChecking(true);
    try {
      await authApi.updateApproval(user.id, "approved");
      router.push("/approved");
    } catch {
      setStatusNote("Could not confirm account.");
      setChecking(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await authApi.logout();
    } finally {
      setGuestMode(false);
      router.replace("/login");
    }
  };

  const handleExploreAsGuest = () => {
    setGuestMode(true);
    router.push("/home");
  };

  return (
    <MobileShell surface="white" className="justify-between px-6 pb-8 pt-6">
      <div>
        <BackButton onClick={() => void handleSignOut()} ariaLabel="Sign out" />

        <FadeUp>
          <h1 className="mt-6 text-[31px] font-extrabold leading-[1.16] tracking-[-0.775px] text-[#071a52]">
            You&rsquo;re almost in.
          </h1>

          <p className="mt-3 text-[14px] font-normal leading-[1.55] text-[#5b6472]">
            An admin is checking your details.
            <br />
            We&rsquo;ll notify you when you&rsquo;re confirmed.
          </p>
        </FadeUp>

        {/* SANTP Member Pass Card */}
        <FadeUp delay={0.08}>
          <motion.button
            type="button"
            whileTap={{ scale: 0.985 }}
            transition={SPRING_SNAPPY}
            onClick={() => void handleRefreshStatus()}
            disabled={checking}
            className="relative mt-7 block h-[172px] w-full cursor-pointer overflow-hidden rounded-[26px] bg-[#071a52] p-[22px] text-left shadow-[0_14px_32px_rgba(7,26,82,0.18)]"
          >
            {/* Decorative orange ring top-right */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-[70px] right-[-46px] size-[190px] rounded-full border-[26px] border-[#ff7a00]"
            />

            <p className="relative z-10 text-[11px] font-extrabold uppercase tracking-[0.04em] text-[#b9c6ea]">
              SANTP MEMBER PASS
            </p>

            <p className="relative z-10 mt-10 truncate pr-16 text-[22px] font-extrabold leading-[1.16] tracking-[-0.55px] text-white">
              {loading ? "Loading..." : user?.fullName || "Academy Member"}
            </p>

            <div className="relative z-10 mt-4 inline-flex h-[28px] items-center justify-center rounded-full bg-[#ff7a00] px-4">
              <span className="text-[11px] font-extrabold tracking-[0.03em] text-[#111111]">
                {checking ? "CHECKING..." : "PENDING"}
              </span>
            </div>
          </motion.button>
        </FadeUp>

        {statusNote && (
          <p className="mt-2.5 text-center text-[12px] font-medium text-[#5b6472]">
            {statusNote}
          </p>
        )}

        {/* 3-Step Approval Timeline */}
        <StaggerList delay={0.14} stagger={0.09} className="mt-9 space-y-0">
          {/* Step 1: Account created */}
          <StaggerItem className="flex items-start gap-4">
            <div className="flex flex-col items-center">
              <div className="flex size-[36px] items-center justify-center rounded-full bg-[#0a47c2]">
                <Image
                  src="/assets/icons/check-white.svg"
                  alt=""
                  width={20}
                  height={20}
                  unoptimized
                  className="size-[20px]"
                />
              </div>
              <div className="h-[40px] w-[2px] bg-[#0a47c2]" />
            </div>
            <div className="pt-0.5">
              <p className="text-[15px] font-bold leading-snug text-[#111111]">
                Account created
              </p>
              <p className="text-[12px] font-normal text-[#5b6472]">Done</p>
            </div>
          </StaggerItem>

          {/* Step 2: Admin review (with subtle live pulse ring) */}
          <StaggerItem className="flex items-start gap-4">
            <div className="flex flex-col items-center">
              <div className="relative flex size-[36px] items-center justify-center">
                <span
                  aria-hidden="true"
                  className="animate-santp-pulse absolute inset-0 rounded-full border-2 border-[#ff7a00]"
                />
                <div className="relative flex size-[36px] items-center justify-center rounded-full border-2 border-[#ff7a00] bg-white">
                  <span className="size-[10px] rounded-full bg-[#ff7a00]" />
                </div>
              </div>
              <div className="h-[40px] w-[2px] bg-[#e6e9f0]" />
            </div>
            <div className="pt-0.5">
              <p className="text-[15px] font-bold leading-snug text-[#111111]">
                Admin review
              </p>
              <p className="text-[12px] font-normal text-[#5b6472]">
                In progress
              </p>
            </div>
          </StaggerItem>

          {/* Step 3: Member access */}
          <StaggerItem className="flex items-start gap-4">
            <div className="flex size-[36px] shrink-0 items-center justify-center rounded-full bg-[#f4f6fb]" />
            <div className="pt-0.5">
              <p className="text-[15px] font-bold leading-snug text-[#5b6472]">
                Member access
              </p>
              <p className="text-[12px] font-normal text-[#5b6472]">
                Locked until confirmed
              </p>
            </div>
          </StaggerItem>
        </StaggerList>
      </div>

      <FadeUp delay={0.28} className="mt-8 space-y-3">
        {isDev && user && (
          <button
            type="button"
            onClick={() => void handleDevApprove()}
            disabled={checking}
            className="flex h-[44px] w-full cursor-pointer items-center justify-center rounded-[14px] border border-dashed border-[#0a47c2]/40 bg-white text-[12px] font-bold text-[#0a47c2] transition-colors hover:bg-[#eaf0fd]/50"
          >
            Dev mode: Simulate admin approval
          </button>
        )}

        <motion.button
          type="button"
          whileTap={{ scale: 0.98 }}
          transition={SPRING_SNAPPY}
          onClick={handleExploreAsGuest}
          className="flex h-[56px] w-full cursor-pointer items-center justify-center rounded-[18px] bg-[#eaf0fd] text-[15px] font-bold text-[#0a47c2]"
        >
          Explore as guest meanwhile
        </motion.button>
      </FadeUp>
    </MobileShell>
  );
}

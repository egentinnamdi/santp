"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import { FadeUp } from "@/components/motion/primitives";
import { PullToRefresh } from "@/components/native/pull-to-refresh";
import { triggerHaptic } from "@/components/navigation/page-top-bar";
import { PhaseGate } from "@/components/providers/phase-provider";
import {
  healthSportsApi,
  type OutreachDetails,
} from "@/lib/api-health-sports";
import { getCached, setCached } from "@/lib/client-cache";

const FALLBACK_OUTREACH: OutreachDetails = {
  title: "Campus health outreach",
  description:
    "Free basic checks for members. Dates are samples until the academy confirms.",
  heroImageUrl: "/assets/health-sports/photo-outreach.png",
  emergencyNote: "This is not for emergencies. Go to a clinic right away.",
  services: [
    {
      id: "blood-pressure",
      title: "Blood pressure",
      durationLabel: "About 5 minutes",
    },
    {
      id: "weight-and-height",
      title: "Weight and height",
      durationLabel: "About 5 minutes",
    },
    {
      id: "talk-to-a-nurse",
      title: "Talk to a nurse",
      durationLabel: "Private, 10 minutes",
    },
  ],
  availableDays: ["Friday, 18 Dec", "Monday, 21 Dec", "Wednesday, 23 Dec"],
  availableTimes: ["9:00 AM", "10:00 AM", "11:00 AM", "2:00 PM", "3:00 PM"],
  myBookings: [],
};

function HealthOutreachContent() {
  const [outreach, setOutreach] = useState<OutreachDetails>(FALLBACK_OUTREACH);

  const loadOutreach = useCallback(async (isPull = false) => {
    try {
      const res = await healthSportsApi.getOutreach();
      setOutreach(res.outreach);
      setCached("health-sports:outreach", res.outreach);
      if (isPull) triggerHaptic(6);
    } catch {
      // Keep fallback or cached outreach details
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const cached = getCached<OutreachDetails>("health-sports:outreach");
      if (active && cached) {
        setOutreach(cached);
      }
      if (active) {
        await loadOutreach(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [loadOutreach]);

  return (
    <MobileShell
      surface="white"
      fixedLayout
      bleedTop
      bleedBottom
      enableSwipeBack
      swipeBackHref="/health-sports"
    >
      <PullToRefresh
        onRefresh={() => loadOutreach(true)}
        scrollKey="health-sports-outreach"
        topBgClass="bg-[#071a52]"
        spinnerTone="light"
        className="pb-6"
      >
        {/* Full-Bleed Hero */}
        <div className="relative h-[340px] w-full overflow-hidden">
          <Image
            src={outreach.heroImageUrl}
            alt={outreach.title}
            fill
            unoptimized
            priority
            className="object-cover"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage:
                "linear-gradient(180deg, rgba(7, 26, 82, 0.75) 0%, rgba(7, 26, 82, 0) 40%, rgba(7, 26, 82, 0) 55%, rgba(7, 26, 82, 0.85) 100%)",
            }}
          />

          {/* Floating Back & Home Controls */}
          <div className="pwa-safe-top absolute inset-x-0 top-0 z-20 flex items-center justify-between px-6">
            <Link
              href="/health-sports"
              aria-label="Go back"
              onClick={() => triggerHaptic(6)}
              className="native-press flex size-[44px] items-center justify-center rounded-[22px] border border-[#e6e9f0] bg-white"
            >
              <Image
                src="/assets/health-sports/icon-back.svg"
                alt=""
                width={24}
                height={24}
                unoptimized
                className="size-[24px]"
              />
            </Link>

            <Link
              href="/home"
              aria-label="Home"
              onClick={() => triggerHaptic(6)}
              className="native-press flex size-[44px] items-center justify-center rounded-[22px] border border-[#e6e9f0] bg-white"
            >
              <Image
                src="/assets/health-sports/icon-home.svg"
                alt=""
                width={20}
                height={20}
                unoptimized
                className="size-[20px]"
              />
            </Link>
          </div>

          <h1 className="absolute inset-x-6 bottom-[18px] text-[24px] font-extrabold leading-normal text-white">
            {outreach.title}
          </h1>
        </div>

        {/* Body */}
        <div className="px-6 pt-[26px]">
          <FadeUp>
            <p className="text-[13px] font-normal leading-normal text-[#5b6472]">
              {outreach.description}
            </p>
          </FadeUp>

          <div className="mt-[22px] space-y-[12px]">
            {outreach.services.map((service, index) => (
              <FadeUp key={service.id} delay={index * 0.04}>
                <Link
                  href={`/health-sports/outreach/book?check=${encodeURIComponent(service.title)}`}
                  onClick={() => triggerHaptic(6)}
                  className="native-press flex h-[68px] flex-col justify-center rounded-[16px] bg-[#f4f6fb] px-[16px]"
                >
                  <p className="text-[14px] font-bold leading-normal text-[#111111]">
                    {service.title}
                  </p>
                  <p className="mt-[2px] text-[11px] font-normal leading-normal text-[#5b6472]">
                    {service.durationLabel}
                  </p>
                </Link>
              </FadeUp>
            ))}
          </div>
        </div>
      </PullToRefresh>

      {/* Bottom Sticky Button: Book a check */}
      <div className="pwa-safe-bottom shrink-0 bg-white/95 px-6 pb-5 pt-3 backdrop-blur-md">
        <Link
          href="/health-sports/outreach/book"
          onClick={() => triggerHaptic(6)}
          className="native-press flex h-[56px] w-full items-center justify-center rounded-[16px] bg-[#0a47c2] text-[15px] font-bold text-white"
        >
          Book a check
        </Link>
      </div>
    </MobileShell>
  );
}

export default function HealthOutreachPage() {
  return (
    <PhaseGate minPhase={13} title="Health outreach Paused">
      <HealthOutreachContent />
    </PhaseGate>
  );
}

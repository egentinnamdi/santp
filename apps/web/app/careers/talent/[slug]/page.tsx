"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import { FadeUp } from "@/components/motion/primitives";
import { PullToRefresh } from "@/components/native/pull-to-refresh";
import { triggerHaptic } from "@/components/navigation/page-top-bar";
import { PhaseGate } from "@/components/providers/phase-provider";
import { careersApi, type TalentProfileItem } from "@/lib/api-careers";
import { getCached, setCached } from "@/lib/client-cache";

export default function TalentProfilePage() {
  const params = useParams<{ slug: string }>();
  const slug = typeof params?.slug === "string" ? params.slug : "";

  const [talent, setTalent] = useState<TalentProfileItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const loadTalent = useCallback(
    async (isPull = false) => {
      if (!slug) return;
      try {
        setNotFound(false);
        const res = await careersApi.getTalent(slug);
        setTalent(res.talent);
        setCached(`careers:talent:${slug}`, res.talent);
        if (isPull) triggerHaptic(6);
      } catch {
        setNotFound(true);
      } finally {
        setLoading(false);
      }
    },
    [slug]
  );

  useEffect(() => {
    let active = true;
    (async () => {
      if (!slug) return;
      const cached = getCached<TalentProfileItem>(`careers:talent:${slug}`);
      if (active && cached) {
        setTalent(cached);
        setLoading(false);
      }
      if (active) {
        await loadTalent(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [loadTalent, slug]);

  const firstName = talent?.fullName.split(" ")[0] ?? "Talent";
  const workItems =
    talent && talent.recentWorkUrls.length > 0
      ? talent.recentWorkUrls
      : [
          "/assets/careers/work-1.png",
          "/assets/careers/work-2.png",
          "/assets/careers/work-3.png",
        ];

  return (
    <PhaseGate minPhase={12} title="Careers Paused">
      <MobileShell
        surface="white"
        fixedLayout
        bleedTop
        bleedBottom
        enableSwipeBack
        swipeBackHref="/careers?tab=skills"
      >
        <PullToRefresh
          onRefresh={() => loadTalent(true)}
          scrollKey={`careers-talent-${slug}`}
          topBgClass="bg-[#071a52]"
          spinnerTone="light"
          className="pb-8"
        >
          {/* Cover Header */}
          <div className="relative h-[250px] w-full overflow-hidden rounded-b-[32px] bg-[#071a52]">
            <Image
              src="/assets/careers/talent-cover.png"
              alt=""
              fill
              unoptimized
              className="object-cover"
            />
            <div className="absolute inset-0 bg-[rgba(7,26,82,0.78)]" />
            <Image
              src="/assets/careers/talent-cover-arc.svg"
              alt=""
              width={240}
              height={240}
              unoptimized
              className="pointer-events-none absolute -right-[90px] -top-[80px] size-[240px]"
            />

            {/* Floating Back & Home Buttons */}
            <div className="pwa-safe-top relative z-20 flex items-center justify-between px-6 pt-3">
              <Link
                href="/careers?tab=skills"
                aria-label="Back to Skills for hire"
                onClick={() => triggerHaptic(6)}
                className="native-press flex size-[44px] items-center justify-center rounded-[22px] border border-[#e6e9f0] bg-white"
              >
                <Image
                  src="/assets/careers/icon-back.svg"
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
                  src="/assets/careers/icon-home.svg"
                  alt=""
                  width={20}
                  height={20}
                  unoptimized
                  className="size-[20px]"
                />
              </Link>
            </div>
          </div>

          {loading && !talent ? (
            <div className="flex flex-col items-center px-6">
              <div className="-mt-[54px] relative z-10 size-[96px] animate-pulse rounded-[48px] border-[5px] border-white bg-[#f4f6fb]" />
              <div className="mt-4 h-6 w-32 animate-pulse rounded-lg bg-[#f4f6fb]" />
              <div className="mt-2 h-4 w-48 animate-pulse rounded-lg bg-[#f4f6fb]" />
            </div>
          ) : notFound || !talent ? (
            <div className="mx-6 mt-10 rounded-[24px] bg-[#f4f6fb] px-6 py-10 text-center">
              <p className="text-[16px] font-bold text-[#111111]">
                Profile not found
              </p>
              <Link
                href="/careers?tab=skills"
                className="native-press mt-5 inline-flex h-[44px] items-center justify-center rounded-[14px] bg-[#0a47c2] px-6 text-[14px] font-bold text-white"
              >
                Back to Skills for hire
              </Link>
            </div>
          ) : (
            <FadeUp>
              {/* Overlapping Avatar */}
              <div className="relative z-10 -mt-[54px] flex justify-center">
                <div className="size-[96px] overflow-hidden rounded-[48px] border-[5px] border-white bg-[#f4f6fb]">
                  <Image
                    src={talent.avatarUrl}
                    alt={talent.fullName}
                    width={96}
                    height={96}
                    unoptimized
                    className="size-full object-cover"
                  />
                </div>
              </div>

              {/* Name & Subtitle */}
              <div className="px-6 text-center">
                <h1 className="mt-[16px] text-[22px] font-extrabold leading-[1.2] tracking-[-0.44px] text-[#071a52]">
                  {talent.fullName}
                </h1>
                <p className="mt-[8px] text-[13px] font-medium leading-normal text-[#5b6472]">
                  {talent.profileSubtitle}
                </p>

                {/* Skill Chips */}
                {talent.skills.length > 0 && (
                  <div className="mt-[20px] flex flex-wrap items-center justify-center gap-[10px]">
                    {talent.skills.map((skill) => (
                      <span
                        key={skill}
                        className="inline-flex h-[26px] min-w-[92px] items-center justify-center rounded-[13px] bg-[#eaf0fd] px-3 text-[11px] font-bold text-[#0a47c2]"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Recent Work */}
              <section className="mt-[32px] px-6">
                <h2 className="text-[16px] font-bold leading-normal text-[#111111]">
                  Recent work
                </h2>
                <div className="mt-[14px] grid grid-cols-3 gap-[9px]">
                  {workItems.slice(0, 3).map((src, idx) => (
                    <div
                      key={`${idx}-${src}`}
                      className="relative h-[150px] overflow-hidden rounded-[18px] bg-[#f4f6fb]"
                    >
                      <Image
                        src={src}
                        alt={`${talent.fullName} work sample ${idx + 1}`}
                        fill
                        unoptimized
                        className="object-cover"
                      />
                    </div>
                  ))}
                </div>
              </section>
            </FadeUp>
          )}
        </PullToRefresh>

        {/* Bottom Sticky CTA: Message {FirstName} */}
        {talent && (
          <div className="pwa-safe-bottom shrink-0 bg-white/95 px-6 pb-5 pt-3 backdrop-blur-md">
            <Link
              href="/chats"
              onClick={() => triggerHaptic(8)}
              className="native-press flex h-[56px] w-full items-center justify-center rounded-[18px] bg-[#0a47c2] text-[15px] font-bold text-white"
            >
              Message {firstName}
            </Link>
          </div>
        )}
      </MobileShell>
    </PhaseGate>
  );
}

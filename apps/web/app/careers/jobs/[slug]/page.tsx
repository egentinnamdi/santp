"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import { FadeUp } from "@/components/motion/primitives";
import { PullToRefresh } from "@/components/native/pull-to-refresh";
import { PageTopBar, triggerHaptic } from "@/components/navigation/page-top-bar";
import { PhaseGate } from "@/components/providers/phase-provider";
import { careersApi, type JobListingItem } from "@/lib/api-careers";
import { getCached, setCached } from "@/lib/client-cache";

export default function JobDetailPage() {
  const params = useParams<{ slug: string }>();
  const slug = typeof params?.slug === "string" ? params.slug : "";

  const [job, setJob] = useState<JobListingItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const loadJob = useCallback(
    async (isPull = false) => {
      if (!slug) return;
      try {
        setNotFound(false);
        const res = await careersApi.getJob(slug);
        setJob(res.job);
        setCached(`careers:job:${slug}`, res.job);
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
      const cached = getCached<JobListingItem>(`careers:job:${slug}`);
      if (active && cached) {
        setJob(cached);
        setLoading(false);
      }
      if (active) {
        await loadJob(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [loadJob, slug]);

  return (
    <PhaseGate minPhase={12} title="Careers Paused">
      <MobileShell
        surface="white"
        fixedLayout
        bleedTop
        bleedBottom
        enableSwipeBack
        swipeBackHref="/careers"
      >
        <PageTopBar title="Role" backHref="/careers" showHome={false} />

        <PullToRefresh
          onRefresh={() => loadJob(true)}
          scrollKey={`careers-job-${slug}`}
          className="px-6 pb-8 pt-4"
        >
          {loading && !job ? (
            <div className="space-y-4">
              <div className="size-[72px] animate-pulse rounded-[22px] bg-[#f4f6fb]" />
              <div className="h-7 w-3/4 animate-pulse rounded-lg bg-[#f4f6fb]" />
              <div className="h-4 w-1/2 animate-pulse rounded-lg bg-[#f4f6fb]" />
              <div className="mt-6 h-24 w-full animate-pulse rounded-2xl bg-[#f4f6fb]" />
            </div>
          ) : notFound || !job ? (
            <div className="mt-8 rounded-[24px] bg-[#f4f6fb] px-6 py-10 text-center">
              <p className="text-[16px] font-bold text-[#111111]">
                Role not found
              </p>
              <Link
                href="/careers"
                className="native-press mt-5 inline-flex h-[44px] items-center justify-center rounded-[14px] bg-[#0a47c2] px-6 text-[14px] font-bold text-white"
              >
                Back to Careers
              </Link>
            </div>
          ) : (
            <FadeUp>
              {/* Company Badge */}
              <div
                className="flex size-[72px] items-center justify-center rounded-[22px] text-[18px] font-extrabold"
                style={{
                  backgroundColor: job.logoBg,
                  color: job.logoTextColor,
                }}
              >
                {job.logoInitials}
              </div>

              {/* Title & Company · Location */}
              <h2 className="mt-[20px] text-[24px] font-extrabold leading-[1.2] tracking-[-0.48px] text-[#071a52]">
                {job.title}
              </h2>
              <p className="mt-[8px] text-[13px] font-medium leading-normal text-[#5b6472]">
                {job.company} · {job.location}
              </p>

              {/* Chips */}
              <div className="mt-[16px] flex flex-wrap items-center gap-[8px]">
                <span className="inline-flex h-[26px] min-w-[86px] items-center justify-center rounded-[13px] bg-[#eaf0fd] px-3.5 text-[11px] font-bold text-[#0a47c2]">
                  {job.workMode}
                </span>
                <span className="inline-flex h-[26px] min-w-[92px] items-center justify-center rounded-[13px] bg-[#fff1e3] px-3.5 text-[11px] font-bold text-[#a64f00]">
                  {job.compensationLabel}
                </span>
              </div>

              {/* What you’ll do */}
              <section className="mt-[34px]">
                <h3 className="text-[16px] font-bold leading-normal text-[#111111]">
                  What you’ll do
                </h3>
                <p className="mt-[10px] text-[14px] font-normal leading-[1.52] text-[#333a46]">
                  {job.summary}
                </p>
              </section>

              {/* What you need */}
              {job.requirements.length > 0 && (
                <section className="mt-[30px]">
                  <h3 className="text-[16px] font-bold leading-normal text-[#111111]">
                    What you need
                  </h3>
                  <ul className="mt-[14px] space-y-[14px]">
                    {job.requirements.map((item, idx) => (
                      <li
                        key={`${idx}-${item}`}
                        className="flex items-center gap-[12px]"
                      >
                        <Image
                          src="/assets/careers/icon-bullet.svg"
                          alt=""
                          width={8}
                          height={8}
                          unoptimized
                          className="size-[8px] shrink-0"
                        />
                        <span className="text-[14px] font-medium leading-normal text-[#333a46]">
                          {item}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </FadeUp>
          )}
        </PullToRefresh>

        {/* Bottom Sticky CTA */}
        {job && (
          <div className="pwa-safe-bottom shrink-0 bg-white/95 px-6 pb-5 pt-3 backdrop-blur-md">
            {job.hasApplied ? (
              <div className="flex h-[56px] w-full items-center justify-center rounded-[18px] bg-[#eaf0fd] text-[15px] font-bold text-[#0a47c2]">
                Application sent
              </div>
            ) : (
              <Link
                href={`/careers/jobs/${encodeURIComponent(job.slug)}/apply`}
                onClick={() => triggerHaptic(8)}
                className="native-press flex h-[56px] w-full items-center justify-center rounded-[18px] bg-[#0a47c2] text-[15px] font-bold text-white"
              >
                Apply now
              </Link>
            )}
          </div>
        )}
      </MobileShell>
    </PhaseGate>
  );
}

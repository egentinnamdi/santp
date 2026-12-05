"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import { FadeUp } from "@/components/motion/primitives";
import { PageTopBar, triggerHaptic } from "@/components/navigation/page-top-bar";
import { PhaseGate } from "@/components/providers/phase-provider";
import {
  ApiError,
  careersApi,
  type JobListingItem,
} from "@/lib/api-careers";
import { getCached, invalidateCache, setCached } from "@/lib/client-cache";

export default function ApplyJobPage() {
  const router = useRouter();
  const params = useParams<{ slug: string }>();
  const slug = typeof params?.slug === "string" ? params.slug : "";
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [job, setJob] = useState<JobListingItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [cvLabel, setCvLabel] = useState<string>("");
  const [note, setNote] = useState<string>("");
  const [phone, setPhone] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsAuth, setNeedsAuth] = useState(false);

  const loadJob = useCallback(async () => {
    if (!slug) return;
    try {
      const res = await careersApi.getJob(slug);
      setJob(res.job);
      setCached(`careers:job:${slug}`, res.job);
    } catch {
      setError("Could not load this role.");
    } finally {
      setLoading(false);
    }
  }, [slug]);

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
        await loadJob();
      }
    })();

    return () => {
      active = false;
    };
  }, [loadJob, slug]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    triggerHaptic(6);
    setCvLabel(file.name);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!slug || submitting) return;

    const trimmedNote = note.trim();
    if (trimmedNote.length < 5) {
      setError("Tell the employer why you are a good fit.");
      return;
    }

    setSubmitting(true);
    setError(null);
    setNeedsAuth(false);

    try {
      const res = await careersApi.applyToJob(slug, {
        note: trimmedNote,
        phone: phone.trim() || undefined,
        cvLabel: cvLabel || undefined,
      });
      triggerHaptic(12);
      invalidateCache("careers:");
      router.replace(
        `/careers/applied?company=${encodeURIComponent(res.job.company)}`
      );
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 401) {
          setNeedsAuth(true);
          setError("Sign in to send your application.");
        } else {
          setError(err.message);
        }
      } else {
        setError("Could not send your application. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PhaseGate minPhase={12} title="Careers Paused">
      <MobileShell
        surface="white"
        fixedLayout
        bleedTop
        bleedBottom
        enableSwipeBack
        swipeBackHref={slug ? `/careers/jobs/${encodeURIComponent(slug)}` : "/careers"}
      >
        <PageTopBar
          title="Apply"
          backHref={
            slug ? `/careers/jobs/${encodeURIComponent(slug)}` : "/careers"
          }
          showHome={false}
        />

        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="native-scroll min-h-0 flex-1 px-6 pb-6 pt-3">
            {/* Role Summary Card */}
            <FadeUp>
              {loading && !job ? (
                <div className="h-[80px] animate-pulse rounded-[20px] bg-[#f4f6fb]" />
              ) : job ? (
                <div className="flex h-[80px] items-center gap-[14px] rounded-[20px] bg-[#f4f6fb] px-[14px]">
                  <div
                    className="flex size-[48px] shrink-0 items-center justify-center rounded-[15px] text-[13px] font-extrabold"
                    style={{
                      backgroundColor: job.logoBg,
                      color: job.logoTextColor,
                    }}
                  >
                    {job.logoInitials}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-bold leading-normal text-[#111111]">
                      {job.title}
                    </p>
                    <p className="mt-[3px] truncate text-[12px] font-normal leading-normal text-[#5b6472]">
                      {job.company}
                    </p>
                  </div>
                </div>
              ) : null}
            </FadeUp>

            {/* Your CV */}
            <FadeUp delay={0.04}>
              <label className="mt-[24px] block text-[13px] font-bold leading-normal text-[#111111]">
                Your CV
              </label>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,application/pdf"
                onChange={handleFileChange}
                className="sr-only"
              />
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(6);
                  fileInputRef.current?.click();
                }}
                className="native-press mt-[10px] flex h-[84px] w-full cursor-pointer items-center gap-[16px] rounded-[20px] border border-dashed border-[#b9c3d9] bg-white px-[19px] text-left"
              >
                <Image
                  src="/assets/careers/icon-file.svg"
                  alt=""
                  width={28}
                  height={28}
                  unoptimized
                  className="size-[28px] shrink-0"
                />
                <span className="truncate text-[14px] font-bold text-[#0a47c2]">
                  {cvLabel || "Upload CV (PDF)"}
                </span>
              </button>
            </FadeUp>

            {/* Why you? */}
            <FadeUp delay={0.08}>
              <label
                htmlFor="apply-note"
                className="mt-[24px] block text-[13px] font-bold leading-normal text-[#111111]"
              >
                Why you?
              </label>
              <textarea
                id="apply-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="I completed the electrical basics training and I’m free on weekends."
                required
                className="mt-[10px] h-[160px] w-full resize-none rounded-[16px] border-2 border-[#0a47c2] bg-white p-[14px] text-[14px] font-normal leading-[1.52] text-[#333a46] placeholder:text-[#5b6472] outline-none"
              />
            </FadeUp>

            {/* Phone number */}
            <FadeUp delay={0.12}>
              <label
                htmlFor="apply-phone"
                className="mt-[22px] block text-[13px] font-bold leading-normal text-[#111111]"
              >
                Phone number
              </label>
              <input
                id="apply-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Add your phone number"
                className="mt-[10px] h-[52px] w-full rounded-[16px] bg-[#f4f6fb] px-[16px] text-[14px] font-normal text-[#111111] placeholder:text-[#5b6472] outline-none transition-shadow focus:ring-2 focus:ring-[#0a47c2]/25"
              />
            </FadeUp>

            {error && (
              <div className="mt-4 rounded-[14px] bg-[#fff1e3] px-4 py-3 text-[12px] font-semibold text-[#7a3a00]">
                <p>{error}</p>
                {needsAuth && (
                  <Link
                    href="/login"
                    className="mt-2 inline-block text-[12px] font-bold text-[#0a47c2] underline"
                  >
                    Sign in now
                  </Link>
                )}
              </div>
            )}
          </div>

          {/* Sticky Submit Button */}
          <div className="pwa-safe-bottom shrink-0 bg-white/95 px-6 pb-5 pt-3 backdrop-blur-md">
            <button
              type="submit"
              disabled={submitting || !job}
              className="native-press flex h-[56px] w-full cursor-pointer items-center justify-center rounded-[18px] bg-[#0a47c2] text-[15px] font-bold text-white disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? "Sending..." : "Send application"}
            </button>
          </div>
        </form>
      </MobileShell>
    </PhaseGate>
  );
}

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import { FadeUp } from "@/components/motion/primitives";
import { PageTopBar, triggerHaptic } from "@/components/navigation/page-top-bar";
import { PhaseGate } from "@/components/providers/phase-provider";
import {
  ApiError,
  careersApi,
  type JobListingType,
} from "@/lib/api-careers";
import { invalidateCache } from "@/lib/client-cache";

const JOB_TYPE_OPTIONS: Array<{
  label: string;
  workMode: string;
  listingType: JobListingType;
}> = [
  { label: "Part time", workMode: "Part time", listingType: "job" },
  { label: "Full time", workMode: "Full time", listingType: "job" },
  { label: "Contract", workMode: "Contract", listingType: "job" },
  {
    label: "IT placement · 6 months",
    workMode: "6 months",
    listingType: "it_placement",
  },
  {
    label: "IT placement · 3 months",
    workMode: "3 months",
    listingType: "it_placement",
  },
];

export default function PostJobPage() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [company, setCompany] = useState("");
  const [location, setLocation] = useState("");
  const [selectedTypeIdx, setSelectedTypeIdx] = useState(0);
  const [summary, setSummary] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsAuth, setNeedsAuth] = useState(false);
  const [submittedMessage, setSubmittedMessage] = useState<string | null>(null);

  const selectedOption = JOB_TYPE_OPTIONS[selectedTypeIdx] ?? JOB_TYPE_OPTIONS[0]!;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;

    if (
      title.trim().length < 2 ||
      company.trim().length < 2 ||
      location.trim().length < 2 ||
      summary.trim().length < 10
    ) {
      setError("Please fill in all fields before submitting.");
      return;
    }

    setSubmitting(true);
    setError(null);
    setNeedsAuth(false);

    try {
      const res = await careersApi.createJob({
        title: title.trim(),
        company: company.trim(),
        location: location.trim(),
        workMode: selectedOption.workMode,
        listingType: selectedOption.listingType,
        summary: summary.trim(),
      });
      triggerHaptic(12);
      invalidateCache("careers:");
      setSubmittedMessage(res.message);

      window.setTimeout(() => {
        router.replace(
          selectedOption.listingType === "it_placement"
            ? "/careers?tab=it_placement"
            : "/careers"
        );
      }, 1100);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 401) {
          setNeedsAuth(true);
          setError("Sign in to post a job.");
        } else {
          setError(err.message);
        }
      } else {
        setError("Could not submit job post. Please try again.");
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
        swipeBackHref="/careers"
      >
        <PageTopBar title="Post a job" backHref="/careers" showHome={false} />

        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="native-scroll min-h-0 flex-1 px-6 pb-6 pt-3">
            <FadeUp>
              {/* Job title */}
              <label
                htmlFor="post-job-title"
                className="block text-[13px] font-bold leading-normal text-[#111111]"
              >
                Job title
              </label>
              <input
                id="post-job-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Solar installer trainee"
                required
                className="mt-[9px] h-[52px] w-full rounded-[16px] bg-[#f4f6fb] px-[16px] text-[14px] font-semibold text-[#111111] placeholder:font-normal placeholder:text-[#5b6472] outline-none transition-shadow focus:ring-2 focus:ring-[#0a47c2]/25"
              />

              {/* Business name */}
              <label
                htmlFor="post-job-company"
                className="mt-[18px] block text-[13px] font-bold leading-normal text-[#111111]"
              >
                Business name
              </label>
              <input
                id="post-job-company"
                type="text"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="Solar Works"
                required
                className="mt-[9px] h-[52px] w-full rounded-[16px] bg-[#f4f6fb] px-[16px] text-[14px] font-semibold text-[#111111] placeholder:font-normal placeholder:text-[#5b6472] outline-none transition-shadow focus:ring-2 focus:ring-[#0a47c2]/25"
              />

              {/* Location */}
              <label
                htmlFor="post-job-location"
                className="mt-[18px] block text-[13px] font-bold leading-normal text-[#111111]"
              >
                Location
              </label>
              <input
                id="post-job-location"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Enugu"
                required
                className="mt-[9px] h-[52px] w-full rounded-[16px] bg-[#f4f6fb] px-[16px] text-[14px] font-semibold text-[#111111] placeholder:font-normal placeholder:text-[#5b6472] outline-none transition-shadow focus:ring-2 focus:ring-[#0a47c2]/25"
              />

              {/* Job type */}
              <label
                htmlFor="post-job-type"
                className="mt-[18px] block text-[13px] font-bold leading-normal text-[#111111]"
              >
                Job type
              </label>
              <select
                id="post-job-type"
                value={selectedTypeIdx}
                onChange={(e) => setSelectedTypeIdx(Number(e.target.value))}
                className="mt-[9px] h-[52px] w-full appearance-none rounded-[16px] bg-[#f4f6fb] px-[16px] text-[14px] font-semibold text-[#111111] outline-none transition-shadow focus:ring-2 focus:ring-[#0a47c2]/25"
              >
                {JOB_TYPE_OPTIONS.map((opt, idx) => (
                  <option key={opt.label} value={idx}>
                    {opt.label}
                  </option>
                ))}
              </select>

              {/* Description */}
              <label
                htmlFor="post-job-description"
                className="mt-[18px] block text-[13px] font-bold leading-normal text-[#111111]"
              >
                Description
              </label>
              <textarea
                id="post-job-description"
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="Support home installations and learn wiring."
                required
                className="mt-[9px] h-[120px] w-full resize-none rounded-[16px] bg-[#f4f6fb] p-[16px] text-[14px] font-normal leading-[1.52] text-[#333a46] placeholder:text-[#5b6472] outline-none transition-shadow focus:ring-2 focus:ring-[#0a47c2]/25"
              />

              {/* Admin review notice */}
              <div className="mt-[22px] flex min-h-[56px] items-center rounded-[16px] bg-[#fff1e3] px-[16px] py-[14px]">
                <p className="text-[11px] font-semibold leading-normal text-[#7a3a00]">
                  An admin checks job posts before they go live.
                </p>
              </div>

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

              {submittedMessage && (
                <div className="mt-4 rounded-[14px] bg-[#eaf0fd] px-4 py-3 text-[12px] font-bold text-[#0a47c2]">
                  {submittedMessage}
                </div>
              )}
            </FadeUp>
          </div>

          {/* Sticky Submit Button */}
          <div className="pwa-safe-bottom shrink-0 bg-white/95 px-6 pb-5 pt-3 backdrop-blur-md">
            <button
              type="submit"
              disabled={submitting || Boolean(submittedMessage)}
              className="native-press flex h-[56px] w-full cursor-pointer items-center justify-center rounded-[18px] bg-[#0a47c2] text-[15px] font-bold text-white disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? "Submitting..." : "Submit job"}
            </button>
          </div>
        </form>
      </MobileShell>
    </PhaseGate>
  );
}

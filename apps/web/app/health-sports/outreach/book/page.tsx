"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import { FadeUp } from "@/components/motion/primitives";
import {
  PageTopBar,
  triggerHaptic,
} from "@/components/navigation/page-top-bar";
import { PhaseGate } from "@/components/providers/phase-provider";
import {
  ApiError,
  healthSportsApi,
  type OutreachDetails,
} from "@/lib/api-health-sports";
import { getCached, invalidateCache, setCached } from "@/lib/client-cache";

const DEFAULT_CHECKS = [
  "Blood pressure",
  "Weight and height",
  "Talk to a nurse",
];
const DEFAULT_DAYS = ["Friday, 18 Dec", "Monday, 21 Dec", "Wednesday, 23 Dec"];
const DEFAULT_TIMES = ["9:00 AM", "10:00 AM", "11:00 AM", "2:00 PM", "3:00 PM"];

function BookCheckContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialCheckParam = searchParams.get("check");

  const [checkOptions, setCheckOptions] = useState<string[]>(DEFAULT_CHECKS);
  const [dayOptions, setDayOptions] = useState<string[]>(DEFAULT_DAYS);
  const [timeOptions, setTimeOptions] = useState<string[]>(DEFAULT_TIMES);

  const [checkType, setCheckType] = useState<string>(
    initialCheckParam && DEFAULT_CHECKS.includes(initialCheckParam)
      ? initialCheckParam
      : DEFAULT_CHECKS[0]!
  );
  const [day, setDay] = useState<string>(DEFAULT_DAYS[0]!);
  const [time, setTime] = useState<string>("11:00 AM");
  const [emergencyNote, setEmergencyNote] = useState<string>(
    "This is not for emergencies. Go to a clinic right away."
  );

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [requiresAuth, setRequiresAuth] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      const applyOutreach = (outreach: OutreachDetails) => {
        if (!active) return;
        const checks = outreach.services.map((s) => s.title);
        if (checks.length > 0) setCheckOptions(checks);
        if (outreach.availableDays.length > 0) {
          setDayOptions(outreach.availableDays);
        }
        if (outreach.availableTimes.length > 0) {
          setTimeOptions(outreach.availableTimes);
        }
        if (outreach.emergencyNote) {
          setEmergencyNote(outreach.emergencyNote);
        }
      };

      const cached = getCached<OutreachDetails>("health-sports:outreach");
      if (cached) applyOutreach(cached);

      try {
        const res = await healthSportsApi.getOutreach();
        setCached("health-sports:outreach", res.outreach);
        applyOutreach(res.outreach);
      } catch {
        // Defaults remain active
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (submitting) return;

    triggerHaptic(8);
    setSubmitting(true);
    setErrorMessage(null);
    setRequiresAuth(false);

    try {
      const res = await healthSportsApi.createBooking({
        checkType,
        day,
        time,
        slot: `${day} at ${time}`,
      });

      invalidateCache("health-sports:");
      router.push(
        `/health-sports/outreach/booked?day=${encodeURIComponent(res.booking.bookingDay)}&time=${encodeURIComponent(res.booking.bookingTime)}&check=${encodeURIComponent(res.booking.checkType)}`
      );
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setRequiresAuth(true);
        setErrorMessage("Sign in to confirm your booking.");
      } else if (err instanceof ApiError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("Could not confirm booking. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <MobileShell
      surface="white"
      fixedLayout
      bleedTop
      bleedBottom
      enableSwipeBack
      swipeBackHref="/health-sports/outreach"
    >
      <PageTopBar
        title="Book a check"
        backHref="/health-sports/outreach"
        showHome
      />

      <form
        id="book-check-form"
        onSubmit={(e) => void handleSubmit(e)}
        className="native-scroll min-h-0 flex-1 px-6 pb-6 pt-4"
      >
        <FadeUp className="space-y-[20px]">
          <div>
            <label
              htmlFor="check-select"
              className="block text-[12px] font-semibold leading-normal text-[#111111]"
            >
              Check
            </label>
            <select
              id="check-select"
              value={checkType}
              onChange={(e) => setCheckType(e.target.value)}
              className="mt-[8px] h-[52px] w-full cursor-pointer appearance-none rounded-[14px] bg-[#f4f6fb] px-[16px] text-[14px] font-normal text-[#111111] outline-none transition-shadow focus:ring-2 focus:ring-[#0a47c2]/25"
            >
              {checkOptions.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="day-select"
              className="block text-[12px] font-semibold leading-normal text-[#111111]"
            >
              Day
            </label>
            <select
              id="day-select"
              value={day}
              onChange={(e) => setDay(e.target.value)}
              className="mt-[8px] h-[52px] w-full cursor-pointer appearance-none rounded-[14px] bg-[#f4f6fb] px-[16px] text-[14px] font-normal text-[#111111] outline-none transition-shadow focus:ring-2 focus:ring-[#0a47c2]/25"
            >
              {dayOptions.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="time-select"
              className="block text-[12px] font-semibold leading-normal text-[#111111]"
            >
              Time
            </label>
            <select
              id="time-select"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="mt-[8px] h-[52px] w-full cursor-pointer appearance-none rounded-[14px] bg-[#f4f6fb] px-[16px] text-[14px] font-normal text-[#111111] outline-none transition-shadow focus:ring-2 focus:ring-[#0a47c2]/25"
            >
              {timeOptions.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>

          <div className="mt-[26px] flex min-h-[56px] items-center rounded-[14px] bg-[#fff1e3] px-[16px] py-[12px]">
            <p className="text-[11px] font-bold leading-normal text-[#7a3b00]">
              {emergencyNote}
            </p>
          </div>

          {errorMessage && (
            <div className="flex items-center justify-between gap-3 rounded-[14px] bg-[#fff1e3] px-4 py-3 text-[12px] font-semibold text-[#7a3b00]">
              <span>{errorMessage}</span>
              {requiresAuth && (
                <button
                  type="button"
                  onClick={() => router.push("/login")}
                  className="shrink-0 cursor-pointer font-bold text-[#0a47c2] underline"
                >
                  Sign in
                </button>
              )}
            </div>
          )}
        </FadeUp>
      </form>

      {/* Bottom Sticky Button: Confirm booking */}
      <div className="pwa-safe-bottom shrink-0 bg-white/95 px-6 pb-5 pt-3 backdrop-blur-md">
        <button
          type="submit"
          form="book-check-form"
          disabled={submitting}
          className="native-press flex h-[56px] w-full cursor-pointer items-center justify-center rounded-[16px] bg-[#0a47c2] text-[15px] font-bold text-white disabled:opacity-60"
        >
          {submitting ? "Booking..." : "Confirm booking"}
        </button>
      </div>
    </MobileShell>
  );
}

export default function BookCheckPage() {
  return (
    <PhaseGate minPhase={13} title="Book a check Paused">
      <Suspense
        fallback={
          <MobileShell surface="white" fixedLayout bleedTop bleedBottom>
            <div className="flex flex-1 items-center justify-center">
              <div className="size-8 animate-spin rounded-full border-2 border-[#e6e9f0] border-t-[#071a52]" />
            </div>
          </MobileShell>
        }
      >
        <BookCheckContent />
      </Suspense>
    </PhaseGate>
  );
}

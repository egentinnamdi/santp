"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import { FadeUp, StaggerItem, StaggerList } from "@/components/motion/primitives";
import { PullToRefresh } from "@/components/native/pull-to-refresh";
import { PageTopBar, triggerHaptic } from "@/components/navigation/page-top-bar";
import { PhaseGate } from "@/components/providers/phase-provider";
import {
  type CampusEventRecord,
  entertainmentApi,
} from "@/lib/api-entertainment";
import { getCached, setCached } from "@/lib/client-cache";

const CACHE_KEY = "entertainment:events";

export default function EntertainmentEventsPage() {
  const [events, setEvents] = useState<CampusEventRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadEvents = useCallback(async () => {
    try {
      setError(null);
      const res = await entertainmentApi.listEvents();
      setEvents(res.events);
      setCached(CACHE_KEY, res.events);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load campus events."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const cached = getCached<CampusEventRecord[]>(CACHE_KEY);
      if (cached && active) {
        setEvents(cached);
        setLoading(false);
      }
      await loadEvents();
    })();
    return () => {
      active = false;
    };
  }, [loadEvents]);

  return (
    <PhaseGate minPhase={14} title="Events">
      <MobileShell
        surface="white"
        fixedLayout
        bleedTop
        bleedBottom
        enableSwipeBack
        swipeBackHref="/entertainment"
      >
        <PageTopBar title="Events" backHref="/entertainment" />

        <PullToRefresh
          onRefresh={loadEvents}
          scrollKey="entertainment:events"
          className="px-6 pb-6"
        >
          <FadeUp>
            <h2 className="mt-4 text-[26px] font-extrabold leading-tight text-[#071a52]">
              What’s on.
            </h2>
          </FadeUp>

          {loading && events.length === 0 ? (
            <div className="mt-6 flex flex-col gap-[14px]">
              {[0, 1, 2].map((idx) => (
                <div
                  key={idx}
                  className="h-[150px] w-full animate-pulse rounded-[18px] bg-[#f4f6fb]"
                />
              ))}
            </div>
          ) : error && events.length === 0 ? (
            <div className="mt-6 rounded-[18px] bg-[#f4f6fb] p-5 text-center">
              <p className="text-[13px] font-semibold text-[#071a52]">
                {error}
              </p>
              <button
                type="button"
                onClick={() => void loadEvents()}
                className="native-press mt-3 inline-flex h-[40px] cursor-pointer items-center justify-center rounded-[12px] bg-[#0a47c2] px-4 text-[13px] font-bold text-white"
              >
                Try again
              </button>
            </div>
          ) : (
            <StaggerList className="mt-6 flex flex-col gap-[14px]">
              {events.map((event) => (
                <StaggerItem key={event.id}>
                  <Link
                    href={`/entertainment/events/${encodeURIComponent(event.slug)}`}
                    onClick={() => triggerHaptic(8)}
                    className="native-press relative block h-[150px] w-full overflow-hidden rounded-[18px]"
                  >
                    <Image
                      src={event.coverImageUrl}
                      alt={event.title}
                      fill
                      unoptimized
                      className="object-cover"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0"
                      style={{
                        backgroundImage:
                          "linear-gradient(180deg, rgba(7, 26, 82, 0) 0%, rgba(7, 26, 82, 0) 45%, rgba(7, 26, 82, 0.95) 100%)",
                      }}
                    />
                    <div className="absolute inset-x-[16px] bottom-[16px]">
                      <p className="text-[18px] font-extrabold leading-tight text-white">
                        {event.title}
                      </p>
                      <p className="mt-1 text-[11px] font-normal text-white/95">
                        {event.dateLabel}
                      </p>
                    </div>
                  </Link>
                </StaggerItem>
              ))}
            </StaggerList>
          )}
        </PullToRefresh>

        <div className="pwa-safe-bottom shrink-0 bg-white px-6 pt-3 pb-6">
          <Link
            href="/entertainment"
            onClick={() => triggerHaptic(6)}
            className="native-press flex h-[56px] w-full items-center justify-center rounded-[16px] bg-[#0a47c2] text-[15px] font-bold text-white"
          >
            Back to Entertainment
          </Link>
        </div>
      </MobileShell>
    </PhaseGate>
  );
}

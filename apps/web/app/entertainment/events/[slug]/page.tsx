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
import {
  type CampusEventRecord,
  entertainmentApi,
  type EventTicketRecord,
  formatNaira,
} from "@/lib/api-entertainment";
import { getCached, setCached } from "@/lib/client-cache";

interface CachedEventDetail {
  event: CampusEventRecord;
  myTicket: EventTicketRecord | null;
}

export default function EventDetailPage() {
  const params = useParams<{ slug: string }>();
  const slug = typeof params.slug === "string" ? params.slug : "";
  const cacheKey = `entertainment:event:${slug}`;

  const [detail, setDetail] = useState<CachedEventDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadEvent = useCallback(async () => {
    if (!slug) return;
    try {
      setError(null);
      const res = await entertainmentApi.getEvent(slug);
      const next: CachedEventDetail = {
        event: res.event,
        myTicket: res.myTicket,
      };
      setDetail(next);
      setCached(cacheKey, next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load event.");
    } finally {
      setLoading(false);
    }
  }, [slug, cacheKey]);

  useEffect(() => {
    let active = true;
    (async () => {
      const cached = getCached<CachedEventDetail>(cacheKey);
      if (cached && active) {
        setDetail(cached);
        setLoading(false);
      }
      await loadEvent();
    })();
    return () => {
      active = false;
    };
  }, [cacheKey, loadEvent]);

  const event = detail?.event ?? null;
  const myTicket = detail?.myTicket ?? null;

  return (
    <PhaseGate minPhase={14} title="Event">
      <MobileShell
        surface="white"
        fixedLayout
        bleedTop
        bleedBottom
        enableSwipeBack
        swipeBackHref="/entertainment/events"
      >
        <PullToRefresh
          onRefresh={loadEvent}
          scrollKey={`entertainment:event:${slug}`}
          topBgClass="bg-[#071a52]"
          spinnerTone="light"
          className="pb-6"
        >
          {/* Full-bleed Hero */}
          <div className="relative h-[380px] w-full overflow-hidden bg-[#071a52]">
            {event ? (
              <Image
                src={event.coverImageUrl}
                alt={event.title}
                fill
                unoptimized
                priority
                className="object-cover"
              />
            ) : null}
            <div
              aria-hidden="true"
              className="absolute inset-0"
              style={{
                backgroundImage:
                  "linear-gradient(180deg, rgba(7, 26, 82, 0.75) 0%, rgba(7, 26, 82, 0) 40%, rgba(7, 26, 82, 0) 55%, rgba(7, 26, 82, 0.9) 100%)",
              }}
            />

            <header className="pwa-safe-top absolute inset-x-0 top-0 z-20 flex items-center justify-between px-6 pb-3">
              <Link
                href="/entertainment/events"
                aria-label="Go back"
                onClick={() => triggerHaptic(6)}
                className="native-press flex size-[44px] shrink-0 items-center justify-center rounded-[22px] border border-[#e6e9f0] bg-white"
              >
                <Image
                  src="/assets/entertainment/icon-back.svg"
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
                className="native-press flex size-[44px] shrink-0 items-center justify-center rounded-[22px] border border-[#e6e9f0] bg-white"
              >
                <Image
                  src="/assets/entertainment/icon-home.svg"
                  alt=""
                  width={20}
                  height={20}
                  unoptimized
                  className="size-[20px]"
                />
              </Link>
            </header>

            {event ? (
              <h1 className="absolute inset-x-6 bottom-[18px] text-[28px] font-extrabold leading-tight text-white">
                {event.title}
              </h1>
            ) : null}
          </div>

          <div className="px-6 pt-6">
            {loading && !event ? (
              <div className="space-y-3">
                <div className="h-10 w-full animate-pulse rounded-[12px] bg-[#f4f6fb]" />
                <div className="h-[56px] w-full animate-pulse rounded-[14px] bg-[#f4f6fb]" />
                <div className="h-[56px] w-full animate-pulse rounded-[14px] bg-[#f4f6fb]" />
                <div className="h-[56px] w-full animate-pulse rounded-[14px] bg-[#f4f6fb]" />
              </div>
            ) : error && !event ? (
              <div className="rounded-[18px] bg-[#f4f6fb] p-5 text-center">
                <p className="text-[13px] font-semibold text-[#071a52]">
                  {error}
                </p>
                <Link
                  href="/entertainment/events"
                  className="native-press mt-3 inline-flex h-[40px] items-center justify-center rounded-[12px] bg-[#0a47c2] px-4 text-[13px] font-bold text-white"
                >
                  Back to events
                </Link>
              </div>
            ) : event ? (
              <FadeUp>
                <p className="text-[13px] leading-[1.55] text-[#5b6472]">
                  {event.description}
                </p>

                <div className="mt-6 flex flex-col gap-[10px]">
                  <div className="flex h-[56px] items-center justify-between rounded-[14px] bg-[#f4f6fb] px-4 text-[12px]">
                    <span className="text-[#5b6472]">Date</span>
                    <span className="font-bold text-[#111111]">
                      {event.dateLabel}
                    </span>
                  </div>

                  <div className="flex h-[56px] items-center justify-between rounded-[14px] bg-[#f4f6fb] px-4 text-[12px]">
                    <span className="text-[#5b6472]">Venue</span>
                    <span className="font-bold text-[#111111]">
                      {event.venue}
                    </span>
                  </div>

                  <div className="flex h-[56px] items-center justify-between rounded-[14px] bg-[#f4f6fb] px-4 text-[12px]">
                    <span className="text-[#5b6472]">Ticket</span>
                    <span className="font-bold text-[#111111]">
                      {event.priceKobo > 0
                        ? formatNaira(event.priceKobo)
                        : "Free"}
                    </span>
                  </div>

                  {myTicket ? (
                    <Link
                      href={`/entertainment/tickets/${encodeURIComponent(myTicket.ticketCode)}`}
                      onClick={() => triggerHaptic(6)}
                      className="native-press flex h-[56px] items-center justify-between rounded-[14px] bg-[#eaf0fd] px-4 text-[12px]"
                    >
                      <span className="font-semibold text-[#0a47c2]">
                        Your pass
                      </span>
                      <span className="font-bold text-[#0a47c2]">
                        {myTicket.ticketCode} →
                      </span>
                    </Link>
                  ) : null}
                </div>
              </FadeUp>
            ) : null}
          </div>
        </PullToRefresh>

        <div className="pwa-safe-bottom shrink-0 bg-white px-6 pt-3 pb-6">
          <Link
            href={
              event
                ? `/entertainment/events/${encodeURIComponent(event.slug)}/ticket`
                : "/entertainment/events"
            }
            onClick={() => triggerHaptic(8)}
            className="native-press flex h-[56px] w-full items-center justify-center rounded-[16px] bg-[#ff7a00] text-[15px] font-bold text-[#111111]"
          >
            Get ticket
          </Link>
        </div>
      </MobileShell>
    </PhaseGate>
  );
}

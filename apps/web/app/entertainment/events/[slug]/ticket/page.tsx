"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import { FadeUp } from "@/components/motion/primitives";
import { PageTopBar, triggerHaptic } from "@/components/navigation/page-top-bar";
import { PhaseGate } from "@/components/providers/phase-provider";
import {
  ApiError,
  type CampusEventRecord,
  entertainmentApi,
  formatNaira,
} from "@/lib/api-entertainment";
import { getCached, invalidateCache, setCached } from "@/lib/client-cache";

export default function GetTicketPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const slug = typeof params.slug === "string" ? params.slug : "";
  const cacheKey = `entertainment:event:${slug}`;

  const [event, setEvent] = useState<CampusEventRecord | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsAuth, setNeedsAuth] = useState(false);

  const loadEvent = useCallback(async () => {
    if (!slug) return;
    try {
      setError(null);
      const res = await entertainmentApi.getEvent(slug);
      setEvent(res.event);
      setCached(cacheKey, { event: res.event, myTicket: res.myTicket });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load event.");
    } finally {
      setLoading(false);
    }
  }, [slug, cacheKey]);

  useEffect(() => {
    let active = true;
    (async () => {
      const cached = getCached<{ event: CampusEventRecord }>(cacheKey);
      if (cached?.event && active) {
        setEvent(cached.event);
        setLoading(false);
      }
      await loadEvent();
    })();
    return () => {
      active = false;
    };
  }, [cacheKey, loadEvent]);

  const unitPriceKobo = event?.priceKobo ?? 50000;
  const totalKobo = unitPriceKobo * quantity;

  const handleIssueTicket = async () => {
    if (!event || submitting) return;
    triggerHaptic(10);
    setSubmitting(true);
    setError(null);
    setNeedsAuth(false);
    try {
      const res = await entertainmentApi.issueTicket(event.slug, {
        quantity,
        tier: "Regular",
      });
      invalidateCache("entertainment:");
      router.push(
        `/entertainment/tickets/${encodeURIComponent(res.ticket.ticketCode)}`
      );
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setNeedsAuth(true);
        setError("Please sign in to issue your ticket.");
      } else {
        setError(
          err instanceof Error ? err.message : "Could not issue ticket."
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PhaseGate minPhase={14} title="Get ticket">
      <MobileShell
        surface="white"
        fixedLayout
        bleedTop
        bleedBottom
        enableSwipeBack
        swipeBackHref={`/entertainment/events/${encodeURIComponent(slug)}`}
      >
        <PageTopBar
          title="Get ticket"
          backHref={`/entertainment/events/${encodeURIComponent(slug)}`}
        />

        <div className="native-scroll min-h-0 flex-1 px-6 pb-6">
          {loading && !event ? (
            <div className="mt-4 space-y-3">
              <div className="h-8 w-44 animate-pulse rounded-[10px] bg-[#f4f6fb]" />
              <div className="h-4 w-32 animate-pulse rounded-[8px] bg-[#f4f6fb]" />
              <div className="mt-6 h-[56px] w-full animate-pulse rounded-[14px] bg-[#f4f6fb]" />
              <div className="h-[56px] w-full animate-pulse rounded-[14px] bg-[#f4f6fb]" />
              <div className="h-[56px] w-full animate-pulse rounded-[14px] bg-[#f4f6fb]" />
            </div>
          ) : event ? (
            <FadeUp>
              <h2 className="mt-4 text-[26px] font-extrabold leading-tight text-[#071a52]">
                {event.title}
              </h2>
              <p className="mt-1 text-[13px] font-normal text-[#5b6472]">
                {event.dateLabel}
              </p>

              <div className="mt-6 flex flex-col gap-[10px]">
                <div className="flex h-[56px] items-center justify-between rounded-[14px] bg-[#f4f6fb] px-4 text-[12px]">
                  <span className="text-[#5b6472]">Regular ticket</span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      aria-label="Decrease ticket quantity"
                      disabled={quantity <= 1}
                      onClick={() => {
                        triggerHaptic(6);
                        setQuantity((q) => Math.max(1, q - 1));
                      }}
                      className="flex size-[26px] cursor-pointer items-center justify-center rounded-full bg-white text-[14px] font-bold text-[#071a52] disabled:opacity-40"
                    >
                      −
                    </button>
                    <span className="min-w-[14px] text-center font-bold text-[#111111]">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      aria-label="Increase ticket quantity"
                      disabled={quantity >= 5}
                      onClick={() => {
                        triggerHaptic(6);
                        setQuantity((q) => Math.min(5, q + 1));
                      }}
                      className="flex size-[26px] cursor-pointer items-center justify-center rounded-full bg-white text-[14px] font-bold text-[#071a52] disabled:opacity-40"
                    >
                      +
                    </button>
                  </div>
                </div>

                <div className="flex h-[56px] items-center justify-between rounded-[14px] bg-[#f4f6fb] px-4 text-[12px]">
                  <span className="text-[#5b6472]">Price</span>
                  <span className="font-bold text-[#111111]">
                    {unitPriceKobo > 0 ? formatNaira(unitPriceKobo) : "Free"}
                  </span>
                </div>

                <div className="flex h-[56px] items-center justify-between rounded-[14px] bg-[#f4f6fb] px-4 text-[12px]">
                  <span className="text-[#5b6472]">Total</span>
                  <span className="font-bold text-[#111111]">
                    {totalKobo > 0 ? formatNaira(totalKobo) : "Free"}
                  </span>
                </div>
              </div>

              <div className="mt-6 flex min-h-[56px] items-center rounded-[14px] bg-[#fff1e3] px-4 py-3">
                <p className="text-[11px] font-bold leading-snug text-[#7a3b00]">
                  Instant campus pass. Your ticket QR code is ready right away.
                </p>
              </div>

              {error ? (
                <div className="mt-4 rounded-[14px] bg-[#fdeaea] px-4 py-3 text-[12px] font-semibold text-[#b42318]">
                  <p>{error}</p>
                  {needsAuth ? (
                    <Link
                      href="/login"
                      className="mt-2 inline-block text-[#0a47c2] underline"
                    >
                      Sign in now
                    </Link>
                  ) : null}
                </div>
              ) : null}
            </FadeUp>
          ) : (
            <div className="mt-6 rounded-[18px] bg-[#f4f6fb] p-5 text-center">
              <p className="text-[13px] font-semibold text-[#071a52]">
                {error ?? "Event not found."}
              </p>
            </div>
          )}
        </div>

        <div className="pwa-safe-bottom shrink-0 bg-white px-6 pt-3 pb-6">
          <button
            type="button"
            disabled={!event || submitting}
            onClick={() => void handleIssueTicket()}
            className="native-press flex h-[56px] w-full cursor-pointer items-center justify-center rounded-[16px] bg-[#0a47c2] text-[15px] font-bold text-white disabled:opacity-50"
          >
            {submitting
              ? "Issuing ticket…"
              : totalKobo > 0
                ? `Pay ${formatNaira(totalKobo)}`
                : "Get free ticket"}
          </button>
        </div>
      </MobileShell>
    </PhaseGate>
  );
}

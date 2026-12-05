"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import { FadeUp, ScalePop } from "@/components/motion/primitives";
import { triggerHaptic } from "@/components/navigation/page-top-bar";
import { PhaseGate } from "@/components/providers/phase-provider";
import {
  ApiError,
  entertainmentApi,
  type EventTicketRecord,
} from "@/lib/api-entertainment";
import { getCached, setCached } from "@/lib/client-cache";

/**
 * Generates a crisp, deterministic 21x21 QR-style matrix SVG with authentic
 * finder patterns, timing bars, and code-hashed data modules for each ticket.
 */
function buildTicketQrMatrix(code: string): boolean[][] {
  const size = 21;
  const grid: boolean[][] = Array.from({ length: size }, () =>
    Array<boolean>(size).fill(false)
  );
  const reserved: boolean[][] = Array.from({ length: size }, () =>
    Array<boolean>(size).fill(false)
  );

  const placeFinder = (row0: number, col0: number) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const nr = row0 + r;
        const nc = col0 + c;
        if (nr < 0 || nr >= size || nc < 0 || nc >= size) continue;
        reserved[nr][nc] = true;
        if (r === -1 || r === 7 || c === -1 || c === 7) {
          grid[nr][nc] = false;
        } else if (
          r === 0 ||
          r === 6 ||
          c === 0 ||
          c === 6 ||
          (r >= 2 && r <= 4 && c >= 2 && c <= 4)
        ) {
          grid[nr][nc] = true;
        } else {
          grid[nr][nc] = false;
        }
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    reserved[6][i] = true;
    grid[6][i] = i % 2 === 0;
    reserved[i][6] = true;
    grid[i][6] = i % 2 === 0;
  }

  // Deterministic PRNG seeded from ticket code
  let seed = 2166136261;
  for (let i = 0; i < code.length; i++) {
    seed ^= code.charCodeAt(i);
    seed = Math.imul(seed, 16777619);
  }
  const nextBit = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return (seed & 0x10000) !== 0;
  };

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (!reserved[r][c]) {
        grid[r][c] = nextBit();
      }
    }
  }

  return grid;
}

function TicketQrSvg({ code }: { code: string }) {
  const matrix = useMemo(() => buildTicketQrMatrix(code), [code]);
  const size = matrix.length;

  return (
    <svg
      width={156}
      height={156}
      viewBox={`0 0 ${size} ${size}`}
      shapeRendering="crispEdges"
      role="img"
      aria-label={`Ticket QR code for ${code}`}
      className="size-[156px]"
    >
      <rect width={size} height={size} fill="#ffffff" />
      {matrix.map((row, r) =>
        row.map((dark, c) =>
          dark ? (
            <rect
              key={`${r}-${c}`}
              x={c}
              y={r}
              width={1}
              height={1}
              fill="#071a52"
            />
          ) : null
        )
      )}
    </svg>
  );
}

export default function TicketReadyPage() {
  const params = useParams<{ code: string }>();
  const code = typeof params.code === "string" ? decodeURIComponent(params.code) : "";
  const cacheKey = `entertainment:ticket:${code}`;

  const [ticket, setTicket] = useState<EventTicketRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [needsAuth, setNeedsAuth] = useState(false);

  const loadTicket = useCallback(async () => {
    if (!code) return;
    try {
      setError(null);
      setNeedsAuth(false);
      const res = await entertainmentApi.getTicket(code);
      setTicket(res.ticket);
      setCached(cacheKey, res.ticket);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setNeedsAuth(true);
        setError("Please sign in to view your ticket.");
      } else {
        setError(err instanceof Error ? err.message : "Ticket not found.");
      }
    } finally {
      setLoading(false);
    }
  }, [code, cacheKey]);

  useEffect(() => {
    let active = true;
    (async () => {
      const cached = getCached<EventTicketRecord>(cacheKey);
      if (cached && active) {
        setTicket(cached);
        setLoading(false);
      }
      await loadTicket();
    })();
    return () => {
      active = false;
    };
  }, [cacheKey, loadTicket]);

  return (
    <PhaseGate minPhase={14} title="Your ticket">
      <MobileShell
        surface="blue"
        fixedLayout
        bleedTop
        bleedBottom
        enableSwipeBack
        swipeBackHref="/entertainment"
      >
        <header className="native-chrome pwa-safe-top z-30 flex shrink-0 items-center justify-between bg-[#0a47c2] px-6 pb-3">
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

          <h1 className="truncate px-3 text-center text-[16px] font-bold text-white">
            Your ticket
          </h1>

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

        <div className="native-scroll flex min-h-0 flex-1 flex-col items-center justify-center px-6 py-4">
          {loading && !ticket ? (
            <div className="h-[520px] w-full max-w-[310px] animate-pulse rounded-[24px] bg-white/15" />
          ) : error && !ticket ? (
            <FadeUp className="w-full max-w-[310px] rounded-[24px] bg-white p-6 text-center">
              <p className="text-[14px] font-bold text-[#071a52]">{error}</p>
              {needsAuth ? (
                <Link
                  href="/login"
                  className="native-press mt-4 inline-flex h-[44px] items-center justify-center rounded-[12px] bg-[#0a47c2] px-5 text-[13px] font-bold text-white"
                >
                  Sign in
                </Link>
              ) : null}
            </FadeUp>
          ) : ticket ? (
            <ScalePop className="w-full max-w-[310px] overflow-hidden rounded-[24px] bg-white pb-6 shadow-[0_20px_50px_rgba(7,26,82,0.28)]">
              <div className="relative h-[170px] w-full overflow-hidden">
                <Image
                  src={ticket.eventCoverImageUrl}
                  alt={ticket.eventTitle}
                  fill
                  unoptimized
                  priority
                  className="object-cover"
                />
              </div>

              <div className="px-6 pt-5">
                <h2 className="text-[22px] font-extrabold leading-tight text-[#071a52]">
                  {ticket.eventTitle}
                </h2>
                <p className="mt-1.5 text-[12px] font-normal text-[#5b6472]">
                  {ticket.eventDateLabel} · {ticket.eventVenue}
                </p>
                <p className="mt-1 text-[12px] font-bold text-[#111111]">
                  {ticket.holderName} · {ticket.tier}
                  {ticket.quantity > 1 ? ` ×${ticket.quantity}` : ""}
                </p>

                <div className="mt-7 flex flex-col items-center">
                  <TicketQrSvg code={ticket.ticketCode} />
                  <p className="mt-4 text-[11px] font-normal tracking-wide text-[#5b6472]">
                    {ticket.ticketCode}
                  </p>
                </div>
              </div>
            </ScalePop>
          ) : null}
        </div>

        <div className="pwa-safe-bottom shrink-0 bg-[#0a47c2] px-6 pt-3 pb-6">
          <Link
            href="/entertainment"
            onClick={() => triggerHaptic(6)}
            className="native-press flex h-[56px] w-full items-center justify-center rounded-[16px] bg-[#ff7a00] text-[15px] font-bold text-[#111111]"
          >
            Back to Entertainment
          </Link>
        </div>
      </MobileShell>
    </PhaseGate>
  );
}

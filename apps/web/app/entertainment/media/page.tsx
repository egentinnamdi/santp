"use client";

import { Pause, Play, SkipBack, SkipForward } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import { FadeUp, StaggerItem, StaggerList } from "@/components/motion/primitives";
import { PullToRefresh } from "@/components/native/pull-to-refresh";
import { PageTopBar, triggerHaptic } from "@/components/navigation/page-top-bar";
import { PhaseGate } from "@/components/providers/phase-provider";
import {
  entertainmentApi,
  type MediaTrackRecord,
} from "@/lib/api-entertainment";
import { getCached, setCached } from "@/lib/client-cache";

const CACHE_KEY = "entertainment:media";

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export default function MusicAndMediaPage() {
  const [tracks, setTracks] = useState<MediaTrackRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Interactive Now Playing state (Screen 83b)
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  // Lightweight Web Audio gentle ambient synth for real audio feedback on play
  const audioCtxRef = useRef<AudioContext | null>(null);
  const oscRef = useRef<OscillatorNode | null>(null);
  const gainRef = useRef<GainNode | null>(null);

  const stopAudioEngine = useCallback(() => {
    try {
      if (oscRef.current) {
        oscRef.current.stop();
        oscRef.current.disconnect();
        oscRef.current = null;
      }
      if (gainRef.current) {
        gainRef.current.disconnect();
        gainRef.current = null;
      }
    } catch {
      // Ignore audio cleanup errors
    }
  }, []);

  const startAudioEngine = useCallback(
    (trackIndex: number) => {
      stopAudioEngine();
      if (typeof window === "undefined") return;
      try {
        const AudioCtor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;
        if (!AudioCtor) return;
        const ctx = audioCtxRef.current ?? new AudioCtor();
        audioCtxRef.current = ctx;
        if (ctx.state === "suspended") {
          void ctx.resume();
        }
        const freqs = [220, 246.94, 196, 261.63];
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = freqs[trackIndex % freqs.length] ?? 220;
        gain.gain.value = 0.015;
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        oscRef.current = osc;
        gainRef.current = gain;
      } catch {
        // Browser blocked autoplay or unsupported — timer playback still runs cleanly
      }
    },
    [stopAudioEngine]
  );

  const loadTracks = useCallback(async () => {
    try {
      setError(null);
      const res = await entertainmentApi.listMedia();
      setTracks(res.tracks);
      setCached(CACHE_KEY, res.tracks);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load media tracks."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const cached = getCached<MediaTrackRecord[]>(CACHE_KEY);
      if (cached && active) {
        setTracks(cached);
        setLoading(false);
      }
      await loadTracks();
    })();
    return () => {
      active = false;
    };
  }, [loadTracks]);

  const activeTrack =
    activeIndex !== null && tracks[activeIndex] ? tracks[activeIndex] : null;

  // Live playback progress timer
  useEffect(() => {
    if (!activeTrack || !isPlaying) return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => {
        if (prev + 1 >= activeTrack.durationSeconds) {
          setIsPlaying(false);
          stopAudioEngine();
          return activeTrack.durationSeconds;
        }
        return prev + 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeTrack, isPlaying, stopAudioEngine]);

  // Clean up audio on unmount
  useEffect(() => {
    return () => {
      stopAudioEngine();
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, [stopAudioEngine]);

  const handleOpenTrack = (index: number) => {
    triggerHaptic(8);
    setActiveIndex(index);
    setElapsedSeconds(0);
    setIsPlaying(true);
    startAudioEngine(index);
  };

  const handleTogglePlay = () => {
    if (activeIndex === null || !activeTrack) return;
    triggerHaptic(6);
    if (isPlaying) {
      setIsPlaying(false);
      stopAudioEngine();
    } else {
      if (elapsedSeconds >= activeTrack.durationSeconds) {
        setElapsedSeconds(0);
      }
      setIsPlaying(true);
      startAudioEngine(activeIndex);
    }
  };

  const handleSkip = (delta: number) => {
    if (activeIndex === null || tracks.length === 0) return;
    triggerHaptic(6);
    const nextIndex = (activeIndex + delta + tracks.length) % tracks.length;
    setActiveIndex(nextIndex);
    setElapsedSeconds(0);
    setIsPlaying(true);
    startAudioEngine(nextIndex);
  };

  const handleBackToPlaylist = () => {
    triggerHaptic(6);
    setIsPlaying(false);
    stopAudioEngine();
    setActiveIndex(null);
  };

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!activeTrack) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(
      1,
      Math.max(0, (e.clientX - rect.left) / rect.width)
    );
    setElapsedSeconds(Math.round(ratio * activeTrack.durationSeconds));
  };

  // Screen 83b: Now playing (full-screen navy player)
  if (activeTrack) {
    const progressPct =
      activeTrack.durationSeconds > 0
        ? Math.min(100, (elapsedSeconds / activeTrack.durationSeconds) * 100)
        : 0;

    return (
      <PhaseGate minPhase={14} title="Now playing">
        <MobileShell
          surface="navy"
          fixedLayout
          bleedTop
          bleedBottom
          enableSwipeBack
        >
          <header className="native-chrome pwa-safe-top z-30 flex shrink-0 items-center justify-between bg-[#071a52] px-6 pb-3">
            <button
              type="button"
              aria-label="Back to playlist"
              onClick={handleBackToPlaylist}
              className="native-press flex size-[44px] shrink-0 cursor-pointer items-center justify-center rounded-[22px] border border-[#e6e9f0] bg-white"
            >
              <Image
                src="/assets/entertainment/icon-back.svg"
                alt=""
                width={24}
                height={24}
                unoptimized
                className="size-[24px]"
              />
            </button>

            <h1 className="truncate px-3 text-center text-[16px] font-bold text-white">
              Now playing
            </h1>

            <Link
              href="/home"
              aria-label="Home"
              onClick={() => {
                triggerHaptic(6);
                stopAudioEngine();
              }}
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

          <div className="native-scroll min-h-0 flex-1 px-6 pb-6">
            <FadeUp>
              <button
                type="button"
                onClick={handleTogglePlay}
                aria-label={isPlaying ? "Pause track" : "Play track"}
                className="relative mt-4 block h-[340px] w-full cursor-pointer overflow-hidden rounded-[24px] sm:h-[380px]"
              >
                <Image
                  src={activeTrack.coverImageUrl}
                  alt={activeTrack.title}
                  fill
                  unoptimized
                  priority
                  className="object-cover"
                />
              </button>

              <div className="mt-6">
                <h2 className="text-[26px] font-extrabold leading-tight text-white">
                  {activeTrack.title}
                </h2>
                <p className="mt-1.5 text-[13px] font-normal text-white/90">
                  {activeTrack.artistLabel}
                </p>
              </div>

              {/* Interactive Progress Bar */}
              <div className="mt-6">
                <div
                  role="slider"
                  tabIndex={0}
                  aria-label="Playback progress"
                  aria-valuemin={0}
                  aria-valuemax={activeTrack.durationSeconds}
                  aria-valuenow={elapsedSeconds}
                  onClick={handleSeek}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowRight") {
                      setElapsedSeconds((s) =>
                        Math.min(activeTrack.durationSeconds, s + 10)
                      );
                    } else if (e.key === "ArrowLeft") {
                      setElapsedSeconds((s) => Math.max(0, s - 10));
                    }
                  }}
                  className="relative h-[6px] w-full cursor-pointer overflow-hidden rounded-[3px] bg-[#3a4a80]"
                >
                  <div
                    className="h-full rounded-[3px] bg-[#ff7a00] transition-[width] duration-300"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>

                <div className="mt-2.5 flex items-center justify-between text-[11px] font-normal text-white">
                  <span>{formatClock(elapsedSeconds)}</span>
                  <span>{activeTrack.durationLabel}</span>
                </div>
              </div>

              {/* Minimal playback controls */}
              <div className="mt-5 flex items-center justify-center gap-6">
                <button
                  type="button"
                  aria-label="Previous track"
                  onClick={() => handleSkip(-1)}
                  className="native-press flex size-[44px] cursor-pointer items-center justify-center rounded-full bg-white/10 text-white"
                >
                  <SkipBack className="size-5" />
                </button>

                <button
                  type="button"
                  aria-label={isPlaying ? "Pause" : "Play"}
                  onClick={handleTogglePlay}
                  className="native-press flex size-[54px] cursor-pointer items-center justify-center rounded-full bg-white text-[#071a52]"
                >
                  {isPlaying ? (
                    <Pause className="size-6 fill-current" />
                  ) : (
                    <Play className="ml-0.5 size-6 fill-current" />
                  )}
                </button>

                <button
                  type="button"
                  aria-label="Next track"
                  onClick={() => handleSkip(1)}
                  className="native-press flex size-[44px] cursor-pointer items-center justify-center rounded-full bg-white/10 text-white"
                >
                  <SkipForward className="size-5" />
                </button>
              </div>
            </FadeUp>
          </div>

          <div className="pwa-safe-bottom shrink-0 bg-[#071a52] px-6 pt-3 pb-6">
            <button
              type="button"
              onClick={handleBackToPlaylist}
              className="native-press flex h-[56px] w-full cursor-pointer items-center justify-center rounded-[16px] bg-[#ff7a00] text-[15px] font-bold text-[#111111]"
            >
              Back to playlist
            </button>
          </div>
        </MobileShell>
      </PhaseGate>
    );
  }

  // Screen 83: Music and media playlist
  return (
    <PhaseGate minPhase={14} title="Music & media">
      <MobileShell
        surface="white"
        fixedLayout
        bleedTop
        bleedBottom
        enableSwipeBack
        swipeBackHref="/entertainment"
      >
        <PageTopBar title="Music & media" backHref="/entertainment" />

        <PullToRefresh
          onRefresh={loadTracks}
          scrollKey="entertainment:media"
          className="px-6 pb-6"
        >
          <FadeUp>
            <h2 className="mt-4 text-[26px] font-extrabold leading-tight text-[#071a52]">
              Press play.
            </h2>
          </FadeUp>

          {loading && tracks.length === 0 ? (
            <div className="mt-6 flex flex-col gap-[12px]">
              {[0, 1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-[92px] w-full animate-pulse rounded-[18px] bg-[#f4f6fb]"
                />
              ))}
            </div>
          ) : error && tracks.length === 0 ? (
            <div className="mt-6 rounded-[18px] bg-[#f4f6fb] p-5 text-center">
              <p className="text-[13px] font-semibold text-[#071a52]">
                {error}
              </p>
              <button
                type="button"
                onClick={() => void loadTracks()}
                className="native-press mt-3 inline-flex h-[40px] cursor-pointer items-center justify-center rounded-[12px] bg-[#0a47c2] px-4 text-[13px] font-bold text-white"
              >
                Try again
              </button>
            </div>
          ) : (
            <StaggerList className="mt-6 flex flex-col gap-[12px]">
              {tracks.map((track, idx) => (
                <StaggerItem key={track.id}>
                  <button
                    type="button"
                    onClick={() => handleOpenTrack(idx)}
                    className="native-press flex h-[92px] w-full cursor-pointer items-center gap-[14px] rounded-[18px] bg-[#f4f6fb] p-[10px] pr-[24px] text-left"
                  >
                    <div className="relative size-[72px] shrink-0 overflow-hidden rounded-[14px]">
                      <Image
                        src={track.coverImageUrl}
                        alt={track.title}
                        fill
                        unoptimized
                        className="object-cover"
                      />
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] font-bold text-[#111111]">
                        {track.title}
                      </p>
                      <p className="mt-1 truncate text-[11px] font-normal text-[#5b6472]">
                        {track.subtitle}
                      </p>
                    </div>

                    <div className="flex size-[16px] shrink-0 items-center justify-center">
                      <Image
                        src="/assets/entertainment/icon-play.svg"
                        alt=""
                        width={14}
                        height={12}
                        unoptimized
                        className="rotate-90"
                      />
                    </div>
                  </button>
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

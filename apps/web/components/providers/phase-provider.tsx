"use client";

import Link from "next/link";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import { type PhaseInfo, type PhaseState, systemApi } from "@/lib/api";

const PHASE_STORAGE_KEY = "santp_active_phase";
const DEFAULT_MAX_PHASE = 15;

interface PhaseContextValue {
  activePhase: number;
  maxImplementedPhase: number;
  envLocked: boolean;
  phases: PhaseInfo[];
  loaded: boolean;
  isPhaseEnabled: (phaseNumber: number) => boolean;
  refreshPhase: () => Promise<void>;
  setLocalPhaseState: (state: PhaseState) => void;
}

const PhaseContext = createContext<PhaseContextValue>({
  activePhase: DEFAULT_MAX_PHASE,
  maxImplementedPhase: DEFAULT_MAX_PHASE,
  envLocked: false,
  phases: [],
  loaded: false,
  isPhaseEnabled: (n) => n <= DEFAULT_MAX_PHASE,
  refreshPhase: async () => {},
  setLocalPhaseState: () => {},
});

function readCachedPhase(): number {
  if (typeof window === "undefined") return DEFAULT_MAX_PHASE;
  const raw = window.localStorage.getItem(PHASE_STORAGE_KEY);
  const parsed = raw ? Number.parseInt(raw, 10) : NaN;
  if (Number.isFinite(parsed) && parsed >= 1 && parsed <= DEFAULT_MAX_PHASE) {
    return parsed;
  }
  return DEFAULT_MAX_PHASE;
}

export function PhaseProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<PhaseState>({
    activePhase: DEFAULT_MAX_PHASE,
    maxImplementedPhase: DEFAULT_MAX_PHASE,
    envLocked: false,
    phases: [],
  });
  const [loaded, setLoaded] = useState(false);

  const setLocalPhaseState = useCallback((next: PhaseState) => {
    setState(next);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(PHASE_STORAGE_KEY, String(next.activePhase));
    }
  }, []);

  const refreshPhase = useCallback(async () => {
    try {
      const res = await systemApi.getPhaseState();
      setLocalPhaseState({
        activePhase: res.activePhase,
        maxImplementedPhase: res.maxImplementedPhase,
        envLocked: res.envLocked,
        phases: res.phases,
      });
    } catch {
      const cached = readCachedPhase();
      setState((prev) => ({ ...prev, activePhase: cached }));
    } finally {
      setLoaded(true);
    }
  }, [setLocalPhaseState]);

  useEffect(() => {
    let active = true;
    (async () => {
      const cached = readCachedPhase();
      if (active) {
        setState((prev) => ({ ...prev, activePhase: cached }));
      }
      await refreshPhase();
    })();
    return () => {
      active = false;
    };
  }, [refreshPhase]);

  const value = useMemo<PhaseContextValue>(
    () => ({
      activePhase: state.activePhase,
      maxImplementedPhase: state.maxImplementedPhase,
      envLocked: state.envLocked,
      phases: state.phases,
      loaded,
      isPhaseEnabled: (phaseNumber: number) => phaseNumber <= state.activePhase,
      refreshPhase,
      setLocalPhaseState,
    }),
    [state, loaded, refreshPhase, setLocalPhaseState]
  );

  return (
    <PhaseContext.Provider value={value}>{children}</PhaseContext.Provider>
  );
}

export function usePhase() {
  return useContext(PhaseContext);
}

export function PhaseGate({
  minPhase,
  title = "Feature currently paused",
  children,
}: {
  minPhase: number;
  title?: string;
  children: React.ReactNode;
}) {
  const { activePhase, loaded, isPhaseEnabled } = usePhase();

  if (loaded && !isPhaseEnabled(minPhase)) {
    return (
      <MobileShell surface="white" fixedLayout bleedTop bleedBottom>
        <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
          <span className="inline-flex rounded-full bg-[#fff1e3] px-3 py-1 text-[11px] font-extrabold uppercase tracking-wide text-[#a64f00]">
            Phase {minPhase} Rolled Back
          </span>
          <h1 className="mt-4 text-[24px] font-extrabold text-[#071a52]">
            {title}
          </h1>
          <p className="mt-2 text-[14px] leading-relaxed text-[#5b6472]">
            This release is currently set to Phase {activePhase}. Switch the
            active rollout phase forward in Admin Controls whenever you want
            Phase {minPhase} live again.
          </p>
          <div className="mt-7 flex w-full flex-col gap-3">
            <Link
              href={activePhase >= 2 ? "/home" : "/login"}
              className="native-press flex h-[52px] w-full items-center justify-center rounded-[16px] bg-[#0a47c2] text-[15px] font-bold text-white"
            >
              {activePhase >= 2 ? "Back to Home" : "Back to Sign in"}
            </Link>
            <Link
              href="/admin"
              className="native-press flex h-[52px] w-full items-center justify-center rounded-[16px] bg-[#eaf0fd] text-[15px] font-bold text-[#0a47c2]"
            >
              Open Admin Phase Control
            </Link>
          </div>
        </div>
      </MobileShell>
    );
  }

  return <>{children}</>;
}

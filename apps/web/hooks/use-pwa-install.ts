"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

export type PwaPlatform = "ios" | "android" | "desktop";

export interface PwaInstallState {
  isHydrated: boolean;
  isInstalled: boolean;
  platform: PwaPlatform;
  isIOS: boolean;
  isIOSSafari: boolean;
  isAndroid: boolean;
  canPromptInstall: boolean;
  installOutcome: "idle" | "prompting" | "accepted" | "dismissed";
  promptInstall: () => Promise<"accepted" | "dismissed" | "unavailable">;
}

function subscribeToDisplayMode(callback: () => void) {
  const standaloneQuery = window.matchMedia("(display-mode: standalone)");
  const minimalQuery = window.matchMedia("(display-mode: minimal-ui)");
  standaloneQuery.addEventListener("change", callback);
  minimalQuery.addEventListener("change", callback);
  window.addEventListener("appinstalled", callback);
  return () => {
    standaloneQuery.removeEventListener("change", callback);
    minimalQuery.removeEventListener("change", callback);
    window.removeEventListener("appinstalled", callback);
  };
}

function getStandaloneSnapshot(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    window.matchMedia("(display-mode: fullscreen)").matches ||
    window.matchMedia("(display-mode: minimal-ui)").matches ||
    Boolean(
      (window.navigator as Navigator & { standalone?: boolean }).standalone
    )
  );
}

interface PlatformInfo {
  platform: PwaPlatform;
  isIOSSafari: boolean;
}

const SERVER_PLATFORM: PlatformInfo = {
  platform: "desktop",
  isIOSSafari: false,
};

let cachedClientPlatform: PlatformInfo | null = null;

function getPlatformSnapshot(): PlatformInfo {
  if (cachedClientPlatform) return cachedClientPlatform;

  const ua = window.navigator.userAgent;
  const isIOS =
    (/iPad|iPhone|iPod/.test(ua) ||
      (window.navigator.platform === "MacIntel" &&
        window.navigator.maxTouchPoints > 1)) &&
    !("MSStream" in window);

  if (isIOS) {
    const isNonSafari =
      /CriOS|FxiOS|EdgiOS|OPiOS|FBAN|FBAV|Instagram|Line|MicroMessenger|WhatsApp/i.test(
        ua
      );
    cachedClientPlatform = { platform: "ios", isIOSSafari: !isNonSafari };
    return cachedClientPlatform;
  }

  if (/Android/i.test(ua)) {
    cachedClientPlatform = { platform: "android", isIOSSafari: false };
    return cachedClientPlatform;
  }

  cachedClientPlatform = { platform: "desktop", isIOSSafari: false };
  return cachedClientPlatform;
}

const subscribeNoop = () => () => {};

export function usePwaInstall(): PwaInstallState {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [installOutcome, setInstallOutcome] = useState<
    "idle" | "prompting" | "accepted" | "dismissed"
  >("idle");
  const [appInstalledEventFired, setAppInstalledEventFired] = useState(false);

  const isHydrated = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false
  );

  const isStandalone = useSyncExternalStore(
    subscribeToDisplayMode,
    getStandaloneSnapshot,
    () => false
  );

  const platformInfo = useSyncExternalStore(
    subscribeNoop,
    getPlatformSnapshot,
    () => SERVER_PLATFORM
  );

  useEffect(() => {
    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setAppInstalledEventFired(true);
      setInstallOutcome("accepted");
      setDeferredPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt
      );
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const promptInstall = useCallback(async () => {
    if (!deferredPrompt) return "unavailable" as const;

    setInstallOutcome("prompting");
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    setInstallOutcome(outcome);
    if (outcome === "accepted") {
      setDeferredPrompt(null);
    }
    return outcome;
  }, [deferredPrompt]);

  return {
    isHydrated,
    isInstalled: isStandalone || appInstalledEventFired,
    platform: platformInfo.platform,
    isIOS: platformInfo.platform === "ios",
    isIOSSafari: platformInfo.isIOSSafari,
    isAndroid: platformInfo.platform === "android",
    canPromptInstall: deferredPrompt !== null,
    installOutcome,
    promptInstall,
  };
}

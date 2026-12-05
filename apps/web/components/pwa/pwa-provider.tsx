"use client";

import { useEffect } from "react";
import { PwaInstallGate } from "./pwa-install-gate";

export function PwaProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
      return;
    }

    const register = async () => {
      try {
        await navigator.serviceWorker.register("/sw.js", {
          scope: "/",
          updateViaCache: "none",
        });
      } catch (error) {
        console.error("[pwa] Service worker registration failed:", error);
      }
    };

    void register();
  }, []);

  return (
    <>
      {children}
      <PwaInstallGate />
    </>
  );
}

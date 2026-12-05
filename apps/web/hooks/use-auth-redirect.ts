"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { authApi, getAuthenticatedHomeRoute } from "@/lib/api";

/**
 * Checks the persisted HttpOnly session cookie on mount and redirects
 * already-logged-in users straight to `/home` (approved) or `/pending` (pending).
 */
export function useRedirectIfAuthenticated(): { checking: boolean } {
  const router = useRouter();
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let active = true;

    async function checkSession() {
      try {
        const res = await authApi.getMe();
        if (!active) return;

        if (res.authenticated && res.user) {
          router.replace(getAuthenticatedHomeRoute(res.user));
          return;
        }
      } catch {
        // Network/offline error: fall through and show screen normally
      }

      if (active) {
        setChecking(false);
      }
    }

    void checkSession();
    return () => {
      active = false;
    };
  }, [router]);

  return { checking };
}

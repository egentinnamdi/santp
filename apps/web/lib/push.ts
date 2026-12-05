"use client";

import { chatsApi } from "./api";

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const output = new Uint8Array(new ArrayBuffer(rawData.length));
  for (let i = 0; i < rawData.length; i++) {
    output[i] = rawData.charCodeAt(i);
  }
  return output;
}

let inFlightPushSync: Promise<boolean> | null = null;

/**
 * Registers or syncs the current device's Web Push subscription with the backend.
 * When `requestPermission` is true (triggered on a user gesture in Chats),
 * prompts the OS/browser permission dialog if not yet granted.
 */
export async function ensurePushSubscribed(
  requestPermission = false
): Promise<boolean> {
  if (
    typeof window === "undefined" ||
    !("serviceWorker" in navigator) ||
    !("PushManager" in window) ||
    !("Notification" in window)
  ) {
    return false;
  }

  if (inFlightPushSync) return inFlightPushSync;

  inFlightPushSync = (async () => {
    try {
      let permission = Notification.permission;
      if (permission === "denied") return false;

      if (permission === "default") {
        if (!requestPermission) return false;
        permission = await Notification.requestPermission();
        if (permission !== "granted") return false;
      }

      const registration = await navigator.serviceWorker.ready;
      const keyRes = await chatsApi.getVapidPublicKey();
      if (!keyRes.publicKey) return false;

      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(keyRes.publicKey),
        });
      }

      const json = subscription.toJSON();
      if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
        return false;
      }

      await chatsApi.subscribePush({
        endpoint: json.endpoint,
        keys: {
          p256dh: json.keys.p256dh,
          auth: json.keys.auth,
        },
      });
      return true;
    } catch {
      return false;
    } finally {
      inFlightPushSync = null;
    }
  })();

  return inFlightPushSync;
}

export async function unsubscribePushFromDevice(): Promise<void> {
  if (
    typeof window === "undefined" ||
    !("serviceWorker" in navigator) ||
    !("PushManager" in window)
  ) {
    return;
  }

  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    if (!subscription) return;

    const endpoint = subscription.endpoint;
    await subscription.unsubscribe().catch(() => {});
    if (endpoint) {
      await chatsApi.unsubscribePush(endpoint).catch(() => {});
    }
  } catch {
    // Ignore browser push errors
  }
}

const STATIC_CACHE = "santp-static-v4";
const ASSET_CACHE = "santp-assets-v4";
const OFFLINE_URL = "/offline";
const PRECACHE_URLS = [
  "/",
  "/onboarding",
  "/login",
  "/offline",
  "/manifest.webmanifest",
  "/icons/icon-192x192.png",
  "/icons/icon-512x512.png",
  "/assets/chats/chat-bg-pattern.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => cache.addAll(PRECACHE_URLS))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== STATIC_CACHE && key !== ASSET_CACHE)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never cache authenticated API traffic in SW
  if (url.pathname.startsWith("/api/")) return;

  // Stale-while-revalidate for local images, SVGs, icons & static Next chunks -> 0ms asset load
  if (
    url.pathname.startsWith("/assets/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname.startsWith("/_next/static/")
  ) {
    event.respondWith(
      caches.open(ASSET_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        const networkPromise = fetch(request)
          .then((response) => {
            if (response && response.ok) {
              cache.put(request, response.clone());
            }
            return response;
          })
          .catch(() => cached);

        return cached || networkPromise;
      })
    );
    return;
  }

  // Navigation requests: network first with offline fallback
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => {
        const cached = await caches.match(request);
        return cached || (await caches.match(OFFLINE_URL));
      })
    );
  }
});

// Real-time Web Push Notifications (Phase 6 Chats)
self.addEventListener("push", (event) => {
  if (!event.data) return;

  let payload = {
    title: "SANTP",
    body: "You have a new message",
    url: "/chats",
    tag: "santp-chat",
  };

  try {
    const parsed = event.data.json();
    payload = {
      title: parsed.title || payload.title,
      body: parsed.body || payload.body,
      url: parsed.url || payload.url,
      tag: parsed.tag || payload.tag,
    };
  } catch {
    payload.body = event.data.text() || payload.body;
  }

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientList) => {
        const targetPath = new URL(payload.url, self.location.origin).pathname;
        const alreadyViewingThread = clientList.some((client) => {
          try {
            const clientPath = new URL(client.url).pathname;
            return (
              client.visibilityState === "visible" &&
              client.focused &&
              clientPath === targetPath
            );
          } catch {
            return false;
          }
        });

        if (alreadyViewingThread) return;

        return self.registration.showNotification(payload.title, {
          body: payload.body,
          icon: "/icons/icon-192x192.png",
          badge: "/icons/icon-192x192.png",
          tag: payload.tag,
          renotify: true,
          data: { url: payload.url },
        });
      })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl =
    (event.notification.data && event.notification.data.url) || "/chats";

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientList) => {
        const fullTarget = new URL(targetUrl, self.location.origin).href;
        for (const client of clientList) {
          if ("focus" in client) {
            if (client.url === fullTarget) {
              return client.focus();
            }
            if ("navigate" in client) {
              return client.navigate(fullTarget).then((c) => c && c.focus());
            }
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(fullTarget);
        }
      })
  );
});

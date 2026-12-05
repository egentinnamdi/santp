import type { NextConfig } from "next";

const isVercel = Boolean(process.env.VERCEL);
const localApiOrigin =
  process.env.API_LOCAL_URL || "http://localhost:4000";

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
  },
  async rewrites() {
    // On Vercel (and `vercel dev`), root `vercel.json` routes `/api/v1/(.*)`
    // directly to the `api` service. Keep this rewrite only for local `npm run dev`.
    if (isVercel) {
      return [];
    }

    return [
      {
        source: "/api/v1/:path*",
        destination: `${localApiOrigin}/api/v1/:path*`,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
        ],
      },
      {
        source: "/sw.js",
        headers: [
          {
            key: "Content-Type",
            value: "application/javascript; charset=utf-8",
          },
          {
            key: "Cache-Control",
            value: "no-cache, no-store, must-revalidate",
          },
          {
            key: "Content-Security-Policy",
            value: "default-src 'self'; script-src 'self'",
          },
        ],
      },
    ];
  },
};

export default nextConfig;

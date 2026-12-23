import type { NextConfig } from "next";

// The site's address, for canonical URLs, the sitemap, link previews and the data for search
// engines. Vercel serves the site at www.sailausanne.ch; the old address, lausanne.aisafety.ch, only
// forwards visitors there (scripts/redirect-site.mjs). SITE_URL overrides it.
const siteUrl = process.env.SITE_URL ?? "https://www.sailausanne.ch";

// The latest events, from Luma, which lets no other website read its calendar from a browser.
// On Vercel, src/app/api/events/route.vercel.ts fetches them and keeps them for ten minutes; the
// pages ask it for the latest list when they open, and a static export (npm run build without
// VERCEL) asks Vercel's.
const vercel = !!process.env.VERCEL;
const eventsUrl = process.env.EVENTS_URL ?? (vercel ? "/api/events" : "https://www.sailausanne.ch/api/events");

const nextConfig: NextConfig = {
  env: { NEXT_PUBLIC_SITE_URL: siteUrl, NEXT_PUBLIC_EVENTS_URL: eventsUrl },
  // Static HTML export without VERCEL (output goes to ./out). On Vercel the pages are static
  // too, but Next runs as a server so that the events endpoint can work.
  // Cache Components and Partial Prefetching are not supported with static export.
  output: vercel ? undefined : "export",
  // Files named *.vercel.ts are only built on Vercel (the events endpoint)
  pageExtensions: vercel ? ["vercel.ts", "tsx", "ts"] : ["tsx", "ts"],
  // GitHub Pages serves /events.html for both /events and /events.html,
  // so keeping trailingSlash off preserves the old site's URLs.
  trailingSlash: false,
  // Only on Vercel (a static export has no redirects): Vercel's own address for the site, which
  // would otherwise be a second copy for search engines to find; /index, a second address for the
  // home page; and pages that are gone (the weekly lunch, no longer on the site).
  ...(vercel
    ? {
        redirects: async () => [
          {
            source: "/:path*",
            has: [{ type: "host", value: "safe-ai-lausanne.vercel.app" }],
            destination: `${siteUrl}/:path*`,
            permanent: true,
          },
          { source: "/index", destination: "/", permanent: true },
          { source: "/lunch", destination: "/activities", permanent: true },
        ],
      }
    : {}),
  images: { unoptimized: true },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

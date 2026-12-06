import type { NextConfig } from "next";

// The site's address, for canonical URLs, the sitemap, link previews and the data for search
// engines. The same site is published twice: GitHub Pages serves lausanne.aisafety.ch, and Vercel
// (which sets VERCEL during its builds) serves www.sailausanne.ch. SITE_URL overrides both.
const siteUrl =
  process.env.SITE_URL ?? (process.env.VERCEL ? "https://www.sailausanne.ch" : "https://lausanne.aisafety.ch");

// The latest events, from Luma, which lets no other website read its calendar from a browser.
// On Vercel, src/app/api/events/route.vercel.ts fetches them and keeps them for ten minutes; the
// pages ask it for the latest list when they open, and the copy on GitHub Pages asks Vercel's.
const vercel = !!process.env.VERCEL;
const eventsUrl = process.env.EVENTS_URL ?? (vercel ? "/api/events" : "https://www.sailausanne.ch/api/events");

const nextConfig: NextConfig = {
  env: { NEXT_PUBLIC_SITE_URL: siteUrl, NEXT_PUBLIC_EVENTS_URL: eventsUrl },
  // Static HTML export for GitHub Pages (output goes to ./out). On Vercel the pages are static
  // too, but Next runs as a server so that the events endpoint can work.
  // Cache Components and Partial Prefetching are not supported with static export.
  output: vercel ? undefined : "export",
  // Files named *.vercel.ts are only built on Vercel (the events endpoint)
  pageExtensions: vercel ? ["vercel.ts", "tsx", "ts"] : ["tsx", "ts"],
  // GitHub Pages serves /events.html for both /events and /events.html,
  // so keeping trailingSlash off preserves the old site's URLs.
  trailingSlash: false,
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

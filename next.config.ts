import type { NextConfig } from "next";

// The site's address, for canonical URLs, the sitemap, link previews and the data for search
// engines. The same site is published twice: GitHub Pages serves lausanne.aisafety.ch, and Vercel
// (which sets VERCEL during its builds) serves www.sailausanne.ch. SITE_URL overrides both.
const siteUrl =
  process.env.SITE_URL ?? (process.env.VERCEL ? "https://www.sailausanne.ch" : "https://lausanne.aisafety.ch");

const nextConfig: NextConfig = {
  env: { NEXT_PUBLIC_SITE_URL: siteUrl },
  // Static HTML export for GitHub Pages (output goes to ./out).
  // Cache Components and Partial Prefetching are not supported with static export.
  output: "export",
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

import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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

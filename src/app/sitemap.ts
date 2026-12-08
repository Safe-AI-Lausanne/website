import type { MetadataRoute } from "next";
import { site } from "@/content/site";
import { legal } from "@/content/legal";

export const dynamic = "force-static";

// Every page search engines should find. Add new pages here; /kit (templates) stays out on purpose.
const pages = [
  "",
  "/activities",
  "/reading-group",
  "/ai-safety-series",
  "/meetups",
  "/lunch",
  "/events",
  "/projects",
  "/resources",
  "/about",
  "/contact",
  "/legal",
];

export default function sitemap(): MetadataRoute.Sitemap {
  return pages.map((path) => ({
    url: `${site.url}${path}`,
    // Only the legal page records when it last changed. The site rebuilds every day, so the
    // build date would mark every page as new each morning, and search engines then ignore it.
    ...(path === "/legal" ? { lastModified: legal.lastUpdated } : {}),
    changeFrequency: path === "/events" || path === "" ? "weekly" : "monthly",
    priority: path === "" ? 1 : 0.7,
  }));
}

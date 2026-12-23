import type { MetadataRoute } from "next";
import { site } from "@/content/site";

export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  return {
    // /kit (templates) is not blocked here: search engines must be able to read its "noindex" to
    // leave it out of their results (a page blocked here can still be listed, without its text).
    rules: { userAgent: "*", allow: "/" },
    sitemap: `${site.url}/sitemap.xml`,
  };
}

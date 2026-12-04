"use client";

import { site } from "@/content/site";
import { useTheme } from "./ThemeToggle";

/** The Luma calendar embed, in the site's current theme (Luma reads it from the "lt" parameter). */
export default function LumaFrame({ height }: { height: number }) {
  const dark = useTheme() === "dark";
  return (
    <iframe
      src={dark ? site.links.lumaEmbed.replace("lt=light", "lt=dark") : site.links.lumaEmbed}
      title="Upcoming Safe AI Lausanne events on Luma"
      width="100%"
      height={height}
      loading="lazy"
      allowFullScreen
      className="block w-full border-0"
    />
  );
}

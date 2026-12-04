"use client";

import { useEffect, useId, useSyncExternalStore, type MouseEvent } from "react";
import { THEME_KEY, type Theme } from "@/lib/theme";

/* ---------- The current theme, read from <html data-theme> ---------- */

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}
const read = (): Theme => (document.documentElement.dataset.theme === "dark" ? "dark" : "light");

/** The current theme in the browser; null while rendering on the server. */
export function useTheme(): Theme | null {
  return useSyncExternalStore(subscribe, read, () => null);
}

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Switch theme. With a click position, the new theme opens as a circle from that point. */
function setTheme(next: Theme, from?: { x: number; y: number }) {
  const apply = () => {
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {}
  };
  if (!from || !document.startViewTransition || reducedMotion()) return apply();

  const { x, y } = from;
  const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  document.startViewTransition(apply).ready.then(() => {
    document.documentElement.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
      { duration: 750, easing: "cubic-bezier(0.65, 0, 0.35, 1)", pseudoElement: "::view-transition-new(root)" },
    );
  });
}

/**
 * A sun that turns into a moon: the disc grows, a second disc slides in to cut the crescent,
 * and the rays spin away.
 */
export default function ThemeToggle({ className = "" }: { className?: string }) {
  const theme = useTheme();
  const mask = useId();

  // Without a saved choice, follow the system setting when it changes.
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      let saved: string | null = null;
      try {
        saved = localStorage.getItem(THEME_KEY);
      } catch {}
      if (!saved) document.documentElement.dataset.theme = mq.matches ? "dark" : "light";
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const next: Theme = theme === "dark" ? "light" : "dark";
  const onClick = (e: MouseEvent<HTMLButtonElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    setTheme(next, { x: box.left + box.width / 2, y: box.top + box.height / 2 });
  };

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={theme ? `Switch to ${next} theme` : "Switch theme"}
      title={theme ? `Switch to ${next} theme` : undefined}
      className={`group relative grid size-10 place-items-center text-ink transition-colors hover:text-sail-ink ${className}`}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" className="size-[22px] overflow-visible">
        <mask id={mask}>
          <rect x="-4" y="-4" width="32" height="32" fill="#fff" />
          <circle
            cx="17.5"
            cy="7"
            r="7"
            fill="#000"
            className="translate-x-[12px] -translate-y-[12px] transition-transform duration-700 ease-[cubic-bezier(0.65,0,0.35,1)] dark:translate-x-0 dark:translate-y-0"
          />
        </mask>
        <circle
          cx="12"
          cy="12"
          r="8.5"
          fill="currentColor"
          mask={`url(#${mask})`}
          className="origin-center scale-[0.52] transition-transform duration-700 ease-[cubic-bezier(0.65,0,0.35,1)] [transform-box:fill-box] dark:scale-100"
        />
        <g
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          className="origin-center transition-[rotate,scale,opacity] duration-700 ease-[cubic-bezier(0.65,0,0.35,1)] [transform-box:view-box] group-hover:rotate-45 dark:scale-50 dark:rotate-90 dark:opacity-0"
        >
          {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
            <line key={a} x1="12" y1="1.5" x2="12" y2="4" transform={`rotate(${a} 12 12)`} />
          ))}
        </g>
      </svg>
    </button>
  );
}

"use client";

import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef } from "react";

const SELECTOR = "[data-reveal], [data-inview]";

/**
 * Site-wide motion, mounted once in the layout:
 * - every new page opens at the top (back/forward keeps the browser's position, #anchors are respected);
 * - elements marked `data-reveal` fade up, and lines inside `data-inview` draw in, as they scroll into view.
 * Nothing is hidden without JavaScript or when the visitor prefers reduced motion.
 */
export default function Motion() {
  const pathname = usePathname();
  const firstRender = useRef(true);
  const backOrForward = useRef(false);

  useEffect(() => {
    const onPop = () => (backOrForward.current = true);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useLayoutEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    if (backOrForward.current) {
      backOrForward.current = false;
      return;
    }
    if (window.location.hash) return;
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [pathname]);

  useEffect(() => {
    const root = document.documentElement;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const show = (el: Element) => el.classList.add("is-in");

    if (reduce || !("IntersectionObserver" in window)) {
      document.querySelectorAll(SELECTOR).forEach(show);
      return;
    }

    // On first load, what is already on screen stays as it is (no flash); the rest animates in.
    if (!root.classList.contains("motion")) {
      const vh = window.innerHeight;
      document.querySelectorAll(SELECTOR).forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.top < vh && r.bottom > 0) show(el);
      });
      root.classList.add("motion");
    }

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            show(entry.target);
            io.unobserve(entry.target);
          }
        }
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    const seen = new WeakSet<Element>();
    const scan = () =>
      document.querySelectorAll(`:is(${SELECTOR}):not(.is-in)`).forEach((el) => {
        if (seen.has(el)) return;
        seen.add(el);
        io.observe(el);
      });
    scan();

    // Pick up content that renders later (e.g. the event lists after the upcoming/past split).
    const mo = new MutationObserver(scan);
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
      io.disconnect();
      mo.disconnect();
    };
  }, [pathname]);

  return null;
}

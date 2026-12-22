"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { site } from "@/content/site";
import { isCurrent, mainNav, navCta, type MenuItem } from "@/lib/nav";
import ThemeToggle from "./ThemeToggle";

export default function Header() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  // A drop-down stays shut after a click in it (or Escape), until the pointer leaves it or the keyboard
  // focus comes back into it from elsewhere
  const [shut, setShut] = useState(false);
  const headerRef = useRef<HTMLElement>(null);

  // A lighter, translucent bar once the page is scrolled.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Close the mobile menu on Escape, outside click or when widening to desktop.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onClick = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) setOpen(false);
    };
    const mq = window.matchMedia("(min-width: 1024px)");
    const onMq = () => mq.matches && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.addEventListener("click", onClick);
    mq.addEventListener("change", onMq);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("click", onClick);
      mq.removeEventListener("change", onMq);
    };
  }, [open]);

  const isActive = (href: string) => isCurrent({ href, label: "" }, pathname);
  const closeMenu = () => {
    (document.activeElement as HTMLElement | null)?.blur();
    setShut(true);
  };

  // The mobile menu: every item, with the drop-downs' items (but the overview, which is their
  // parent) indented under theirs. The call to action comes first, as a button.
  const mobileItems: (MenuItem & { sub?: boolean })[] = mainNav.flatMap((item) => [
    item,
    ...(item.children ?? []).filter((c) => c.href !== item.href).map((c) => ({ ...c, sub: true })),
  ]);

  // The links are as tall as the bar, so their keyboard focus ring is drawn around the label
  // (around the whole link it ran off the top of the screen, and the open drop-down covered it).
  const focusRing =
    "focus-visible:outline-none focus-visible:after:absolute focus-visible:after:-inset-x-2 focus-visible:after:inset-y-4 focus-visible:after:outline-2 focus-visible:after:outline-solid focus-visible:after:outline-sail-ink";

  const underline = (on: boolean) => (
    <span
      aria-hidden="true"
      className={`absolute inset-x-0 bottom-[22px] h-[2px] origin-left bg-sail transition-transform duration-500 ease-[cubic-bezier(0.2,0.75,0.2,1)] lg:bottom-[24px] ${
        on ? "scale-x-100" : "scale-x-0 group-hover:scale-x-100"
      }`}
    />
  );

  return (
    <header
      ref={headerRef}
      className={`sticky top-0 z-50 border-b transition-[background-color,border-color,box-shadow] duration-300 ${
        scrolled || open
          ? "border-rule bg-paper/[0.97] shadow-[0_1px_18px_rgba(0,0,0,0.05)] backdrop-blur-md"
          : "border-transparent bg-paper"
      }`}
    >
      <div className="wrap flex h-16 items-center justify-between gap-6 lg:h-[72px]">
        <Link href="/" className="group flex items-center gap-3" onClick={() => setOpen(false)}>
          {/* eslint-disable-next-line @next/next/no-img-element -- static export */}
          <img
            src="/logo.png"
            alt=""
            width={40}
            height={40}
            className="size-10 transition-transform duration-500 ease-[cubic-bezier(0.3,1.6,0.5,1)] group-hover:scale-110"
          />
          <span className="leading-tight">
            <span className="block text-[15.5px] font-semibold">{site.name}</span>
            <span className="block text-[12.5px] text-ink-2">AI safety in Lausanne</span>
          </span>
        </Link>

        <div className="flex h-full items-center gap-1 lg:gap-3">
          <nav aria-label="Main" className="hidden h-full items-stretch gap-7 lg:flex">
            {mainNav.map((item) =>
              item.children ? (
                <div
                  key={item.href}
                  className="group/menu relative flex"
                  onMouseLeave={() => setShut(false)}
                  onFocus={(e) => {
                    // Tabbing back to it opens it again (a keyboard never leaves it as a pointer does)
                    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setShut(false);
                  }}
                  onKeyDown={(e) => {
                    if (e.key !== "Escape") return;
                    // Close it and put the focus back on its link, not on the page
                    setShut(true);
                    e.currentTarget.querySelector<HTMLElement>("a")?.focus();
                  }}
                >
                  <Link
                    href={item.href}
                    aria-current={pathname === item.href ? "page" : undefined}
                    className={`group relative flex items-center gap-1.5 text-[15px] transition-colors hover:text-sail-ink ${focusRing} ${
                      isCurrent(item, pathname) ? "text-sail-ink" : ""
                    }`}
                    onClick={closeMenu}
                  >
                    {item.label}
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 10 6"
                      className="mt-px size-2.5 transition-transform duration-300 group-hover/menu:rotate-180"
                    >
                      <path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" />
                    </svg>
                    {underline(isCurrent(item, pathname))}
                  </Link>
                  <div
                    className={`absolute top-full left-1/2 -translate-x-1/2 transition-[opacity,translate,visibility] duration-300 ${
                      shut
                        ? "invisible translate-y-1 opacity-0"
                        : "invisible translate-y-1 opacity-0 group-focus-within/menu:visible group-focus-within/menu:translate-y-0 group-focus-within/menu:opacity-100 group-hover/menu:visible group-hover/menu:translate-y-0 group-hover/menu:opacity-100"
                    }`}
                  >
                    <ul className="w-[19.5rem] border border-rule bg-paper p-2 shadow-[0_14px_36px_rgba(0,0,0,0.1)]">
                      {item.children.map((c) => (
                        <li key={c.href}>
                          <Link
                            href={c.href}
                            aria-current={isActive(c.href) ? "page" : undefined}
                            className="group/item block px-4 py-3 transition-colors duration-200 hover:bg-mist focus-visible:bg-mist"
                            onClick={closeMenu}
                          >
                            <span
                              className={`block text-[15px] font-medium transition-colors group-hover/item:text-sail-ink ${
                                isActive(c.href) ? "text-sail-ink" : ""
                              }`}
                            >
                              {c.label}
                            </span>
                            {c.note && <span className="mt-0.5 block text-[13.5px] text-ink-2">{c.note}</span>}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              ) : (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive(item.href) ? "page" : undefined}
                  className={`group relative flex items-center text-[15px] transition-colors hover:text-sail-ink ${focusRing} ${
                    isActive(item.href) ? "text-sail-ink" : ""
                  }`}
                >
                  {item.label}
                  {underline(isActive(item.href))}
                </Link>
              ),
            )}
            <Link
              href={navCta.href}
              aria-current={isActive(navCta.href) ? "page" : undefined}
              className="btn btn-primary btn-sm my-auto ml-2"
            >
              {navCta.label}{" "}
              <span aria-hidden="true" className="arrow">
                →
              </span>
            </Link>
          </nav>

          <ThemeToggle className="lg:-mr-2" />

          <button
            type="button"
            className="relative -mr-2 size-11 lg:hidden"
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((v) => !v)}
          >
            <span
              className={`absolute left-[11px] block h-[2px] w-[22px] bg-ink transition-all duration-300 ${
                open ? "top-[21px] rotate-45" : "top-[16px]"
              }`}
            />
            <span
              className={`absolute left-[11px] block h-[2px] w-[22px] bg-ink transition-all duration-300 ${
                open ? "top-[21px] -rotate-45" : "top-[26px]"
              }`}
            />
          </button>
        </div>
      </div>

      <nav
        id="mobile-menu"
        aria-label="Main"
        className={`grid border-t border-rule transition-[grid-template-rows,opacity,visibility] duration-500 ease-[cubic-bezier(0.2,0.75,0.2,1)] lg:hidden ${
          open ? "grid-rows-[1fr] opacity-100" : "invisible grid-rows-[0fr] border-transparent opacity-0"
        }`}
      >
        {/* Open, it is at most a screen tall under the bar and scrolls, so that every item can be
            reached on a short screen (a small phone, or a phone held sideways) */}
        <div
          className={`min-h-0 ${open ? "max-h-[calc(100dvh-4rem-2px)] overflow-y-auto overscroll-contain" : "overflow-hidden"}`}
        >
          <div
            className={`wrap pt-4 transition-[opacity,translate] duration-500 ${open ? "translate-y-0 opacity-100" : "-translate-y-2 opacity-0"}`}
            style={{ transitionDelay: open ? "40ms" : "0ms" }}
          >
            <Link
              href={navCta.href}
              onClick={() => setOpen(false)}
              aria-current={isActive(navCta.href) ? "page" : undefined}
              className="btn btn-primary w-full justify-between"
            >
              {navCta.label}{" "}
              <span aria-hidden="true" className="arrow">
                →
              </span>
            </Link>
          </div>
          <ul className="wrap pt-2 pb-6">
            {mobileItems.map((item, i) => (
              <li
                key={item.href}
                className={`transition-[opacity,translate] duration-500 ${open ? "translate-y-0 opacity-100" : "-translate-y-2 opacity-0"}`}
                style={{ transitionDelay: open ? `${80 + i * 40}ms` : "0ms" }}
              >
                <Link
                  href={item.href}
                  onClick={() => setOpen(false)}
                  aria-current={isActive(item.href) ? "page" : undefined}
                  className={`flex items-center justify-between gap-4 border-b border-rule ${
                    item.sub ? "py-3 pl-5 text-[17px]" : "py-4 font-display text-[22px] font-medium"
                  } ${isActive(item.href) ? "text-sail-ink" : ""}`}
                >
                  <span>
                    {item.label}
                    {item.sub && item.note && <span className="mt-0.5 block text-[13.5px] text-ink-2">{item.note}</span>}
                  </span>
                  <span aria-hidden="true" className="text-[18px] text-ink-2">
                    →
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </nav>
    </header>
  );
}

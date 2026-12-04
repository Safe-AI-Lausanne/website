"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { nav, navCta, site } from "@/content/site";
import ThemeToggle from "./ThemeToggle";

export default function Header() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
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

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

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
            {nav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive(item.href) ? "page" : undefined}
                className="group relative flex items-center text-[15px] transition-colors hover:text-sail-ink"
              >
                {item.label}
                <span
                  aria-hidden="true"
                  className={`absolute inset-x-0 bottom-[22px] h-[2px] origin-left bg-sail transition-transform duration-500 ease-[cubic-bezier(0.2,0.75,0.2,1)] lg:bottom-[24px] ${
                    isActive(item.href) ? "scale-x-100" : "scale-x-0 group-hover:scale-x-100"
                  }`}
                />
              </Link>
            ))}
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
        <div className="min-h-0 overflow-hidden">
          <ul className="wrap pt-2 pb-6">
            {[...nav, navCta].map((item, i) => (
              <li
                key={item.href}
                className={`transition-[opacity,translate] duration-500 ${open ? "translate-y-0 opacity-100" : "-translate-y-2 opacity-0"}`}
                style={{ transitionDelay: open ? `${80 + i * 45}ms` : "0ms" }}
              >
                <Link
                  href={item.href}
                  onClick={() => setOpen(false)}
                  aria-current={isActive(item.href) ? "page" : undefined}
                  className={`flex items-center justify-between border-b border-rule py-4 font-display text-[22px] font-medium ${
                    isActive(item.href) || item === navCta ? "text-sail-ink" : ""
                  }`}
                >
                  {item.label}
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

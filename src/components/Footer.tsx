import Link from "next/link";
import { nav, site } from "@/content/site";

/*
 * A short footer: the name and the main pages on one line, then contact and the legal notice.
 * Who funds us is on the home page; that SAIL is a commission of EA Lausanne is in the legal notice.
 */

const pages = [...nav, { href: "/contact", label: "Contact" }];

const ext = { target: "_blank", rel: "noopener noreferrer" } as const;
const linkCls = "transition-colors hover:text-sail-ink";

export default function Footer() {
  return (
    <footer className="mt-10 border-t border-rule bg-mist">
      <div className="wrap flex flex-col gap-6 py-10 lg:flex-row lg:items-center lg:justify-between">
        <Link href="/" className="group inline-flex items-center gap-3 self-start lg:self-auto">
          {/* eslint-disable-next-line @next/next/no-img-element -- static export */}
          <img
            src="/logo.png"
            alt=""
            width={40}
            height={40}
            className="size-10 transition-transform duration-500 group-hover:-rotate-3"
          />
          <span className="font-display text-[17px] font-semibold">{site.name}</span>
        </Link>
        <nav aria-label="Footer">
          <ul className="flex flex-wrap gap-x-6 gap-y-1 text-[15px] [&_a]:inline-block [&_a]:py-1.5">
            {pages.map((p) => (
              <li key={p.href}>
                <Link href={p.href} className={linkCls}>
                  {p.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <div className="wrap">
        <div className="flex flex-col gap-3 border-t border-rule py-6 text-[13.5px] text-ink-2 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} {site.name} ·{" "}
            <a href={`mailto:${site.email}`} className={`${linkCls} [overflow-wrap:anywhere]`}>
              {site.email}
            </a>
          </p>
          <ul className="flex flex-wrap gap-x-5 gap-y-2">
            <li>
              <a href={site.links.linkedin} className={linkCls} {...ext}>
                LinkedIn
              </a>
            </li>
            <li>
              <a href={site.links.luma} className={linkCls} {...ext}>
                Luma
              </a>
            </li>
            <li>
              <Link href="/legal" className={linkCls}>
                Legal notice
              </Link>
            </li>
            <li>
              <Link href="/legal#privacy" className={linkCls}>
                Privacy
              </Link>
            </li>
          </ul>
        </div>
      </div>
    </footer>
  );
}

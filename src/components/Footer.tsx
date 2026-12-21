import Link from "next/link";
import { site, telegramCta, volunteerCall } from "@/content/site";

/*
 * The footer: the name and what SAIL is, then three short columns of links, then the copyright and
 * the legal notice. Who funds us is on the home page; that SAIL is a commission of EA Lausanne is in
 * the legal notice.
 */

type FooterLink = { href: string; label: string };

const columns: { title: string; links: FooterLink[] }[] = [
  {
    title: "Take part",
    links: [
      { href: "/events", label: "Events" },
      { href: "/reading-group", label: "Reading group" },
      { href: "/ai-safety-series", label: "AI Safety Series" },
      { href: "/meetups", label: "Meetups" },
    ],
  },
  {
    title: "Get involved",
    links: [
      { href: site.links.telegram, label: telegramCta },
      ...(volunteerCall
        ? [{ href: volunteerCall.formUrl, label: "Volunteer" }]
        : []),
      { href: site.links.speakerForm, label: "Give a talk" },
      { href: "/contact", label: "Contact" },
    ],
  },
  {
    title: "SAIL",
    links: [
      { href: "/about", label: "About" },
      { href: "/projects", label: "Research" },
      { href: "/resources", label: "Resources" },
      { href: site.links.linkedin, label: "LinkedIn" },
    ],
  },
];

const ext = { target: "_blank", rel: "noopener noreferrer" } as const;
const linkCls = "transition-colors hover:text-sail-ink";

function FooterLinkItem({ href, label }: FooterLink) {
  if (href.startsWith("http"))
    return (
      <a href={href} className={linkCls} {...ext}>
        {label}
      </a>
    );
  return (
    <Link href={href} className={linkCls}>
      {label}
    </Link>
  );
}

export default function Footer() {
  return (
    <footer className="mt-10 border-t border-rule bg-mist">
      <div className="wrap grid grid-cols-2 gap-x-6 gap-y-10 pt-14 pb-12 sm:grid-cols-3 lg:grid-cols-12 lg:gap-6">
        <div className="col-span-2 sm:col-span-3 lg:col-span-6">
          <Link href="/" className="group inline-flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element -- static export */}
            <img
              src="/logo.png"
              alt=""
              width={56}
              height={56}
              className="size-14 transition-transform duration-500 group-hover:-rotate-3"
            />
            <span className="font-display text-[19px] font-semibold">
              {site.name}
            </span>
          </Link>
          <p className="mt-5 max-w-sm text-[15px] text-ink-2">
            SAIL (Safe AI Lausanne) is an AI safety community in Lausanne,
            Switzerland, working to make advanced AI safe through reading,
            research and events.
          </p>
        </div>

        {columns.map((c) => (
          <div key={c.title} className="lg:col-span-2">
            <p className="label">{c.title}</p>
            <ul className="mt-4 space-y-1 text-[15px] [&_a]:inline-block [&_a]:py-1">
              {c.links.map((l) => (
                <li key={l.href}>
                  <FooterLinkItem {...l} />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="wrap">
        <div className="flex flex-col gap-3 border-t border-rule py-6 text-[13.5px] text-ink-2 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} {site.name} ·{" "}
            <a
              href={`mailto:${site.email}`}
              className={`${linkCls} [overflow-wrap:anywhere]`}
            >
              {site.email}
            </a>
          </p>
          <ul className="flex flex-wrap gap-x-6 gap-y-2">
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

import Link from "next/link";
import type { ReactNode } from "react";
import { Checker, SmartLink } from "@/components/blocks";
import { funders, home, site, volunteerCall } from "@/content/site";

/*
 * The footer: the name, what SAIL is and its channels (icons), then three short columns of links and
 * where we meet and who funds us, then the copyright and the legal notice. The red mark on its top
 * rule is the one every section of the site starts with.
 */

type FooterLink = { href: string; label: string };

const activityLinks: FooterLink[] = [
  { href: "/activities", label: "All activities" },
  { href: "/reading-group", label: "Reading group" },
  { href: "/ai-safety-series", label: "AI Safety Series" },
  { href: "/meetups", label: "Meetups" },
  { href: "/events", label: "Events" },
];

// The rest of the site, so every page is one click away from the footer
const sailLinks: FooterLink[] = [
  { href: "/about", label: "About" },
  { href: "/projects", label: "Research" },
  { href: "/resources", label: "Resources" },
];

const getInvolved: FooterLink[] = [
  { href: site.links.telegram, label: "Telegram group" },
  ...(volunteerCall
    ? [{ href: volunteerCall.formUrl, label: "Volunteer" }]
    : []),
  { href: site.links.speakerForm, label: "Give a talk" },
  // The contact details, at the end of the Get involved page
  { href: "/contact#contact", label: "Contact" },
];

const stroke = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.5,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

/** SAIL's channels, as icons under the description */
const channels: { href: string; label: string; icon: ReactNode }[] = [
  {
    href: site.links.linkedin,
    label: "SAIL on LinkedIn",
    icon: (
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="size-4"
        fill="currentColor"
      >
        <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
      </svg>
    ),
  },
  {
    href: site.links.telegram,
    label: "The SAIL Telegram group",
    icon: (
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="size-[18px]"
        {...stroke}
      >
        <path d="M21.5 3 2.5 10.4l6.6 2.6L19 6.2l-7.5 8.3 7.2 6.3z" />
        <path d="m9.1 13 .9 6.5 2.4-3.2" />
      </svg>
    ),
  },
  {
    href: site.links.luma,
    label: "SAIL events on Luma",
    icon: (
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="size-[18px]"
        {...stroke}
      >
        <path d="M3.5 5.5h17v15h-17zM3.5 10h17M8 3v4.5M16 3v4.5" />
      </svg>
    ),
  },
  {
    href: `mailto:${site.email}`,
    label: `Email us: ${site.email}`,
    icon: (
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="size-[18px]"
        {...stroke}
      >
        <path d="M3 5.5h18v13H3z" />
        <path d="m3.5 6.5 8.5 6.5 8.5-6.5" />
      </svg>
    ),
  },
];

const ext = { target: "_blank", rel: "noopener noreferrer" } as const;
const linkCls = "transition-colors hover:text-sail-ink";

function FooterLinkItem({ href, label }: FooterLink) {
  return (
    <SmartLink href={href} className={linkCls}>
      {label}
    </SmartLink>
  );
}

function Column({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <p className="label">{title}</p>
      {/* On touch screens each link is 40px tall, with no gap between them */}
      <ul className="mt-4 space-y-1 text-[15px] [&_a]:inline-block [&_a]:py-1 pointer-coarse:space-y-0 pointer-coarse:[&_a]:py-2">
        {children}
      </ul>
    </div>
  );
}

export default function Footer() {
  return (
    <footer className="mt-10 border-t border-rule bg-mist">
      <div className="wrap">
        {/* The site's section mark, on the footer's top rule */}
        <div aria-hidden="true" className="relative">
          <span className="absolute -top-[2px] left-[14px] h-[3px] w-12 bg-sail" />
          <Checker className="absolute -top-[6px] left-0" />
        </div>

        <div className="grid grid-cols-2 gap-x-6 gap-y-10 pt-14 pb-12 sm:grid-cols-3 lg:grid-cols-12 lg:gap-6">
          <div className="col-span-2 sm:col-span-3 lg:col-span-4">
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
            <ul className="mt-6 flex flex-wrap gap-2">
              {channels.map((c) => (
                <li key={c.href}>
                  <SmartLink
                    href={c.href}
                    aria-label={c.label}
                    title={c.label}
                    className="grid size-11 place-items-center border border-rule bg-paper text-ink-2 transition-colors duration-300 hover:border-ink hover:text-sail-ink"
                  >
                    {c.icon}
                  </SmartLink>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-2">
            <Column title="Activities">
              {activityLinks.map((item) => (
                <li key={item.href}>
                  <FooterLinkItem {...item} />
                </li>
              ))}
            </Column>
          </div>

          <div className="lg:col-span-2">
            <Column title="SAIL">
              {sailLinks.map((item) => (
                <li key={item.href}>
                  <FooterLinkItem {...item} />
                </li>
              ))}
            </Column>
          </div>

          <div className="lg:col-span-2">
            <Column title="Get involved">
              {getInvolved.map((item) => (
                <li key={item.href}>
                  <FooterLinkItem {...item} />
                </li>
              ))}
            </Column>
          </div>

          {/* On tablets (sm to lg) a row of its own under the links: "Where we meet" and "Funded
              by" side by side, lined up with the columns above (not stacked in the first) */}
          <div className="sm:col-span-3 sm:grid sm:grid-cols-3 sm:gap-x-6 lg:col-span-2 lg:block">
            <Column title="Where we meet">
              <li>
                <a
                  href={home.url}
                  className={`font-semibold ${linkCls}`}
                  {...ext}
                >
                  {home.name}
                </a>
                , Lausanne
              </li>
            </Column>
            <div className="mt-8 sm:mt-0 lg:mt-8">
              <Column title="Funded by">
                {funders.map((f) => (
                  <li key={f.name}>
                    <a
                      href={f.url}
                      className={`font-semibold ${linkCls}`}
                      {...ext}
                    >
                      {f.name}
                    </a>
                    {f.note && <span className="text-ink-2"> ({f.note})</span>}
                  </li>
                ))}
              </Column>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-rule py-6 text-[13.5px] text-ink-2 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} {site.name}
          </p>
          {/* On touch screens the padding makes each link about 40px tall
              without moving the text */}
          <ul className="flex flex-wrap gap-x-6 gap-y-2">
            <li>
              <Link
                href="/legal"
                className={`${linkCls} pointer-coarse:py-3`}
              >
                Legal notice
              </Link>
            </li>
            <li>
              <Link
                href="/legal#privacy"
                className={`${linkCls} pointer-coarse:py-3`}
              >
                Privacy
              </Link>
            </li>
          </ul>
        </div>
      </div>
    </footer>
  );
}

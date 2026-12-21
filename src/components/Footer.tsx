import Link from "next/link";
import { activities } from "@/content/activities";
import { funders, home, site, telegramCta, volunteerCall } from "@/content/site";

type FooterLink = { href: string; label: string };

const takePart: FooterLink[] = [
  { href: "/events", label: "Events" },
  ...activities.map((a) => ({ href: a.href, label: a.name })),
  { href: "/activities", label: "All activities" },
];

const getInvolved: FooterLink[] = [
  { href: site.links.telegram, label: telegramCta },
  ...(volunteerCall ? [{ href: volunteerCall.formUrl, label: "Volunteer" }] : []),
  { href: site.links.speakerForm, label: "Give a talk" },
  { href: "/contact#organisations", label: "For organisations" },
  { href: "/contact#faq", label: "Questions (FAQ)" },
];

const about: FooterLink[] = [
  { href: "/about", label: "About SAIL" },
  { href: "/projects", label: "Research" },
  { href: "/resources", label: "Resources" },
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

function Column({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="label">{title}</p>
      <ul className="mt-4 space-y-1 text-[15px] [&_a]:inline-block [&_a]:py-1">{children}</ul>
    </div>
  );
}

export default function Footer() {
  return (
    <footer className="mt-10 border-t border-rule bg-mist">
      <div className="wrap grid grid-cols-2 gap-x-6 gap-y-10 pt-14 pb-12 lg:grid-cols-12 lg:gap-6">
        <div className="col-span-2 lg:col-span-3">
          <Link href="/" className="group inline-flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element -- static export */}
            <img
              src="/logo.png"
              alt=""
              width={56}
              height={56}
              className="size-14 transition-transform duration-500 group-hover:-rotate-3"
            />
            <span className="font-display text-[19px] font-semibold">{site.name}</span>
          </Link>
          <p className="mt-5 max-w-sm text-[15px] text-ink-2">
            SAIL (Safe AI Lausanne) is an AI safety community in Lausanne, Switzerland, working to make advanced AI safe
            through reading, research and events.
          </p>
        </div>

        <div className="lg:col-span-2">
          <Column title="Take part">
            {takePart.map((item) => (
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

        <div className="lg:col-span-2">
          <Column title="SAIL">
            {about.map((item) => (
              <li key={item.href}>
                <FooterLinkItem {...item} />
              </li>
            ))}
            <li>
              <a href={`mailto:${site.email}`} className={`${linkCls} [overflow-wrap:anywhere]`}>
                {site.email}
              </a>
            </li>
            <li>
              <a href={site.links.luma} className={linkCls} {...ext}>
                Events on Luma
              </a>
            </li>
            <li>
              <a href={site.links.linkedin} className={linkCls} {...ext}>
                LinkedIn
              </a>
            </li>
          </Column>
        </div>

        <div className="lg:col-span-3">
          <Column title="Where we meet">
            <li>
              <a href={home.url} className={`font-semibold ${linkCls}`} {...ext}>
                {home.name}
              </a>
              , Lausanne
            </li>
          </Column>
          <div className="mt-8">
            <Column title="Funded by">
              {funders.map((f) => (
                <li key={f.name}>
                  <a href={f.url} className={`font-semibold ${linkCls}`} {...ext}>
                    {f.name}
                  </a>
                  {f.note && <span className="text-ink-2"> ({f.note})</span>}
                </li>
              ))}
            </Column>
          </div>
        </div>
      </div>

      <div className="wrap">
        <div className="flex flex-col gap-3 border-t border-rule py-6 text-[13.5px] text-ink-2 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} {site.name} · A commission of{" "}
            <a href={site.links.eaLausanne} className="underline underline-offset-4 hover:text-sail-ink" {...ext}>
              Effective Altruism Lausanne
            </a>
          </p>
          <ul className="flex flex-wrap gap-x-6 gap-y-2">
            <li>
              <Link href="/legal" className="hover:text-sail-ink">
                Legal notice
              </Link>
            </li>
            <li>
              <Link href="/legal#privacy" className="hover:text-sail-ink">
                Privacy
              </Link>
            </li>
            <li>
              <a href="#main" className="hover:text-sail-ink">
                Back to top ↑
              </a>
            </li>
          </ul>
        </div>
      </div>
    </footer>
  );
}

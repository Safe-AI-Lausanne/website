import Link from "next/link";
import { funders, home, site } from "@/content/site";
import { mainNav, navCta } from "@/lib/nav";

// Every page but Home, the activities under Activities ("All events" as "Events")
const footerPages = [
  ...mainNav
    .filter((item) => item.href !== "/")
    .flatMap((item) => [item, ...(item.children ?? []).map((c) => (c.href === "/events" ? { ...c, label: "Events" } : c))]),
  navCta,
];

const ext = { target: "_blank", rel: "noopener noreferrer" } as const;
const linkCls = "transition-colors hover:text-sail-ink";

function Column({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="label">{title}</p>
      <ul className="mt-4 space-y-2 text-[15px]">{children}</ul>
    </div>
  );
}

export default function Footer() {
  return (
    <footer className="mt-10 border-t border-rule bg-mist">
      <div className="wrap grid gap-10 pt-14 pb-12 sm:grid-cols-2 lg:grid-cols-12 lg:gap-6">
        <div className="sm:col-span-2 lg:col-span-4">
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
          <Column title="Pages">
            {footerPages.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className={linkCls}>
                  {item.label}
                </Link>
              </li>
            ))}
          </Column>
        </div>

        <div className="lg:col-span-3">
          <Column title="Contact">
            <li>
              <a href={`mailto:${site.email}`} className={linkCls}>
                {site.email}
              </a>
            </li>
            <li>
              <a href={site.links.telegram} className={linkCls} {...ext}>
                Telegram group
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

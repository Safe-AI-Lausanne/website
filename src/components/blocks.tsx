import Link from "next/link";
import { Fragment, type CSSProperties, type ReactNode } from "react";
import type { Partner } from "@/content/people";
import { sailMembers } from "@/content/projects";
import { breadcrumbJsonLd } from "@/lib/seo";
import { site } from "@/content/site";
import HeroModel from "./HeroModel";
import JsonLd from "./JsonLd";

/** Inline CSS custom properties, e.g. vars({ "--d": 2 }) for a reveal delay. */
const vars = (v: Record<string, string | number>) => v as CSSProperties;
const pad = (n: number) => String(n).padStart(2, "0");

/* ---------- Links and buttons ---------- */

export const isExternal = (href: string) => /^(https?:|mailto:|webcal:)/.test(href);

/**
 * Other websites open in a new tab. SAIL's own (forms.sailausanne.ch) open in the same one, so the
 * browser's Back button returns to the page the visitor came from.
 */
export const opensNewTab = (href: string) =>
  href.startsWith("http") && !/^https:\/\/([a-z0-9-]+\.)*sailausanne\.ch(\/|$)/.test(href);

/**
 * Internal links use Next's Link; external ones open in a new tab (mailto/webcal and SAIL's own sites
 * don't), and say so to screen readers. A link to a place on the same page (#…) is a plain link, so the
 * keyboard focus moves there with the page.
 */
export function SmartLink({
  href,
  className,
  children,
  ...rest
}: { href: string; className?: string; children: ReactNode } & Omit<
  React.AnchorHTMLAttributes<HTMLAnchorElement>,
  "href"
>) {
  if (href.startsWith("#")) {
    return (
      <a href={href} className={className} {...rest}>
        {children}
      </a>
    );
  }
  if (isExternal(href)) {
    const newTab = opensNewTab(href);
    return (
      <a
        href={href}
        className={className}
        {...(newTab ? { target: "_blank", rel: "noopener noreferrer" } : {})}
        {...rest}
      >
        {children}
        {newTab && <span className="sr-only"> (opens in a new tab)</span>}
      </a>
    );
  }
  return (
    <Link href={href} className={className} {...rest}>
      {children}
    </Link>
  );
}

/**
 * An envelope for email links, drawn like the footer's icons. (The ✉ character came from a
 * fallback font: smaller than the arrows beside it, and different on every system.)
 */
function Envelope() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="block size-[1em]"
    >
      <path d="M3 5.5h18v13H3z" />
      <path d="m3.5 6.5 8.5 6.5 8.5-6.5" />
    </svg>
  );
}

/** The mark after a link: ↗ if it leaves the site, an envelope for email, → otherwise. */
const linkMark = (href: string): ReactNode =>
  href.startsWith("http") ? "↗" : href.startsWith("mailto:") ? <Envelope /> : "→";

/** → for internal links, ↗ for links that leave the site, an envelope for email. */
export function Arrow({ href }: { href: string }) {
  return (
    <span aria-hidden="true" className="arrow">
      {linkMark(href)}
    </span>
  );
}

/**
 * Buttons: `primary` (red, one per screen), `outline` (fills with ink on hover),
 * or `text` (a text link with a red arrow).
 */
export function Button({
  href,
  children,
  variant = "primary",
  size = "md",
  className = "",
}: {
  href: string;
  children: ReactNode;
  variant?: "primary" | "outline" | "text";
  size?: "sm" | "md";
  className?: string;
}) {
  if (variant === "text") {
    return (
      <SmartLink href={href} className={`text-action ${className}`}>
        {children} <Arrow href={href} />
      </SmartLink>
    );
  }
  return (
    <SmartLink href={href} className={`btn btn-${variant} ${size === "sm" ? "btn-sm" : ""} ${className}`}>
      {children} <Arrow href={href} />
    </SmartLink>
  );
}

/** The checkered mark from the logo's A. Use it where rules meet. */
export function Checker({ className = "", style }: { className?: string; style?: CSSProperties }) {
  return <span aria-hidden="true" className={`checker ${className}`} style={style} />;
}

export function Tag({ children }: { children: ReactNode }) {
  return <span className="tag">{children}</span>;
}

/** A headline whose words rise into place one after the other when the page opens. */
function RiseWords({ text }: { text: string }) {
  const words = text.split(" ");
  return (
    <>
      {words.map((w, i) => (
        <Fragment key={i}>
          <span className="rise-word">
            <span style={vars({ "--i": i })}>{w}</span>
          </span>
          {i < words.length - 1 && " "}
        </Fragment>
      ))}
    </>
  );
}

/** Delay (ms) for what follows a RiseWords headline. */
const afterWords = (text: string, extra = 0) => `${260 + text.split(" ").length * 55 + extra}ms`;

/* ---------- Page structure ---------- */

/**
 * A photo (800w and 1600w JPEGs, 5:4) in an offset red frame, with the section mark on its top edge
 * and the caption under the frame. The photo wipes up into place and settles; on hover it zooms in
 * a little and the frame closes in. Static for visitors who ask for reduced motion.
 */
export function FramedPhoto({
  photo,
  caption,
  sizes = "(min-width: 1024px) 50vw, 100vw",
}: {
  photo: { src: string; alt: string };
  caption?: ReactNode;
  sizes?: string;
}) {
  return (
    <figure className="framed">
      <div className="relative">
        <span aria-hidden="true" className="framed-back" />
        <div className="framed-photo">
          {/* eslint-disable-next-line @next/next/no-img-element -- static export */}
          <img
            src={`${photo.src}-1600.jpg`}
            srcSet={`${photo.src}-800.jpg 800w, ${photo.src}-1600.jpg 1600w`}
            sizes={sizes}
            width={1600}
            height={1280}
            alt={photo.alt}
            fetchPriority="high"
            decoding="async"
          />
        </div>
        <span aria-hidden="true" className="framed-mark absolute -top-[2px] left-[14px] h-[3px] w-12 bg-sail" />
        <Checker className="framed-mark absolute -top-[6px] left-0" />
      </div>
      {caption && (
        <figcaption className="framed-tag">
          <Checker className="shrink-0 scale-75" />
          <span>{caption}</span>
        </figcaption>
      )}
    </figure>
  );
}

/** Text page header: breadcrumb, a big headline that rises in, and a rule that draws across. */
export function PageHeader({
  crumb,
  path,
  title,
  lead,
  actions,
  media,
  rule = true,
}: {
  /** Page name shown in the breadcrumb */
  crumb: string;
  /** The page's address, e.g. "/events": also describes the breadcrumb to search engines */
  path?: string;
  title: string;
  lead?: ReactNode;
  actions?: ReactNode;
  /** A photo beside the headline on wide screens (under it on narrow ones) */
  media?: ReactNode;
  /** The rule under the header. Leave it out when the footer comes straight after (the 404
      page): the two rules would run 40px apart, like a stripe. */
  rule?: boolean;
}) {
  const text = (
    <>
      <h1 className={media ? "" : "mt-14 max-w-5xl sm:mt-20"}>
        <RiseWords text={title} />
      </h1>
      {lead && (
        <p className="lead fade-in mt-7 max-w-2xl" style={vars({ "--delay": afterWords(title) })}>
          {lead}
        </p>
      )}
      {actions && (
        <div
          className="fade-in mt-9 flex flex-wrap items-center gap-x-6 gap-y-4"
          style={vars({ "--delay": afterWords(title, 150) })}
        >
          {actions}
        </div>
      )}
    </>
  );
  return (
    <header className="relative">
      {path && <JsonLd data={breadcrumbJsonLd(crumb, path)} />}
      <div className="wrap pt-7 pb-16 sm:pb-20 lg:pb-24">
        {/* On touch screens the links get a target about 40px tall (the text stays where it is) */}
        <nav aria-label="Breadcrumb" className="fade-in text-[13px] text-ink-2">
          <ol className="flex items-center gap-2">
            <li>
              <Link
                href="/"
                className="transition-colors hover:text-sail-ink pointer-coarse:-mx-2 pointer-coarse:px-2 pointer-coarse:py-3"
              >
                SAIL
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li aria-current="page" className="text-ink">
              {crumb}
            </li>
          </ol>
        </nav>
        {media ? (
          <div className="mt-14 grid gap-x-12 gap-y-12 sm:mt-20 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-6">{text}</div>
            <div className="fade-in lg:col-span-6" style={vars({ "--delay": afterWords(title, 80) })}>
              {media}
            </div>
          </div>
        ) : (
          text
        )}
      </div>
      {rule && (
        <div aria-hidden="true" className="relative h-px">
          <span className="draw-in-x absolute inset-0 bg-rule" style={vars({ "--delay": "250ms" })} />
          <span className="draw-in-x lead-in absolute -top-px left-0 h-[3px] bg-sail" />
        </div>
      )}
    </header>
  );
}

/** Home hero: an optional notice, a headline that rises in, the crossbar, the lead and actions, and the 3D model of the Rolex Learning Center.
 * Below lg it fills one screen under the header: the text, then the picture of the model in the space left. */
export function HomeHero({
  title,
  lead,
  actions,
  notice,
}: {
  title: string;
  lead: ReactNode;
  actions?: ReactNode;
  /** A short line above the headline, e.g. a call for volunteers */
  notice?: ReactNode;
}) {
  // Up to three words: a huge poster line. A short sentence (up to about 32 characters): large, in two
  // lines on tablets and computers (sized to the column it has there). Anything longer: the regular headline size.
  const words = title.split(" ").length;
  const size =
    words <= 3
      ? "text-[clamp(64px,10vw,136px)] leading-[0.94] tracking-[-0.035em]"
      : title.length <= 32
        ? "text-[clamp(52px,10vw,96px)] leading-[0.95] tracking-[-0.032em] lg:text-[clamp(64px,6vw,88px)]"
        : "text-[clamp(40px,5vw,68px)] leading-[1.02]";
  return (
    <section className="overflow-x-clip">
      <div className="wrap flex min-h-[calc(100svh-4rem-2px)] flex-col lg:grid lg:min-h-[min(680px,calc(100svh-72px-110px))] lg:grid-cols-[minmax(0,1fr)_minmax(0,46%)] lg:gap-x-14">
        <div className="pt-7 pb-7 sm:pt-12 sm:pb-14 lg:self-center lg:py-10">
          {notice && <div className="fade-in mb-6 sm:mb-9">{notice}</div>}
          {/* A short headline is set much larger, as a poster line */}
          <h1 className={size}>
            <RiseWords text={title} />
          </h1>
          {/* The crossbar of the logo's A: a red rule that draws out under the headline, with the checkered mark */}
          <div className="mt-5 flex items-center gap-3 sm:mt-8" aria-hidden="true">
            <span className="checker shrink-0" />
            <span
              className="draw-in-x block h-[6px] flex-1 bg-sail"
              style={vars({ "--delay": afterWords(title, -80) })}
            />
          </div>
          <p
            className="fade-in mt-5 max-w-xl text-[clamp(19px,2.6vw,22px)] leading-[1.45] text-ink sm:mt-8"
            style={vars({ "--delay": afterWords(title) })}
          >
            {lead}
          </p>
          {actions && (
            <div
              className="fade-in mt-7 flex flex-wrap items-center gap-2.5 max-sm:[&>.btn]:px-4 sm:mt-9 sm:gap-3"
              style={vars({ "--delay": afterWords(title, 150) })}
            >
              {actions}
            </div>
          )}
        </div>
        <HeroModel />
      </div>
    </section>
  );
}

/** A small linked notice with a pulsing red dot, e.g. above the home headline. */
export function Notice({ href, children, action }: { href: string; children: ReactNode; action: string }) {
  return (
    <SmartLink
      href={href}
      className="group inline-flex max-w-full items-center gap-3 border border-rule bg-paper py-2 pr-3.5 pl-3 text-[14px] leading-snug transition-colors duration-300 hover:border-ink"
    >
      <span className="pulse-dot" aria-hidden="true" />
      <span className="font-medium">{children}</span>
      <span className="shrink-0 font-semibold whitespace-nowrap text-sail-ink">
        {action}{" "}
        <span aria-hidden="true" className="inline-block transition-transform duration-300 group-hover:translate-x-0.5">
          {href.startsWith("http") ? "↗" : "→"}
        </span>
      </span>
    </SmartLink>
  );
}

/** The rule that opens a section: it draws in from the left, with the checkered mark and a red lead. */
export function SectionRule({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`relative pt-5 ${className}`}>
      <div data-inview aria-hidden="true" className="absolute inset-x-0 top-0">
        <span className="draw-x absolute inset-x-0 top-0 h-px bg-ink" style={vars({ "--delay": "120ms" })} />
        <span className="draw-x absolute -top-px left-[14px] h-[3px] w-12 bg-sail" />
        <Checker className="pop absolute -top-[5px] left-0" />
      </div>
      {children}
    </div>
  );
}

/**
 * Standard section: a rule with a numbered label ("01 Events"), then an optional
 * heading and lead (with an `aside` on the right on wide screens), then the content.
 */
export function Section({
  id,
  index,
  label,
  title,
  lead,
  aside,
  children,
  className = "",
}: {
  id?: string;
  /** Section number shown in red before the label */
  index?: number;
  label: string;
  title?: string;
  lead?: ReactNode;
  aside?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  const hasHead = !!(title || lead || aside);
  // Without a title the label is the section's heading (an h2 that looks like the label)
  const Label = title ? "p" : "h2";
  return (
    <section id={id} className={`py-11 sm:py-14 lg:py-20 ${className}`}>
      <div className="wrap">
        <SectionRule>
          <Label className={title ? "label" : "label font-sans leading-[1.6]"} data-reveal>
            {index !== undefined && (
              <span aria-hidden="true" className="mr-2 text-sail-ink tabular-nums">
                {pad(index)}
              </span>
            )}
            {label}
          </Label>
        </SectionRule>
        {hasHead && (
          <div className="mt-8 grid gap-x-6 gap-y-7 lg:mt-10 lg:grid-cols-12 lg:items-end">
            {(title || lead) && (
              <div className="lg:col-span-8">
                {title && (
                  <h2 data-reveal className="max-w-3xl">
                    {title}
                  </h2>
                )}
                {lead && (
                  <p data-reveal style={vars({ "--d": 1 })} className={`lead max-w-2xl ${title ? "mt-5" : ""}`}>
                    {lead}
                  </p>
                )}
              </div>
            )}
            {aside && (
              <div data-reveal style={vars({ "--d": 2 })} className="lg:col-span-4 lg:justify-self-end">
                {aside}
              </div>
            )}
          </div>
        )}
        {children && <div className={hasHead ? "mt-12 lg:mt-14" : "mt-8 lg:mt-10"}>{children}</div>}
      </div>
    </section>
  );
}

/* ---------- Partners ---------- */

/** width/height for an image shown `height` px tall, so its space is kept before it loads. */
const imgSize = (height: number, ratio?: number) => (ratio ? { width: Math.round(height * ratio), height } : {});

/**
 * Funders and partners as a slowly sliding band of logos (grey until hovered),
 * separated by the checkered mark. It pauses on hover and stands still for reduced motion.
 */
export function LogoMarquee({
  items,
  label = "Funded by and working with",
  className = "",
}: {
  items: Partner[];
  label?: string;
  className?: string;
}) {
  const group = (copy: boolean) => (
    <ul className="flex shrink-0 items-center" aria-hidden={copy || undefined} aria-label={copy ? undefined : label}>
      {items.map((p) => (
        <li key={p.name} className="flex shrink-0 items-center">
          <a
            href={p.url}
            target="_blank"
            rel="noopener noreferrer"
            tabIndex={copy ? -1 : undefined}
            title={p.name}
            className="group flex h-16 items-center gap-3 px-9 text-ink-2 transition-colors duration-300 hover:text-ink focus-visible:-outline-offset-2 sm:px-12"
          >
            {p.logo ? (
              // eslint-disable-next-line @next/next/no-img-element -- static export
              <img
                src={p.logo}
                alt={p.name}
                {...imgSize(p.logoHeight ?? 28, p.ratio)}
                loading="lazy"
                decoding="async"
                style={{ height: p.logoHeight ?? 28 }}
                className="logo-mono w-auto max-w-none"
              />
            ) : (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element -- static export */}
                <img
                  src={p.mark}
                  alt=""
                  {...imgSize(28, p.ratio)}
                  loading="lazy"
                  decoding="async"
                  className="logo-mono h-7 w-auto max-w-none"
                />
                <span
                  className={`whitespace-nowrap ${
                    p.serif
                      ? "font-serif text-[23px] tracking-[-0.01em]"
                      : "font-display text-[19px] font-semibold tracking-[-0.015em]"
                  }`}
                >
                  {p.label ?? p.name}
                  {p.labelLight && <span className="font-normal"> {p.labelLight}</span>}
                </span>
              </>
            )}
          </a>
          <Checker className="shrink-0" />
        </li>
      ))}
    </ul>
  );

  return (
    <section aria-label={label} className={`border-y border-rule ${className}`}>
      <div className="wrap flex flex-col gap-3 py-7 lg:flex-row lg:items-center lg:gap-10 lg:py-6">
        <p className="label shrink-0 lg:w-[150px]">{label}</p>
        <div className="marquee -mx-5 min-w-0 flex-1 bg-paper sm:-mx-8 lg:mx-0">
          <div className="marquee-track">
            {group(false)}
            {group(true)}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------- Lists ---------- */

type RowItem = { title: string; text?: ReactNode; href?: string; meta?: ReactNode };

/** Rows with a red number, a title, a line of text and an arrow. Rows with `href` are links. */
export function RowList({ items, numbered = true }: { items: RowItem[]; numbered?: boolean }) {
  return (
    <ol className="border-t border-rule">
      {items.map((item, i) => {
        const inner = (
          <>
            {numbered && (
              <span className="pt-[3px] text-[15px] font-semibold text-sail-ink tabular-nums">{pad(i + 1)}</span>
            )}
            <span>
              <span className="block font-display text-[22px] leading-tight font-semibold tracking-[-0.012em] transition-colors duration-300 group-hover:text-sail-ink">
                {item.title}
              </span>
              {/* The text stops at the width of the intros (672px), so a long line stays readable on wide screens */}
              {item.text && <span className="mt-1.5 block max-w-2xl text-ink-2">{item.text}</span>}
            </span>
            <span className="flex items-start gap-4 pt-[3px] text-[14px] text-ink-2">
              {item.meta}
              {item.href && (
                <span
                  aria-hidden="true"
                  className="text-[18px] leading-none text-ink transition duration-300 group-hover:translate-x-1 group-hover:text-sail-ink"
                >
                  {linkMark(item.href)}
                </span>
              )}
            </span>
          </>
        );
        const cls = `group grid gap-x-5 py-6 ${
          numbered ? "grid-cols-[2rem_minmax(0,1fr)_auto]" : "grid-cols-[minmax(0,1fr)_auto]"
        }`;
        return (
          <li key={item.title} className="border-b border-rule" data-reveal style={vars({ "--d": i })}>
            {item.href ? (
              <SmartLink href={item.href} className={`${cls} row-fill`}>
                {inner}
              </SmartLink>
            ) : (
              <div className={cls}>{inner}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
}

/**
 * Blocks in a ruled grid (2–4 columns). Each opens with a short red line that draws in
 * and runs across the block on hover. Blocks with `href` are links. A last block that would sit
 * alone in its row widens to fill it (e.g. the third of three on tablets).
 */
export function Blocks({
  items,
  cols = 3,
  numbered = false,
}: {
  items: { title: string; text: ReactNode; href?: string; action?: string }[];
  cols?: 2 | 3 | 4;
  numbered?: boolean;
}) {
  const colClass = cols === 4 ? "lg:grid-cols-4" : cols === 2 ? "lg:grid-cols-2" : "lg:grid-cols-3";
  const n = items.length;
  const fill = (i: number) => {
    if (i !== n - 1) return "";
    const sm = n % 2 === 1 ? "sm:col-span-2" : "";
    const left = n % cols; // blocks in the last row on computers
    const lg = left ? ["", "lg:col-span-1", "lg:col-span-2", "lg:col-span-3", "lg:col-span-4"][cols - left + 1] : "";
    return `${sm} ${lg || (sm ? "lg:col-span-1" : "")}`;
  };
  return (
    <div className={`grid border-t border-l border-rule sm:grid-cols-2 ${colClass}`}>
      {items.map((b, i) => {
        const inner = (
          <>
            <span aria-hidden="true" className="slab-line" />
            {numbered && (
              <span className="mt-6 block text-[14px] font-semibold text-sail-ink tabular-nums">{pad(i + 1)}</span>
            )}
            <h3 className={`${numbered ? "mt-2" : "mt-6"} text-[20px] transition-colors duration-300`}>{b.title}</h3>
            <div className="mt-2.5 text-[16px] text-ink-2">{b.text}</div>
            {b.href && (
              <span className="mt-auto pt-7">
                <span className="text-action">
                  {b.action ?? "More"} <Arrow href={b.href} />
                </span>
              </span>
            )}
          </>
        );
        const cls = `group relative flex flex-col border-r border-b border-rule bg-paper p-6 sm:p-7 ${fill(i)}`;
        return b.href ? (
          <SmartLink
            key={b.title}
            href={b.href}
            className={`${cls} transition-colors duration-300 hover:bg-mist`}
            data-reveal
            style={vars({ "--d": i })}
          >
            {inner}
          </SmartLink>
        ) : (
          <div key={b.title} className={cls} data-reveal style={vars({ "--d": i })}>
            {inner}
          </div>
        );
      })}
    </div>
  );
}

export function NumberedSteps({ steps }: { steps: { title: string; text: ReactNode }[] }) {
  return (
    <ol className="space-y-8">
      {steps.map((s, i) => (
        <li
          key={s.title}
          className="grid grid-cols-[2rem_minmax(0,1fr)] gap-x-5"
          data-reveal
          style={vars({ "--d": i })}
        >
          <span className="pt-[2px] text-[15px] font-semibold text-sail-ink tabular-nums">{pad(i + 1)}</span>
          <div>
            <h3 className="text-[19px]">{s.title}</h3>
            <p className="mt-1.5 max-w-2xl text-ink-2">{s.text}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

export function BulletList({ items }: { items: ReactNode[] }) {
  return (
    <ul className="bullets">
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </ul>
  );
}

export function ResourceList({
  items,
  numbered = false,
}: {
  items: { title: string; source: string; url: string; note: string }[];
  numbered?: boolean;
}) {
  return (
    <RowList
      numbered={numbered}
      items={items.map((r) => ({
        title: r.title,
        href: r.url,
        text: (
          <>
            {r.note} <span className="text-[14px] whitespace-nowrap">· {r.source}</span>
          </>
        ),
      }))}
    />
  );
}

export function InfoRows({ rows }: { rows: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="border-t border-rule">
      {rows.map((row, i) => (
        <div
          key={row.label}
          className="grid gap-1 border-b border-rule py-4 sm:grid-cols-[180px_minmax(0,1fr)] sm:gap-6"
          data-reveal
          style={vars({ "--d": i })}
        >
          <dt className="label sm:pt-[4px]">{row.label}</dt>
          {/* On touch screens the links in a row get a taller area to tap (44px), without moving the text */}
          <dd className="pointer-coarse:[&_a]:py-3">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** In a plain-text answer, "email us" opens a new email to us and "Join page" opens the Join page */
function withEmailLinks(text: ReactNode) {
  if (typeof text !== "string") return text;
  return text.split(/(email us|Join page)/i).map((part, i) =>
    i % 2 === 0 ? (
      part
    ) : /^join/i.test(part) ? (
      <Link key={i} href="/join" className="link">
        {part}
      </Link>
    ) : (
      <a key={i} href={`mailto:${site.email}`} className="link">
        {part}
      </a>
    ),
  );
}

export function Faq({ items }: { items: { q: string; a: ReactNode }[] }) {
  return (
    <div className="border-t border-rule">
      {items.map((item, i) => (
        <details key={item.q} className="group border-b border-rule" data-reveal style={vars({ "--d": i })}>
          <summary className="flex cursor-pointer list-none items-start justify-between gap-6 py-5 font-display text-[19px] font-semibold transition-colors hover:text-sail-ink [&::-webkit-details-marker]:hidden">
            {item.q}
            <span
              aria-hidden="true"
              className="mt-[2px] text-[22px] leading-none font-normal text-sail-ink transition-transform duration-300 group-open:rotate-45"
            >
              +
            </span>
          </summary>
          <div className="max-w-2xl pb-6 text-ink-2">{withEmailLinks(item.a)}</div>
        </details>
      ))}
    </div>
  );
}

/** A short note with a red rule on the left, no wider than the intros (672px). */
export function NoteBox({ children }: { children: ReactNode }) {
  return (
    <div className="max-w-2xl border-l-2 border-sail py-1 pl-5 text-[16px] text-ink-2" data-reveal>
      {children}
    </div>
  );
}

/* ---------- People and projects ---------- */

/** "Ghita Mikou" -> "GM": the first letters of the first two words of a name */
function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
}

/** A team member: photo (or their initials until there is one), role, name and a link to their LinkedIn. */
export function PersonCard({
  name,
  role,
  bio,
  photo,
  linkedin,
}: {
  name: string;
  role: string;
  bio?: string;
  photo?: string;
  linkedin?: string;
}) {
  return (
    <div className="group border-t border-ink pt-5" data-reveal>
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element -- static export
        <img
          src={photo}
          alt={name}
          loading="lazy"
          decoding="async"
          className="mb-5 aspect-[4/5] w-full object-cover grayscale transition duration-500 group-hover:grayscale-0"
        />
      ) : (
        <div aria-hidden="true" className="relative mb-5 grid aspect-[4/5] w-full place-items-center overflow-hidden bg-mist">
          <span className="font-display text-[clamp(44px,6vw,76px)] font-medium tracking-[-0.04em] text-ink/15 transition-colors duration-500 group-hover:text-sail/80">
            {initials(name)}
          </span>
          <Checker className="absolute top-3 left-3" />
          <span className="absolute inset-x-0 bottom-0 h-[3px] origin-left scale-x-0 bg-sail transition-transform duration-500 group-hover:scale-x-100" />
        </div>
      )}
      <p className="label text-sail-ink">{role}</p>
      <div className="mt-2 flex items-start justify-between gap-3">
        <h3 className="text-[20px]">{name}</h3>
        {linkedin && (
          <a
            href={linkedin}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${name} on LinkedIn`}
            className="relative mt-1 shrink-0 text-ink-2 transition-colors duration-300 hover:text-sail-ink pointer-coarse:after:absolute pointer-coarse:after:-inset-3"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" className="size-[17px]" fill="currentColor">
              <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
            </svg>
          </a>
        )}
      </div>
      {bio && <p className="mt-2 text-[15px] text-ink-2">{bio}</p>}
    </div>
  );
}

export function ProjectRow({
  title,
  authors,
  summary,
  term,
  highlight,
  paperUrl,
  codeUrl,
  showTerm = true,
}: {
  title: string;
  authors: string[];
  summary: string;
  term: string;
  highlight?: string;
  paperUrl?: string;
  codeUrl?: string;
  /** Hide the year label when the list is already grouped by year */
  showTerm?: boolean;
}) {
  return (
    <article
      className="grid gap-x-6 gap-y-3 border-b border-rule py-9 md:grid-cols-[minmax(0,4fr)_minmax(0,5fr)]"
      data-reveal
    >
      <div>
        {showTerm && <p className="label mb-2">{term}</p>}
        <h3 className="text-[24px]">{title}</h3>
        {highlight && (
          <p className="mt-3">
            <Tag>{highlight}</Tag>
          </p>
        )}
      </div>
      <div>
        <p>{summary}</p>
        <p className="mt-3 text-[15px] text-ink-2">
          {authors.map((name, i) => (
            <span key={name}>
              {sailMembers.includes(name) ? <strong className="font-semibold text-ink">{name}</strong> : name}
              {i < authors.length - 1 && ", "}
            </span>
          ))}
        </p>
        {(paperUrl || codeUrl) && (
          <p className="mt-4 flex gap-6">
            {paperUrl && (
              <Button href={paperUrl} variant="text">
                Paper<span className="sr-only">: {title}</span>
              </Button>
            )}
            {codeUrl && (
              <Button href={codeUrl} variant="text">
                Code<span className="sr-only"> for {title}</span>
              </Button>
            )}
          </p>
        )}
      </div>
    </article>
  );
}

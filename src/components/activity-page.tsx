"use client";

/*
 * Building blocks for the page of a single activity (Reading group, AI Safety Series, Meetups):
 * a hero with the activity's name and cadence, a strip of key facts, the next
 * date (or what to expect when none is set), past dates, a short sequence of steps, and a
 * closing band to follow the calendar.
 *
 * Client components, because the next/past split must stay right after the build: like
 * events.tsx, "now" is the build time during prerender and the visitor's clock in the browser.
 */

import Link from "next/link";
import { Fragment, useId, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { nameMatches, type EventMatch, type SailEvent } from "@/lib/luma";
import { useLiveEvents } from "@/lib/live-events";
import { breadcrumbJsonLd } from "@/lib/seo";
import { nextSeason, site, telegramCta } from "@/content/site";
import { cycle, MONTHS_SHOWN, WEEKS_PER_MONTH, type Activity } from "@/content/activities";
import { followLinks } from "./Luma";
import { eventKind, PastRow, UpcomingRow } from "./events";
import { Arrow, Button, Checker, SectionRule, SmartLink } from "./blocks";
import JsonLd from "./JsonLd";

const vars = (v: Record<string, string | number>) => v as CSSProperties;
const pad = (n: number) => String(n).padStart(2, "0");

/* ---------- Time: the same approach as events.tsx ---------- */

const HOUR = 3_600_000;
const subscribe = () => () => {};

/** Current time, rounded to the hour. During prerender it is the build time. */
function useNow(builtAt: string) {
  return useSyncExternalStore(
    subscribe,
    () => Math.floor(Date.now() / HOUR) * HOUR,
    () => new Date(builtAt).getTime(),
  );
}

function split(events: SailEvent[], match: EventMatch | undefined, now: number) {
  const ends = (e: SailEvent) => new Date(e.endAt ?? e.startAt).getTime();
  const sorted = events.filter((e) => nameMatches(e.name, match)).sort((a, b) => a.startAt.localeCompare(b.startAt));
  return {
    upcoming: sorted.filter((e) => ends(e) >= now),
    past: sorted.filter((e) => ends(e) < now).reverse(),
  };
}

/* ---------- Dates, Swiss style, in the event's own time zone ---------- */

const part = (iso: string, tz: string, opts: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: tz, ...opts }).format(new Date(iso));
const dayMonth = (iso: string, tz: string) => part(iso, tz, { day: "2-digit", month: "2-digit" }).replace("/", ".");
const yearOf = (e: SailEvent) => part(e.startAt, e.timezone, { year: "numeric" });
const weekday = (e: SailEvent) => part(e.startAt, e.timezone, { weekday: "long" });
const clock = (iso: string, tz: string) => part(iso, tz, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

/** "14:30–15:30", or "until 22.03" for an event over several days */
function hours(e: SailEvent) {
  if (e.endAt && dayMonth(e.endAt, e.timezone) !== dayMonth(e.startAt, e.timezone)) {
    return `until ${dayMonth(e.endAt, e.timezone)}`;
  }
  const start = clock(e.startAt, e.timezone);
  return e.endAt ? `${start}–${clock(e.endAt, e.timezone)}` : start;
}

/** The first real paragraph of a Luma description, cut to about two lines */
function summary(text: string | null, max = 240) {
  if (!text) return null;
  const first = text.split(/\n\s*\n/).find((p) => p.trim().length > 40) ?? text;
  const clean = first.replace(/\s+/g, " ").trim();
  return clean.length <= max ? clean : `${clean.slice(0, clean.lastIndexOf(" ", max))}…`;
}

/* ---------- Hero ---------- */

/** Headline words rise into place one after the other (same motion as the other page headers). */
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
const afterWords = (text: string, extra = 0) => `${260 + text.split(" ").length * 55 + extra}ms`;

/**
 * "18:30–20:00" from cadence "Every week" and when "Every week, 18:30–20:00"; the whole of `when`
 * when it does not start with the cadence.
 */
function whenDetail(cadence: string, when?: string) {
  if (!when) return null;
  if (!when.toLowerCase().startsWith(cadence.toLowerCase())) return when;
  return when.slice(cadence.length).replace(/^[\s,;:·–—-]+/, "") || null;
}

/**
 * Header of an activity page: breadcrumb, the activity's name, a big headline with how often
 * it happens right under it, then the lead and actions beside a picture (a photo or a graphic),
 * or on their own when there is no picture.
 */
export function ActivityHero({
  name,
  path,
  cadence,
  when,
  mark,
  title,
  lead,
  actions,
  media,
}: {
  /** The activity's name: the eyebrow above the headline and the breadcrumb */
  name: string;
  /** The page's address: also describes the breadcrumb to search engines */
  path: string;
  /** How often, in a few words, shown big in red: "Every month" */
  cadence: string;
  /** How often and when in full: what it adds to `cadence` follows it ("· in a week with no reading group") */
  when?: string;
  /** A small mark before the cadence, e.g. <RhythmMark /> (default: the checkered mark) */
  mark?: ReactNode;
  title: string;
  lead: ReactNode;
  actions?: ReactNode;
  /** A photo or graphic, beside the lead on wide screens */
  media?: ReactNode;
}) {
  const detail = whenDetail(cadence, when);
  return (
    <header className="relative">
      <JsonLd data={breadcrumbJsonLd(name, path, { name: "Activities", path: "/activities" })} />
      <div className="wrap pt-7 pb-14 sm:pb-16 lg:pb-20">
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
            <li>
              <Link
                href="/activities"
                className="transition-colors hover:text-sail-ink pointer-coarse:-mx-2 pointer-coarse:px-2 pointer-coarse:py-3"
              >
                Activities
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li aria-current="page" className="text-ink">
              {name}
            </li>
          </ol>
        </nav>

        {/* On computers the text and the picture sit side by side, and the picture is sized by the
            screen's height as well as its width, so that the headline, the actions and the whole
            picture with its caption are all on the first screen. Phones and tablets: one column. */}
        <div
          className={`mt-10 grid gap-y-12 sm:mt-12 lg:mt-10 lg:grid-cols-12 lg:items-center lg:gap-x-12 ${media ? "" : "lg:[&>*]:col-span-8"}`}
        >
          <div className={media ? "lg:col-span-5" : ""}>
            <p
              className="fade-in flex items-center gap-3 font-display text-[17px] font-semibold tracking-[-0.01em] sm:text-[19px]"
              style={vars({ "--delay": "80ms" })}
            >
              <Checker />
              {name}
            </p>
            <h1
              className={`mt-5 max-w-[17ch] text-[clamp(40px,5.8vw,80px)] leading-[0.98] tracking-[-0.032em] ${media ? "lg:mt-4 lg:max-w-none lg:text-[clamp(38px,min(4.3vw,7.6vh),72px)]" : ""}`}
            >
              <RiseWords text={title} />
            </h1>
            <p
              className="fade-in mt-7 flex items-start gap-4 border-l-[3px] border-sail py-1 pl-4 font-display text-[clamp(22px,2.4vw,32px)] leading-[1.15] font-semibold tracking-[-0.018em] sm:mt-8 sm:pl-5 lg:mt-[clamp(20px,3.4vh,32px)] lg:text-[clamp(20px,min(2vw,3.6vh),28px)]"
              style={vars({ "--delay": afterWords(title, -80) })}
            >
              {mark && <span className="mt-[0.3em] hidden shrink-0 sm:block">{mark}</span>}
              <span>
                <span className="text-sail-ink">{cadence}</span>
                {detail && (
                  <>
                    <span aria-hidden="true" className="text-ink-2/70">
                      {" · "}
                    </span>
                    <span className="sr-only">, </span>
                    <span className="font-medium">{detail}</span>
                  </>
                )}
              </span>
            </p>
            <p
              className="lead fade-in mt-8 max-w-[34rem] sm:mt-10 lg:mt-[clamp(20px,3.6vh,36px)]"
              style={vars({ "--delay": afterWords(title) })}
            >
              {lead}
            </p>
            {actions && (
              <div
                className="fade-in mt-8 flex flex-wrap items-center gap-x-6 gap-y-4 lg:mt-[clamp(20px,3.6vh,32px)]"
                style={vars({ "--delay": afterWords(title, 150) })}
              >
                {actions}
              </div>
            )}
          </div>
          {media && (
            <div className="fade-in lg:col-span-7" style={vars({ "--delay": afterWords(title, 80) })}>
              <div className="lg:ml-auto lg:w-[min(100%,calc((100svh-16rem)*4/3))]">{media}</div>
            </div>
          )}
        </div>
      </div>
      <div aria-hidden="true" className="relative h-px">
        <span className="draw-in-x absolute inset-0 bg-rule" style={vars({ "--delay": "250ms" })} />
        <span className="draw-in-x lead-in absolute -top-px left-0 h-[3px] bg-sail" />
      </div>
    </header>
  );
}

export type Photo = {
  /** Path without the size: "/ai-safety-series/talk-room" for talk-room-800.jpg and talk-room-1600.jpg */
  src: string;
  alt: string;
};

/** A 4:3 photo (800w and 1600w JPEGs) with a caption under it. */
export function PhotoFigure({
  photo,
  caption,
  sizes = "(min-width: 1024px) min(56vw, 790px), 100vw",
  eager = false,
  className = "",
}: {
  photo: Photo;
  caption?: ReactNode;
  sizes?: string;
  eager?: boolean;
  className?: string;
}) {
  return (
    <figure className={className}>
      {/* eslint-disable-next-line @next/next/no-img-element -- static export */}
      <img
        src={`${photo.src}-1600.jpg`}
        srcSet={`${photo.src}-800.jpg 800w, ${photo.src}-1600.jpg 1600w`}
        sizes={sizes}
        width={1600}
        height={1200}
        alt={photo.alt}
        loading={eager ? "eager" : "lazy"}
        decoding="async"
        className="block aspect-[4/3] w-full bg-mist object-cover"
      />
      {caption && (
        <figcaption className="mt-3 flex gap-3 text-[14px] leading-snug text-ink-2">
          <span aria-hidden="true" className="mt-[7px] h-px w-6 shrink-0 bg-sail" />
          <span>{caption}</span>
        </figcaption>
      )}
    </figure>
  );
}

/**
 * The papers a reading group has read, as a stack of sheets: the latest big on the top sheet, the
 * ones before it listed under it. Same frame and size as PhotoFigure, for a page without photos.
 */
export function PaperStackFigure({
  papers,
  label = "Papers we’ve read",
  caption,
}: {
  papers: { date: string; title: string; venue?: string }[];
  label?: string;
  caption?: ReactNode;
}) {
  const [first, ...rest] = papers;
  if (!first) return null;
  return (
    <figure>
      {/* Type in cqw (a hundredth of the picture's width): the sheet looks the same on every screen */}
      <div className="@container relative aspect-[4/3] overflow-hidden bg-mist">
        <span aria-hidden="true" className="absolute top-[15%] right-[5%] left-[15%] h-full border border-rule bg-paper" />
        <span aria-hidden="true" className="absolute top-[11.5%] right-[7.5%] left-[12.5%] h-full border border-rule bg-paper" />
        <div className="absolute top-[8%] right-[10%] left-[10%] h-full border border-rule bg-paper px-[6%] pt-[5%] shadow-[0_1px_0_rgb(0_0_0/0.03)]">
          <span aria-hidden="true" className="absolute -top-px -left-px h-[3px] w-[22%] bg-sail" />
          <p className="label flex items-center justify-between gap-3 text-[max(10px,1.6cqw)]">
            <span className="flex items-center gap-2">
              <Checker className="shrink-0" />
              {label}
            </span>
          </p>
          <p className="mt-[3.5cqw] font-display text-[max(18px,5.2cqw)] leading-[1.08] font-semibold tracking-[-0.02em]">
            {first.title}
          </p>
          {first.venue && <p className="mt-[1cqw] text-[max(12px,2.1cqw)] text-ink-2">{first.venue}</p>}
          <ul className="mt-[4cqw] [mask-image:linear-gradient(#000_55%,transparent_98%)]">
            {rest.slice(0, 4).map((p) => (
              <li
                key={p.date + p.title}
                className="border-t border-rule py-[1.7cqw] text-[max(12px,2.1cqw)] leading-snug"
              >
                <span className="line-clamp-1 font-medium">{p.title}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      {caption && (
        <figcaption className="mt-3 flex gap-3 text-[14px] leading-snug text-ink-2">
          <span aria-hidden="true" className="mt-[7px] h-px w-6 shrink-0 bg-sail" />
          <span>{caption}</span>
        </figcaption>
      )}
    </figure>
  );
}

/* ---------- The rhythm: four months at SAIL, week by week ---------- */

/**
 * Four months at SAIL side by side, one row per week: what is on that week, with anything that
 * happens every week as a small tag on each row. The weeks of the page's own activity are in
 * red; when that activity is every week, its tags are red instead. Without `own`, nothing is red.
 * Two months to a row; `wide` puts all four in one row on large screens.
 */
export function Rhythm({
  own,
  caption,
  wide = false,
}: {
  /** The page's activity (its href): its weeks are in red */
  own?: string;
  caption?: ReactNode;
  wide?: boolean;
}) {
  const weekly = (a: Activity) => a.weeks.length >= cycle.length;
  const months = Array.from({ length: MONTHS_SHOWN }, (_, m) =>
    cycle.slice(m * WEEKS_PER_MONTH, (m + 1) * WEEKS_PER_MONTH),
  );
  return (
    <figure>
      <div data-inview className={`grid gap-x-5 gap-y-8 sm:grid-cols-2 ${wide ? "lg:grid-cols-4" : ""}`}>
        {months.map((weeks, m) => (
          <div key={m}>
            <p className="label border-b-2 border-ink pb-2">Month {m + 1}</p>
            <ol>
              {weeks.map((week, w) => {
                const mine = week.some((a) => a.href === own && !weekly(a));
                const main = week.filter((a) => !weekly(a));
                const every = week.filter(weekly);
                const small = (a: Activity) => a.name.replace(/^weekly /i, "").toLowerCase();
                return (
                  <li
                    key={w}
                    className={`grid items-center gap-x-3 border-b px-3 py-2.5 ${
                      wide ? "min-h-16 grid-cols-[4.25rem_minmax(0,1fr)]" : "min-h-14 grid-cols-[4.25rem_minmax(0,1fr)_auto]"
                    } ${
                      mine ? "border-sail-fill bg-sail-fill text-white" : "border-rule bg-paper"
                    }`}
                  >
                    <span
                      className={`flex items-center gap-2 text-[11px] font-semibold tracking-[0.12em] uppercase ${
                        mine ? "" : "text-ink-2"
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`pop block size-2 shrink-0 ${mine ? "bg-white" : "border border-current"}`}
                        style={vars({ "--delay": `${300 + (m * WEEKS_PER_MONTH + w) * 70}ms` })}
                      />
                      Week {w + 1}
                    </span>
                    {main.length ? (
                      // in a wide row the weekly tags go under the name, so the name fits on one line
                      <span className={wide ? "min-w-0" : "contents"}>
                        <span
                          className={`block font-display leading-tight font-semibold tracking-[-0.018em] ${
                            wide ? "text-[clamp(16px,1.4vw,18px)]" : "text-[clamp(18px,1.9vw,21px)]"
                          }`}
                        >
                          {main.map((a) => a.name).join(" and ")}
                        </span>
                        <span
                          className={`block text-[13px] font-medium ${wide ? "mt-0.5" : ""} ${
                            mine ? "text-white/85" : "text-ink-2"
                          }`}
                        >
                          {every.map((a) => (
                            <span
                              key={a.href}
                              className={`${wide ? "mr-2 inline-block" : "block"} ${
                                a.href === own ? "font-semibold text-sail-ink" : ""
                              }`}
                            >
                              + {small(a)}
                            </span>
                          ))}
                        </span>
                      </span>
                    ) : (
                      <span
                        className={`text-[15px] ${wide ? "" : "col-span-2"} ${
                          every.some((a) => a.href === own) ? "font-semibold text-sail-ink" : "text-ink-2"
                        }`}
                      >
                        {every.length ? `Just ${every.map(small).join(" and ")}` : "Nothing planned"}
                      </span>
                    )}
                  </li>
                );
              })}
            </ol>
          </div>
        ))}
      </div>
      {caption && (
        <figcaption className="mt-3 flex gap-3 text-[14px] leading-snug text-ink-2">
          <span aria-hidden="true" className="mt-[7px] h-px w-6 shrink-0 bg-sail" />
          <span>{caption}</span>
        </figcaption>
      )}
    </figure>
  );
}

/**
 * The same four months as a mark (decorative): a square per week, two months to a row with a gap
 * between them, the activity's weeks in red.
 */
export function RhythmMark({ weeks, size = "sm" }: { weeks: number[]; size?: "sm" | "lg" }) {
  const lg = size === "lg";
  return (
    <span
      aria-hidden="true"
      className={`grid w-max ${lg ? "gap-1.5" : "gap-[3px]"}`}
      style={{ gridTemplateColumns: `repeat(${WEEKS_PER_MONTH * 2}, auto)` }}
    >
      {cycle.map((_, i) => (
        <span
          key={i}
          className={`pop block ${lg ? "size-5 sm:size-6" : "size-[7px]"} ${
            i % (WEEKS_PER_MONTH * 2) === WEEKS_PER_MONTH ? (lg ? "ml-2" : "ml-1") : ""
          } ${weeks.includes(i + 1) ? "bg-sail" : "border border-ink-2/50"}`}
          style={lg ? vars({ "--delay": `${200 + i * 60}ms` }) : undefined}
        />
      ))}
    </span>
  );
}

/* ---------- Key facts ---------- */

export type Fact = {
  label: string;
  value: string;
  detail?: ReactNode;
  mark?: ReactNode;
};

/**
 * Key facts in a strip under the hero: a small label, a short value in big type, a line of detail.
 * One row on wide screens; two columns below that, the first fact across both when the count is odd.
 * The first fact (how often) is in red.
 */
export function FactStrip({ facts, label = "Key facts" }: { facts: Fact[]; label?: string }) {
  const cols = facts.length === 3 ? "lg:grid-cols-3" : facts.length === 5 ? "lg:grid-cols-5" : "lg:grid-cols-4";
  const spanFirst = facts.length % 2 === 1;
  // Where each fact sits in the two columns below lg
  const place = (i: number) => {
    const k = spanFirst && i > 0 ? i + 1 : i;
    return { row: Math.floor(k / 2), right: k % 2 === 1, wide: spanFirst && i === 0 };
  };
  return (
    <section aria-label={label} className="border-b border-rule">
      <dl className={`wrap grid grid-cols-2 ${cols}`}>
        {facts.map((f, i) => {
          const p = place(i);
          const below = [
            p.wide ? "max-lg:col-span-2" : "",
            p.row > 0 ? "max-lg:border-t" : "",
            p.right ? "max-lg:border-l max-lg:pl-5 sm:max-lg:pl-6" : p.wide ? "" : "max-lg:pr-5 sm:max-lg:pr-6",
          ].join(" ");
          return (
            <div
              key={f.label}
              data-reveal
              style={vars({ "--d": i })}
              className={`border-rule py-5 sm:py-7 lg:py-9 lg:pr-5 xl:pr-6 ${i ? "lg:border-l lg:pl-5 xl:pl-6" : ""} ${below}`}
            >
              {/* On phones the mark would push the label on to two lines: as in the hero, it is left out */}
              <dt className="label flex items-center justify-between gap-3">
                {f.label}
                {f.mark && <span className="hidden sm:block">{f.mark}</span>}
              </dt>
              {/* Value and detail are balanced, as the headings are: in these narrow cells a line of
                  detail often ended on one word alone ("discussion.", "professionals.") */}
              <dd
                className={`mt-2.5 font-display text-[22px] leading-[1.1] font-semibold tracking-[-0.02em] text-balance sm:mt-3 sm:text-[26px] lg:text-[clamp(24px,2.1vw,30px)] ${
                  i === 0 ? "text-sail-ink" : ""
                }`}
              >
                {f.value}
              </dd>
              {f.detail && (
                <dd className="mt-2 text-[14.5px] leading-snug text-balance text-ink-2 sm:text-[15px]">{f.detail}</dd>
              )}
            </div>
          );
        })}
      </dl>
    </section>
  );
}

/* ---------- Sections ---------- */

/** A section's numbered label on its rule ("01 Next talk"), as the section heading when there is no title. */
function SectionLabel({ index, label, as: Tag = "h2" }: { index?: number; label: string; as?: "h2" | "p" }) {
  return (
    <SectionRule>
      <Tag className={`label ${Tag === "h2" ? "font-sans leading-[1.6]" : ""}`} data-reveal>
        {index !== undefined && <span className="mr-2 text-sail-ink tabular-nums">{pad(index)}</span>}
        {label}
      </Tag>
    </SectionRule>
  );
}

/** A section with its heading on the left and the content on the right (wide screens). */
export function SplitSection({
  index,
  label,
  title,
  lead,
  children,
}: {
  index?: number;
  label: string;
  title: string;
  lead?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="py-14 lg:py-20">
      <div className="wrap">
        <SectionLabel index={index} label={label} as="p" />
        <div className="mt-8 grid gap-x-6 gap-y-10 lg:mt-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <h2 data-reveal>{title}</h2>
            {lead && (
              <p data-reveal style={vars({ "--d": 1 })} className="lead mt-5 max-w-xl">
                {lead}
              </p>
            )}
          </div>
          <div className="lg:col-span-7 lg:col-start-6 xl:col-span-6 xl:col-start-7">{children}</div>
        </div>
      </div>
    </section>
  );
}

/** Steps side by side on a rule, each with a big number: what to expect, in order. */
export function Sequence({ steps }: { steps: { title: string; text: ReactNode }[] }) {
  const cols = steps.length === 4 ? "md:grid-cols-4" : steps.length === 2 ? "md:grid-cols-2" : "md:grid-cols-3";
  return (
    <ol className={`grid gap-y-8 md:gap-x-6 md:gap-y-10 ${cols}`}>
      {steps.map((s, i) => (
        <li
          key={s.title}
          data-reveal
          style={vars({ "--d": i })}
          className="relative grid grid-cols-[3.25rem_minmax(0,1fr)] gap-x-3 pt-5 md:block md:pt-7"
        >
          <span
            aria-hidden="true"
            className="draw-x absolute inset-x-0 top-0 h-px bg-ink"
            style={vars({ "--delay": `${i * 120}ms` })}
          />
          <span
            aria-hidden="true"
            className="pop absolute -top-[4px] left-0 block size-[9px] bg-sail"
            style={vars({ "--delay": `${200 + i * 120}ms` })}
          />
          <span
            aria-hidden="true"
            className="row-span-2 block font-display text-[36px] leading-none font-medium tracking-[-0.04em] tabular-nums md:text-[56px] lg:text-[72px]"
          >
            {pad(i + 1)}
          </span>
          <h3 className="text-[20px] md:mt-6 md:text-[22px]">{s.title}</h3>
          <p className="mt-1.5 max-w-sm text-ink-2 md:mt-2">{s.text}</p>
        </li>
      ))}
    </ol>
  );
}

/* ---------- Next date ---------- */

/** The card for the next date: a big date on the left, the event on the right. */
function DateCard({ date, children }: { date: ReactNode; children: ReactNode }) {
  return (
    <article
      data-reveal
      className="relative grid border border-rule bg-paper md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]"
    >
      <span aria-hidden="true" className="absolute -top-px -left-px h-[3px] w-24 bg-sail" />
      <div className="flex flex-col justify-between gap-8 border-b border-rule bg-mist p-6 max-md:grid max-md:grid-cols-[auto_minmax(0,1fr)] max-md:items-end max-md:gap-x-6 max-md:gap-y-4 sm:p-8 md:border-r md:border-b-0 lg:p-10 max-md:[&>:first-child]:col-span-2">
        {date}
      </div>
      <div className="p-6 sm:p-8 lg:p-10">{children}</div>
    </article>
  );
}

/**
 * The next date of an activity, big. When none is set, the same card says the date is still to
 * come and how often it happens, with the places where it will be announced.
 */
export function NextUp({
  events: built,
  builtAt,
  match,
  noun,
  cadence,
  emptyText,
  mark,
  limit = 2,
  showKind = false,
}: {
  events: SailEvent[];
  builtAt: string;
  match?: EventMatch;
  /** "talk", "meetup": "Next talk" */
  noun: string;
  /** Say what kind of event the next one is ("Next event · Meetup"), for a list of every kind */
  showKind?: boolean;
  /** How often: shown when no date is set yet */
  cadence: string;
  /** What to say when no date is set yet */
  emptyText: ReactNode;
  /** A big mark for the card when no date is set yet, e.g. <RhythmMark size="lg" /> (default: the checkered mark) */
  mark?: ReactNode;
  limit?: number;
}) {
  // The latest list from Luma once it has loaded, the copy from the build until then
  const events = useLiveEvents(built);
  const now = useNow(builtAt);
  const shown = split(events, match, now).upcoming.slice(0, limit);
  const [next, ...more] = shown;

  if (!next) {
    return (
      <DateCard
        date={
          <>
            <p className="label">How often</p>
            <div data-inview>{mark ?? <Checker className="pop size-9" />}</div>
            {/* On phones on its own line under the mark, which is too wide to share the row with it */}
            <p className="font-display text-[clamp(26px,2.6vw,34px)] leading-[1.05] font-semibold tracking-[-0.02em] max-md:col-span-2">
              {cadence}
            </p>
          </>
        }
      >
        <p className="label text-sail-ink">Next {noun}</p>
        <h3 className="mt-3 text-[clamp(26px,2.6vw,36px)] leading-[1.1]">Date to be announced.</h3>
        {nextSeason && <p className="mt-4 max-w-xl font-semibold">{nextSeason}</p>}
        <p className="mt-4 max-w-xl text-ink-2">{emptyText}</p>
        <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
          <Button href={site.links.luma} variant="outline">
            Subscribe on Luma
          </Button>
          <Button href={site.links.telegram} variant="text">
            {telegramCta}
          </Button>
          <Button href={site.links.googleCalendar} variant="text">
            Add to Google Calendar
          </Button>
        </div>
      </DateCard>
    );
  }

  const live = new Date(next.startAt).getTime() <= now;
  const text = summary(next.description);
  return (
    <>
      <DateCard
        date={
          <>
            <p className="label">{weekday(next)}</p>
            <p className="font-display text-[clamp(64px,9vw,112px)] leading-[0.85] font-medium tracking-[-0.05em] tabular-nums">
              <time dateTime={next.startAt}>{dayMonth(next.startAt, next.timezone)}</time>
            </p>
            <p className="font-display text-[19px] font-semibold tracking-[-0.01em] tabular-nums">
              {yearOf(next)}
              <span aria-hidden="true" className="max-md:hidden">
                {" · "}
              </span>
              <span className="max-md:block">
                <span className="sr-only">, </span>
                {hours(next)}
              </span>
            </p>
          </>
        }
      >
        <p className="label flex items-center gap-2.5 text-sail-ink">
          <span className="pulse-dot" aria-hidden="true" />
          {live ? "Happening now" : `Next ${noun}`}
          {showKind && ` · ${eventKind(next)}`}
        </p>
        <h3 className="mt-3 text-[clamp(26px,2.6vw,36px)] leading-[1.1]">
          <a
            href={next.url}
            target="_blank"
            rel="noopener noreferrer"
            className="transition-colors hover:text-sail-ink"
          >
            {next.name}
          </a>
        </h3>
        {next.location && <p className="mt-2 text-ink-2">{next.location}</p>}
        {text && <p className="mt-4 max-w-2xl">{text}</p>}
        <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
          <Button href={next.url}>Register on Luma</Button>
          <Button href={site.links.luma} variant="text">
            All dates on Luma
          </Button>
        </div>
      </DateCard>
      {more.length > 0 && (
        <div className="mt-10">
          <p className="label mb-3">Also coming up</p>
          <div className="border-t border-rule">
            {more.map((e) => (
              <UpcomingRow key={e.id} event={e} now={now} />
            ))}
          </div>
        </div>
      )}
    </>
  );
}

/* ---------- Past dates ---------- */

/**
 * Past dates of an activity: one featured (the latest with a photo, else the latest, with its
 * date big), then the earlier ones as rows and a link to all of them on Luma.
 * Renders nothing until there is a past date.
 */
export function PastEvents({
  events: built,
  builtAt,
  match,
  index,
  label,
  noun,
  photos = [],
  limit = 8,
}: {
  events: SailEvent[];
  builtAt: string;
  match?: EventMatch;
  index?: number;
  label: string;
  /** "talk", "meetup": "Last talk" */
  noun: string;
  /** Photos of past events, picked by event name like `match` */
  photos?: (Photo & { match: EventMatch })[];
  limit?: number;
}) {
  // The latest list from Luma once it has loaded, the copy from the build until then
  const events = useLiveEvents(built);
  const now = useNow(builtAt);
  const past = split(events, match, now).past.slice(0, limit);
  if (!past.length) return null;

  const photoOf = (e: SailEvent) => photos.find((p) => nameMatches(e.name, p.match));
  // Feature the latest event that has a photo, else the latest
  const featured = past.find(photoOf) ?? past[0];
  const photo = photoOf(featured);
  const rest = past.filter((e) => e !== featured);

  const tag = featured === past[0] ? `Last ${noun}` : `Earlier ${noun}`;
  const bigDate = (
    <p className="mt-4 font-display text-[clamp(44px,5vw,64px)] leading-[0.9] font-medium tracking-[-0.04em] tabular-nums">
      <time dateTime={featured.startAt}>
        {dayMonth(featured.startAt, featured.timezone)}
        <span className="text-ink-2">.{yearOf(featured)}</span>
      </time>
    </p>
  );
  const about = (
    <>
      <h3 id={`past-${featured.id}`} className="text-[clamp(24px,2.2vw,30px)] leading-[1.15]">
        {featured.name}
      </h3>
      {featured.location && <p className="mt-2 text-ink-2">{featured.location}</p>}
      <p className="mt-6">
        <Button href={featured.url} variant="text">
          Event page on Luma
        </Button>
      </p>
    </>
  );
  const archive = (
    <>
      {rest.length > 0 && (
        <>
          <p className="label mb-2">Earlier</p>
          <ol className="mb-6 border-t border-rule">
            {rest.map((e) => (
              <PastRow key={e.id} event={e} showYear showKind={false} />
            ))}
          </ol>
        </>
      )}
      <p className="border-t border-rule pt-5">
        <Button href={site.links.lumaPast} variant="text">
          All past events on Luma
        </Button>
      </p>
    </>
  );

  return (
    <section className="py-14 lg:py-20">
      <div className="wrap">
        <SectionLabel index={index} label={label} />
        {photo ? (
          // With a photo: the photo, and beside it the date, the event, then the earlier ones
          <article
            aria-labelledby={`past-${featured.id}`}
            className="mt-8 grid gap-x-6 gap-y-8 lg:mt-10 lg:grid-cols-12"
          >
            <div className="lg:col-span-7" data-reveal>
              <PhotoFigure photo={photo} sizes="(min-width: 1200px) 660px, (min-width: 1024px) 56vw, 100vw" />
            </div>
            <div
              className="flex flex-col border-t border-ink pt-6 lg:col-span-5"
              data-reveal
              style={vars({ "--d": 1 })}
            >
              <p className="label">{tag}</p>
              {bigDate}
              <div className="mt-6">{about}</div>
              <div className="mt-10 lg:mt-auto lg:pt-10">{archive}</div>
            </div>
          </article>
        ) : (
          // Without: the date big on the left, the event on the right, the earlier ones below
          <>
            <article
              aria-labelledby={`past-${featured.id}`}
              className="mt-8 grid gap-x-6 gap-y-6 lg:mt-10 lg:grid-cols-12"
              data-reveal
            >
              <div className="lg:col-span-4">
                <p className="label">{tag}</p>
                {bigDate}
              </div>
              <div className="lg:col-span-8 lg:pt-8">{about}</div>
            </article>
            <div className="mt-12">{archive}</div>
          </>
        )}
      </div>
    </section>
  );
}

/* ---------- Closing band ---------- */

/**
 * The page's last word: a grey band with a big line and the two places to follow (Telegram, Luma).
 * Put it last: it sits flush on the footer (cancelling the footer's top margin), so the two read as one.
 */
export function FollowBand({ title, text }: { title: string; text?: ReactNode }) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className="-mb-10 border-t border-rule bg-mist">
      <div className="wrap grid gap-x-6 gap-y-10 py-16 lg:grid-cols-12 lg:py-24">
        <div className="lg:col-span-5">
          <p className="label flex items-center gap-3" data-reveal>
            <Checker />
            Stay in the loop
          </p>
          <h2 id={titleId} className="mt-6" data-reveal>
            {title}
          </h2>
          {text && (
            <p className="lead mt-5 max-w-md" data-reveal style={vars({ "--d": 1 })}>
              {text}
            </p>
          )}
        </div>
        <ul className="grid gap-px self-end border border-rule bg-rule sm:grid-cols-2 lg:col-span-7 lg:col-start-6">
          {followLinks.map((l, i) => (
            <li key={l.href} data-reveal style={vars({ "--d": i + 1 })} className="flex">
              <SmartLink
                href={l.href}
                className="group flex w-full flex-col bg-paper p-6 transition-colors duration-300 hover:bg-paper/60 sm:p-7"
              >
                <span aria-hidden="true" className="slab-line" />
                <span className="mt-6 font-display text-[22px] leading-tight font-semibold tracking-[-0.012em] transition-colors duration-300 group-hover:text-sail-ink">
                  {l.title}
                </span>
                <span className="mt-2 text-[16px] text-ink-2">{l.text}</span>
                <span className="mt-auto pt-8">
                  <span className="text-action">
                    {l.action} <Arrow href={l.href} />
                  </span>
                </span>
              </SmartLink>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

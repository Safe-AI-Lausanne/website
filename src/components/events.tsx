"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { nameMatches, type EventMatch, type SailEvent } from "@/lib/luma";
import { useLiveEvents } from "@/lib/live-events";
import { nextSeason, site, telegramCta } from "@/content/site";
import { eventKinds } from "@/content/event-kinds";
import { eventPhotos, type EventPhoto } from "@/content/event-photos";
import { Button, SectionRule, Tag } from "./blocks";

/* ---------- Formatting: Swiss style (17.11.2026, 14:30–15:30), in the event's own time zone ---------- */

const part = (iso: string, tz: string, opts: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: tz, ...opts }).format(new Date(iso));

const dayMonth = (iso: string, tz: string) => part(iso, tz, { day: "2-digit", month: "2-digit" }).replace("/", ".");
const year = (e: SailEvent) => part(e.startAt, e.timezone, { year: "numeric" });
const time = (iso: string, tz: string) => part(iso, tz, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

const multiDay = (e: SailEvent) => !!e.endAt && dayMonth(e.endAt, e.timezone) !== dayMonth(e.startAt, e.timezone);

/** "17.11" or "20.03–22.03" */
function shortDate(e: SailEvent) {
  const start = dayMonth(e.startAt, e.timezone);
  return multiDay(e) ? `${start}–${dayMonth(e.endAt!, e.timezone)}` : start;
}

/** "Tue 17.11.2026 · 14:30–15:30" */
function fullWhen(e: SailEvent) {
  const weekday = part(e.startAt, e.timezone, { weekday: "short" });
  const date = `${dayMonth(e.startAt, e.timezone)}.${year(e)}`;
  if (multiDay(e)) return `${weekday} ${date} – ${dayMonth(e.endAt!, e.timezone)}.${year(e)}`;
  const start = time(e.startAt, e.timezone);
  return e.endAt ? `${weekday} ${date} · ${start}–${time(e.endAt, e.timezone)}` : `${weekday} ${date} · ${start}`;
}

/** The kind of event: as set in src/content/event-kinds.ts, else roughly, from its name. */
export function eventKind(e: Pick<SailEvent, "id" | "name">) {
  if (eventKinds[e.id]) return eventKinds[e.id];
  const n = e.name.toLowerCase();
  if (n.includes("reading group")) return "Reading group";
  if (n.includes("meetup")) return "Meetup";
  if (n.includes("lunch")) return "Lunch";
  if (n.includes("ai safety series")) return "Talk";
  if (/\bhackathon\b/.test(n)) return "Hackathon";
  if (n.includes("workshop")) return "Workshop";
  if (n.includes("fellowship")) return "Fellowship";
  if (n.includes("talk")) return "Talk";
  if (n.includes("kickoff")) return "Kickoff";
  return "Event";
}

/**
 * A short place for a card: the first sentence of the location on Luma, with "EPFL - Swiss Federal
 * Institute…" as "EPFL" and no part twice. "EPFL - Swiss Federal Technology Institute of Lausanne,
 * CO building, EPFL. The talk is in CO1…" gives "EPFL, CO building".
 */
function shortPlace(location: string | null) {
  if (!location) return null;
  const first = location.split(/(?<=\.)\s|;/)[0].replace(/\.$/, "");
  const parts = first
    .split(",")
    .map((p) => p.trim().replace(/^(\S+) [-–] .+$/, "$1"))
    .filter(Boolean);
  const seen = new Set<string>();
  return parts.filter((p) => !seen.has(p.toLowerCase()) && seen.add(p.toLowerCase())).join(", ");
}

function summary(text: string | null, max = 220) {
  if (!text) return null;
  const first = text.split(/\n\s*\n/).find((p) => p.trim().length > 40) ?? text;
  const clean = first.replace(/\s+/g, " ").trim();
  return clean.length <= max ? clean : `${clean.slice(0, clean.lastIndexOf(" ", max))}…`;
}

/* ---------- Upcoming / past split that stays correct after the build ---------- */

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

function split(events: SailEvent[], now: number) {
  const ends = (e: SailEvent) => new Date(e.endAt ?? e.startAt).getTime();
  const sorted = [...events].sort((a, b) => a.startAt.localeCompare(b.startAt));
  return {
    upcoming: sorted.filter((e) => ends(e) >= now),
    past: sorted.filter((e) => ends(e) < now).reverse(),
  };
}

const matching = (events: SailEvent[], match?: EventMatch) => events.filter((e) => nameMatches(e.name, match));

/* ---------- Rows ---------- */

/** An upcoming event: date and time, title, place, a line of description, and the Luma link. */
export function UpcomingRow({ event: e, now }: { event: SailEvent; now: number }) {
  const live = new Date(e.startAt).getTime() <= now;
  return (
    <article
      className="grid gap-x-6 gap-y-2 border-b border-rule py-7 md:grid-cols-[minmax(0,3fr)_minmax(0,7fr)]"
      data-reveal
    >
      <div>
        <p className="label mb-1.5 text-sail-ink">{eventKind(e)}</p>
        <p className="font-semibold tabular-nums">{fullWhen(e)}</p>
        {live && (
          <p className="mt-2">
            <Tag>Happening now</Tag>
          </p>
        )}
      </div>
      <div>
        <h3>
          <a href={e.url} target="_blank" rel="noopener noreferrer" className="transition-colors hover:text-sail-ink">
            {e.name}
          </a>
        </h3>
        {e.location && <p className="mt-1 text-[15px] text-ink-2">{e.location}</p>}
        {summary(e.description) && <p className="mt-3 max-w-2xl">{summary(e.description)}</p>}
        <p className="mt-4">
          <Button href={e.url} variant="text">
            Register on Luma
          </Button>
        </p>
      </div>
    </article>
  );
}

/** A past event: "17.11", title with the place below, and its kind on the right. */
export function PastRow({
  event: e,
  showYear = false,
  showKind = true,
}: {
  event: SailEvent;
  showYear?: boolean;
  /** The kind of event on the right ("Talk"); off where every row is of the same kind */
  showKind?: boolean;
}) {
  return (
    <li className="border-b border-rule" data-reveal>
      <a
        href={e.url}
        target="_blank"
        rel="noopener noreferrer"
        className={`group row-fill grid gap-x-4 py-4 ${
          showYear
            ? "grid-cols-[7.5rem_minmax(0,1fr)] sm:grid-cols-[9.5rem_minmax(0,1fr)_auto]"
            : "grid-cols-[6rem_minmax(0,1fr)] sm:grid-cols-[7.5rem_minmax(0,1fr)_auto]"
        }`}
      >
        <span className="pt-[1px] text-[15px] text-ink-2 tabular-nums">
          {shortDate(e)}
          {showYear && `.${year(e)}`}
        </span>
        <span>
          <span className="block font-medium transition-colors duration-300 group-hover:text-sail-ink">{e.name}</span>
          {e.location && <span className="block text-[14.5px] text-ink-2">{e.location}</span>}
        </span>
        {showKind && <span className="label hidden pt-[4px] sm:block">{eventKind(e)}</span>}
      </a>
    </li>
  );
}

function NothingScheduled() {
  return (
    <div className="border-t border-rule py-7" data-reveal>
      <p className="font-display text-[22px] font-semibold">Nothing scheduled right now.</p>
      <p className="mt-2 max-w-xl text-ink-2">
        {nextSeason && <strong className="font-semibold text-ink">{nextSeason} </strong>}
        New dates are published on Luma and announced on Telegram. Subscribe to the calendar and you will hear first.
      </p>
      <p className="mt-5 flex flex-wrap gap-x-7 gap-y-3">
        <Button href={site.links.luma} variant="text">
          Subscribe on Luma
        </Button>
        <Button href={site.links.telegram} variant="text">
          {telegramCta}
        </Button>
      </p>
    </div>
  );
}

/* ---------- Lists ---------- */

/** Upcoming events (from the build), or a short note when nothing is scheduled. */
export function UpcomingList({
  events: built,
  builtAt,
  match,
  limit,
}: {
  events: SailEvent[];
  builtAt: string;
  match?: EventMatch;
  limit?: number;
}) {
  // The latest list from Luma once it has loaded, the copy from the build until then
  const events = useLiveEvents(built);
  const now = useNow(builtAt);
  const { upcoming } = split(matching(events, match), now);
  const shown = limit ? upcoming.slice(0, limit) : upcoming;
  if (!shown.length) return <NothingScheduled />;
  return (
    <div className="border-t border-rule">
      {shown.map((e) => (
        <UpcomingRow key={e.id} event={e} now={now} />
      ))}
    </div>
  );
}

/** Home page: the next events, or the latest ones when nothing is scheduled. */
export function EventsTeaser({ events: built, builtAt }: { events: SailEvent[]; builtAt: string }) {
  // The latest list from Luma once it has loaded, the copy from the build until then
  const events = useLiveEvents(built);
  const now = useNow(builtAt);
  const { upcoming, past } = split(events, now);
  if (upcoming.length) {
    return (
      <div className="border-t border-rule">
        {upcoming.slice(0, 3).map((e) => (
          <UpcomingRow key={e.id} event={e} now={now} />
        ))}
      </div>
    );
  }
  return (
    <>
      <NothingScheduled />
      <p className="label mt-10 mb-3">Recently</p>
      <PastBento past={past.slice(0, 3)} />
    </>
  );
}

/**
 * The latest past events as a bento of cards, newest first and biggest, then a link to all of them on Luma.
 */
export function EventsArchive({
  events: built,
  builtAt,
  match,
  limit,
  label = "Past events",
  index,
}: {
  events: SailEvent[];
  builtAt: string;
  /** Only events whose name contains this text (case-insensitive), e.g. "reading group", or one of these */
  match?: EventMatch;
  /** How many of the latest to show (all of them on Luma, linked below) */
  limit?: number;
  label?: string;
  index?: number;
}) {
  // The latest list from Luma once it has loaded, the copy from the build until then
  const events = useLiveEvents(built);
  const now = useNow(builtAt);
  const past = split(matching(events, match), now).past.slice(0, limit);
  if (!past.length) return null;

  return (
    <section className="py-14 lg:py-20">
      <div className="wrap">
        <SectionRule>
          <h2 className="label font-sans leading-[1.6]">
            {index !== undefined && (
              <span className="mr-2 text-sail-ink tabular-nums">{String(index).padStart(2, "0")}</span>
            )}
            {label}
          </h2>
          <PastBento past={past} className="mt-8" />
          <p className="mt-8">
            <Button href={site.links.lumaPast} variant="text">
              All past events on Luma
            </Button>
          </p>
        </SectionRule>
      </div>
    </section>
  );
}

/**
 * Past events as a bento of cards, newest first: the latest big (two by two on computers, with its
 * photo), the next two beside it, then the others in rows of three; hairlines between the cards
 * (the list draws the top and left ones, each card its right and bottom).
 * A last card that would sit alone in its row is widened to fill it.
 */
function PastBento({ past, className = "" }: { past: SailEvent[]; className?: string }) {
  const n = past.length;
  const fill = (i: number) => {
    if (i !== n - 1 || i < 2) return "";
    const sm = (n - 2) % 2 === 1 ? "sm:col-span-2" : "";
    const lg = i >= 3 ? ["", "lg:col-span-3", "lg:col-span-2"][(n - 3) % 3] : "";
    return `${sm} ${lg || (sm ? "lg:col-span-1" : "")}`;
  };
  return (
    <ol className={`grid border-t border-l border-rule sm:grid-cols-2 lg:grid-cols-3 ${className}`}>
      {past.map((e, i) => (
        <PastCard
          key={e.id}
          event={e}
          index={i}
          photo={eventPhotos.find((p) => nameMatches(e.name, p.match))}
          extra={fill(i)}
        />
      ))}
    </ol>
  );
}

/**
 * A small drawing of the kind of event, in the style of the pictures on the Activities page:
 * people as squares, SAIL red for the one who leads, on a dotted floor.
 */
function KindArt({ kind }: { kind: string }) {
  const f = (c: string) => ({ fill: `var(--color-${c})` });
  const line = { stroke: "var(--color-ink)", strokeWidth: 1.5 };
  const sq = (x: number, y: number, c = "ink", s = 8) => <rect x={x} y={y} width={s} height={s} style={f(c)} />;
  const checker = (x: number, y: number, s = 4) => (
    <g transform={`translate(${x} ${y})`}>
      <rect width={s} height={s} style={f("sail")} />
      <rect x={s} y={s} width={s} height={s} style={f("sail")} />
      <rect x={s} width={s} height={s} style={f("ink")} />
      <rect y={s} width={s} height={s} style={f("ink")} />
    </g>
  );
  let art: React.ReactNode;
  switch (kind) {
    case "Talk":
      art = (
        <>
          <rect x="44" y="12" width="76" height="44" style={{ ...f("paper"), ...line }} />
          <rect x="51" y="19" width="30" height="4" style={f("ink")} />
          {[10, 16, 12, 22].map((h, k) => (
            <rect key={k} className="ev-grow" x={56 + k * 13} y={50 - h} width="8" height={h} style={f(k === 3 ? "sail" : "ink")} />
          ))}
          {sq(26, 40, "sail", 9)}
          {/* Two rows of audience; one of them is the checker */}
          {[0, 1].map((r) =>
            [0, 1, 2, 3, 4, 5].map((c) =>
              r === 1 && c === 4 ? (
                <g key={`${r}${c}`}>{checker(47 + c * 12, 66 + r * 10)}</g>
              ) : (
                <rect key={`${r}${c}`} x={47 + c * 12} y={66 + r * 10} width="7" height="7" style={f("ink")} />
              ),
            ),
          )}
        </>
      );
      break;
    case "Meetup":
    case "Lunch":
      art = (
        <>
          <rect x="52" y="32" width="56" height="26" style={{ ...f("paper"), ...line }} />
          {sq(58, 17)}
          {sq(76, 17, "sail")}
          {sq(94, 17)}
          {sq(58, 65)}
          {checker(76, 65)}
          {sq(94, 65)}
          {sq(37, 41)}
          {sq(115, 41, "sail")}
        </>
      );
      break;
    case "Reading group":
      art = (
        <>
          <rect x="60" y="8" width="40" height="74" style={{ ...f("paper"), ...line }} />
          <rect x="66" y="15" width="22" height="4" style={f("ink")} />
          <rect x="64.5" y="38.5" width="31" height="6" style={{ fill: "color-mix(in srgb, var(--color-sail) 28%, transparent)" }} />
          <rect x="62" y="39" width="2" height="5" style={f("sail")} />
          {[28, 35, 41, 48, 55, 62, 69].map((y, k) => (
            <rect key={k} x="66" y={y} width={[26, 22, 28, 20, 26, 24, 14][k]} height="1.8" style={f("ink-2")} />
          ))}
          {sq(38, 26, "sail")}
          {sq(38, 52)}
          {sq(114, 26)}
          {checker(114, 52)}
        </>
      );
      break;
    case "Hackathon":
    case "Workshop":
      art = (
        <>
          <rect x="48" y="12" width="64" height="42" style={{ ...f("ink"), ...line }} />
          <rect x="54" y="19" width="14" height="3" style={f("sail")} />
          <rect x="58" y="26" width="30" height="3" style={f("paper")} />
          <rect x="58" y="33" width="22" height="3" style={f("paper")} />
          <rect x="54" y="40" width="12" height="3" style={f("paper")} />
          <rect className="ev-blink" x="68" y="40" width="5" height="3" style={f("sail")} />
          <path d="M42 56 h76 l8 8 h-92 z" style={{ ...f("paper"), ...line }} />
          {sq(24, 38)}
          {sq(128, 38, "sail")}
          {checker(76, 72)}
        </>
      );
      break;
    case "Fellowship":
      art = (
        <>
          {[0, 1, 2, 3].map((k) => (
            <rect key={k} x={44 + k * 18} y={66 - k * 14} width="18" height={10 + k * 14} style={{ ...f("paper"), ...line }} />
          ))}
          <rect x="42" y="64" width="78" height="1.5" style={f("ink")} />
          {sq(102, 14, "sail", 10)}
          {sq(50, 54, "ink", 8)}
          <path d="M56 50 L70 40 L86 28 L100 20" style={{ fill: "none", stroke: "var(--color-sail)" }} strokeWidth="1" strokeDasharray="2 2.5" />
        </>
      );
      break;
    default:
      art = checker(64, 29, 16);
  }
  return (
    <svg aria-hidden="true" viewBox="0 0 160 90" className="ev-art absolute inset-0 size-full">
      {art}
    </svg>
  );
}

/** A past event's photo, in SAIL red and black until the card is hovered. */
function EventPhotoImg({ photo, sizes }: { photo: EventPhoto; sizes: string }) {
  return (
    <span className="ev-photo absolute inset-0 overflow-hidden">
      {/* eslint-disable-next-line @next/next/no-img-element -- static export */}
      <img
        src={`${photo.src}-1600.jpg`}
        srcSet={`${photo.src}-800.jpg 800w, ${photo.src}-1600.jpg 1600w`}
        sizes={sizes}
        width={1600}
        height={1200}
        alt=""
        loading="lazy"
        decoding="async"
        className="size-full object-cover"
      />
    </span>
  );
}

/**
 * A past event as a card in the bento of past events. The latest is big: its photo fills it (in
 * SAIL red and black, in colour on hover) with the date and name over it; without a photo, a large
 * drawing of its kind. The others: a picture on top (the photo, or a drawing of the kind of event)
 * and below it the kind and year, the date big, the name (room for two lines) and a short place.
 * Each links to its page on Luma; the red lead along the top runs across on hover.
 */
function PastCard({
  event: e,
  index,
  photo,
  extra = "",
}: {
  event: SailEvent;
  index: number;
  photo?: EventPhoto;
  /** More grid classes, to widen a last card */
  extra?: string;
}) {
  const place = shortPlace(e.location);
  const kind = eventKind(e);
  const big = index === 0;
  const span = `${big ? "sm:col-span-2 lg:row-span-2" : index === 1 ? "sm:col-span-2 lg:col-span-1" : ""} ${extra}`;
  const lead = (
    <span
      aria-hidden="true"
      className="absolute top-0 left-0 z-10 h-[3px] w-12 bg-sail transition-[width] duration-700 ease-out-soft group-hover:w-full"
    />
  );
  const link = "group relative flex h-full flex-col overflow-hidden bg-paper";

  if (big && photo) {
    return (
      <li className={`${span} border-r border-b border-rule`} data-reveal>
        <a href={e.url} target="_blank" rel="noopener noreferrer" className={`${link} min-h-[440px] justify-end text-white sm:min-h-[520px]`}>
          {lead}
          <EventPhotoImg photo={photo} sizes="(min-width: 1024px) 760px, 100vw" />
          <span aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(to_top,rgb(0_0_0/0.86),rgb(0_0_0/0.38)_48%,rgb(0_0_0/0)_78%)]" />
          <span className="relative flex flex-col p-6 sm:p-9">
            <span className="flex items-center gap-3">
              <span className="label text-white">{`Last ${kind.toLowerCase()}`}</span>
              <span aria-hidden="true" className="h-px w-8 bg-white/50" />
              <span className="label text-white/75 tabular-nums">{year(e)}</span>
            </span>
            <time dateTime={e.startAt} className="mt-5 block font-display text-[clamp(64px,8vw,124px)] leading-[0.85] font-medium tracking-[-0.045em] tabular-nums">
              {shortDate(e)}
            </time>
            <span className="mt-5 block max-w-[22ch] text-[clamp(24px,2.4vw,34px)] leading-[1.1] font-semibold tracking-[-0.02em]">
              {e.name}
            </span>
            <span className="mt-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-white/30 pt-4 text-[15px] text-white/85">
              <span className="line-clamp-1">{place}</span>
              <span className="font-semibold text-white">
                Event page on Luma{" "}
                <span aria-hidden="true" className="inline-block transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                  ↗
                </span>
              </span>
            </span>
          </span>
        </a>
      </li>
    );
  }

  return (
    <li className={`${span} border-r border-b border-rule`} data-reveal style={{ "--d": index % 3 } as React.CSSProperties}>
      <a href={e.url} target="_blank" rel="noopener noreferrer" className={link}>
        {lead}
        <span className={`relative block overflow-hidden bg-mist ev-floor ${big ? "aspect-[16/9] sm:aspect-[2/1] lg:aspect-auto lg:flex-1" : "aspect-[16/9]"}`}>
          {photo ? <EventPhotoImg photo={photo} sizes="(min-width: 1024px) 380px, (min-width: 640px) 100vw, 100vw" /> : <KindArt kind={kind} />}
        </span>
        <span className={`flex flex-1 flex-col ${big ? "p-6 sm:p-9 lg:flex-none" : "p-6"}`}>
          <span className="flex items-center justify-between gap-4">
            <span className="label text-sail-ink">{kind}</span>
            <span className="label tabular-nums">{year(e)}</span>
          </span>
          <time
            dateTime={e.startAt}
            className={`mt-4 block font-display leading-none font-medium tracking-[-0.03em] tabular-nums ${big ? "text-[clamp(56px,6vw,96px)]" : "text-[clamp(32px,2.8vw,40px)]"}`}
          >
            {shortDate(e)}
          </time>
          <span className="mt-3 line-clamp-2 min-h-[2lh] text-[18px] leading-snug font-semibold tracking-[-0.01em] transition-colors duration-300 group-hover:text-sail-ink">
            {e.name}
          </span>
          <span className="mt-auto pt-5">
            <span className="flex items-center justify-between gap-4 border-t border-rule pt-4 text-[14.5px] text-ink-2">
              <span className="line-clamp-1" title={e.location ?? undefined}>
                {place || "\u00a0"}
              </span>
              <span aria-hidden="true" className="text-sail-ink transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                ↗
              </span>
            </span>
          </span>
        </span>
      </a>
    </li>
  );
}

/* ---------- Pop-up for the next event ---------- */

/** A card for the next event: kind and date, name, place and the Luma link. */
export function NextEventCard({
  event: e,
  onClose,
  className = "",
}: {
  event: SailEvent;
  onClose?: () => void;
  className?: string;
}) {
  return (
    <aside
      aria-label="Next SAIL event"
      className={`relative overflow-hidden border border-rule bg-paper shadow-[0_18px_50px_rgba(0,0,0,0.12)] ${className}`}
    >
      <span
        aria-hidden="true"
        className="draw-in-x absolute inset-x-0 top-0 h-[3px] bg-sail"
        style={{ "--delay": "250ms" } as React.CSSProperties}
      />
      <div className="p-5 pr-12">
        <p className="label flex items-center gap-2.5 text-sail-ink">
          <span className="pulse-dot" aria-hidden="true" />
          {eventKind(e)} · {shortDate(e)}
        </p>
        <p className="mt-3 font-display text-[21px] leading-tight font-semibold tracking-[-0.012em]">{e.name}</p>
        {e.location && <p className="mt-1.5 text-[14px] text-ink-2">{e.location}</p>}
        <p className="mt-4">
          <Button href={e.url} variant="text">
            Register on Luma
          </Button>
        </p>
      </div>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute top-2.5 right-2.5 grid size-9 place-items-center text-[22px] leading-none text-ink-2 transition-colors hover:text-sail-ink"
        >
          ×
        </button>
      )}
    </aside>
  );
}

const DISMISSED_KEY = "sail:closed-event";

/**
 * Slides in at the bottom right a few seconds after a page opens, when an event is
 * coming up on the SAIL Luma calendar. Closing it hides it for that event (remembered
 * in the browser's local storage; nothing is sent anywhere).
 */
export function EventPopup({ events: built }: { events: SailEvent[] }) {
  // The latest list from Luma once it has loaded, the copy from the build until then
  const events = useLiveEvents(built);
  const [next, setNext] = useState<SailEvent | null>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const now = Date.now();
    const upcoming = events
      .filter((e) => new Date(e.endAt ?? e.startAt).getTime() >= now)
      .sort((a, b) => a.startAt.localeCompare(b.startAt))[0];
    if (!upcoming) return;
    let closed: string | null = null;
    try {
      closed = localStorage.getItem(DISMISSED_KEY);
    } catch {}
    if (closed === upcoming.id) return;
    const timer = window.setTimeout(() => {
      setNext(upcoming);
      window.requestAnimationFrame(() => window.requestAnimationFrame(() => setShown(true)));
    }, 2500);
    return () => window.clearTimeout(timer);
  }, [events]);

  if (!next) return null;

  const close = () => {
    setShown(false);
    try {
      localStorage.setItem(DISMISSED_KEY, next.id);
    } catch {}
    window.setTimeout(() => setNext(null), 450);
  };

  return (
    <div
      className={`fixed right-4 bottom-4 z-40 w-[min(340px,calc(100vw-32px))] transition-[opacity,translate] duration-500 ease-[cubic-bezier(0.2,0.75,0.2,1)] sm:right-5 sm:bottom-5 ${
        shown ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0"
      }`}
    >
      <NextEventCard event={next} onClose={close} />
    </div>
  );
}

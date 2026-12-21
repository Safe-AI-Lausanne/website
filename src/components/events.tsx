"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { nameMatches, type EventMatch, type SailEvent } from "@/lib/luma";
import { useLiveEvents } from "@/lib/live-events";
import { nextSeason, site, telegramCta } from "@/content/site";
import { eventKinds } from "@/content/event-kinds";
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
      <ol className="border-t border-rule">
        {past.slice(0, 4).map((e) => (
          <PastRow key={e.id} event={e} showYear />
        ))}
      </ol>
    </>
  );
}

/**
 * The latest past events as cards of the same size, newest first, then a link to all of them on Luma.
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
          <ol className="mt-8 grid border-t border-l border-rule sm:grid-cols-2 lg:grid-cols-3">
            {past.map((e, i) => (
              <PastCard key={e.id} event={e} index={i} />
            ))}
          </ol>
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
 * A past event as a card, all of them the same size: kind and year, the date big, the name (room
 * for two lines) and a short place (one line), linking to the event on Luma. The red lead along the
 * top runs across the card on hover, like the section rules.
 */
function PastCard({ event: e, index }: { event: SailEvent; index: number }) {
  const place = shortPlace(e.location);
  return (
    <li className="border-r border-b border-rule" data-reveal style={{ "--d": index % 3 } as React.CSSProperties}>
      <a
        href={e.url}
        target="_blank"
        rel="noopener noreferrer"
        className="group relative flex h-full flex-col p-6 transition-colors duration-300 hover:bg-mist/70 sm:p-7"
      >
        <span
          aria-hidden="true"
          className="absolute -top-px -left-px h-[3px] w-10 bg-sail transition-[width] duration-500 ease-out-soft group-hover:w-[calc(100%+1px)]"
        />
        <span className="flex items-center justify-between gap-4">
          <span className="label text-sail-ink">{eventKind(e)}</span>
          <span className="label tabular-nums">{year(e)}</span>
        </span>
        <time
          dateTime={e.startAt}
          className="mt-6 block font-display text-[clamp(34px,3.2vw,44px)] leading-none font-medium tracking-[-0.03em] tabular-nums"
        >
          {shortDate(e)}
        </time>
        <span className="mt-4 line-clamp-2 min-h-[2lh] text-[18px] leading-snug font-semibold tracking-[-0.01em] transition-colors duration-300 group-hover:text-sail-ink">
          {e.name}
        </span>
        <span className="mt-auto pt-6">
          <span className="flex items-center justify-between gap-4 border-t border-rule pt-4 text-[14.5px] text-ink-2">
            <span className="line-clamp-1" title={e.location ?? undefined}>
              {place || "\u00a0"}
            </span>
            <span
              aria-hidden="true"
              className="text-sail-ink transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
            >
              ↗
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

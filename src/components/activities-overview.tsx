"use client";

// The Activities page (/activities): a header with the rhythm of the activities, one card per
// activity (with its next date, picked in the browser so it stays right after the build),
// and a "where to start" helper.

import Link from "next/link";
import {
  Fragment,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
} from "react";
import { nameMatches, type SailEvent } from "@/lib/luma";
import { useLiveEvents } from "@/lib/live-events";
import {
  activities,
  cycle,
  datesOnLuma,
  MONTHS_SHOWN,
  rhythm,
  WEEKS_PER_MONTH,
  type Activity,
} from "@/content/activities";
import { lunch } from "@/content/lunch";
import { papersRead, readingGroup } from "@/content/reading-group";
import { Arrow, Checker } from "./blocks";

/** What a card needs to know about an event (the page passes only events that had not ended at build time). */
export type ComingEvent = Pick<
  SailEvent,
  "id" | "name" | "startAt" | "endAt" | "timezone" | "url"
>;

const vars = (v: Record<string, string | number>) => v as CSSProperties;
const pad = (n: number) => String(n).padStart(2, "0");
const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** The details of `when` that the short `cadence` doesn't already say ("In a week with no reading group"). */
function whenDetail(a: Activity) {
  if (!a.when) return datesOnLuma;
  if (!a.when.toLowerCase().startsWith(a.cadence.toLowerCase())) return a.when;
  const rest = a.when.slice(a.cadence.length).replace(/^[\s,;:–-]+/, "");
  return rest ? capitalise(rest) : null;
}

/* ---------- Per-activity look ---------- */

type Look = {
  /** One word, echoing the page headline "Read, meet, listen, eat." */
  verb: string;
  /** The link at the bottom of the card */
  more: string;
  visual: () => ReactNode;
};

const looks: Record<string, Look> = {
  "/reading-group": {
    verb: "Read",
    more: "About the reading group",
    visual: () => <PaperStack />,
  },
  "/ai-safety-series": {
    verb: "Listen",
    more: "About the series",
    visual: () => <TalkPhoto />,
  },
  "/meetups": {
    verb: "Meet",
    more: "About the meetups",
    visual: () => <MeetupTable />,
  },
  "/lunch": {
    verb: "Eat",
    more: "About the lunch",
    visual: () => <LunchTable />,
  },
};

const fallbackLook = (a: Activity): Look => ({
  verb: "",
  more: `More about ${a.name}`,
  visual: () => <CheckerField />,
});

/* ---------- Visuals ---------- */

/** Reading group: a small stack of papers, the top one listing papers the group has read. */
function PaperStack() {
  const [first, ...rest] = papersRead;
  return (
    <div aria-hidden="true" className="absolute inset-0">
      <span className="absolute top-[17%] right-[5%] left-[19%] h-full border border-rule bg-paper" />
      <span className="absolute top-[13%] right-[8.5%] left-[15.5%] h-full border border-rule bg-paper" />
      <div className="absolute top-[9%] right-[12%] left-[12%] h-full border border-rule bg-paper px-[7%] pt-[6%] transition-transform duration-700 ease-out-soft group-hover:-translate-y-2">
        <p className="label flex items-center gap-2 text-[10.5px]">
          <Checker className="shrink-0" />
          Papers we’ve read
        </p>
        {first && (
          <div className="mt-4">
            <p className="font-display text-[clamp(20px,2vw,24px)] leading-[1.1] font-semibold tracking-[-0.015em]">
              {first.title}
            </p>
            {first.venue && (
              <p className="mt-1.5 text-[12px] text-ink-2">{first.venue}</p>
            )}
          </div>
        )}
        <ul className="mt-4 [mask-image:linear-gradient(#000_30%,transparent_95%)]">
          {rest.slice(0, 3).map((p) => (
            <li
              key={p.url}
              className="border-t border-rule py-2 text-[12.5px] leading-snug"
            >
              <span className="line-clamp-1 font-medium">{p.title}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

// Photo from a past talk, in public/ai-safety-series/ (as <name>-800.jpg and <name>-1600.jpg)
const talkPhoto = {
  src: "/ai-safety-series/talk-speaker",
  alt: "A speaker presents “Capability sandbagging vs. safety-critical sandbagging” to a seated audience at the EPFL AI Center",
  caption: "EPFL x MATS Research Talk, 17.11.2026",
};

/** AI Safety Series: a photo from the last talk. */
function TalkPhoto() {
  return (
    <figure className="absolute inset-0">
      {/* eslint-disable-next-line @next/next/no-img-element -- static export */}
      <img
        src={`${talkPhoto.src}-1600.jpg`}
        srcSet={`${talkPhoto.src}-800.jpg 800w, ${talkPhoto.src}-1600.jpg 1600w`}
        sizes="(min-width: 1280px) 384px, (min-width: 768px) 40vw, 100vw"
        width={1600}
        height={1200}
        alt={talkPhoto.alt}
        decoding="async"
        className="size-full object-cover transition-transform duration-[1.2s] ease-out-soft group-hover:scale-[1.035]"
      />
      <figcaption className="absolute bottom-3 left-3 bg-paper px-2.5 py-1.5 text-[12.5px] leading-tight font-medium">
        {talkPhoto.caption}
      </figcaption>
    </figure>
  );
}

const fill = (color: string): CSSProperties => ({
  fill: `var(--color-${color})`,
});

/**
 * Meetups: a table with people (squares) around it, on a dotted floor. Two seats are free;
 * on hover two more people walk over and take them.
 */
function MeetupTable() {
  const S = 16; // a person
  const seat = (cx: number, cy: number) => ({
    x: cx - S / 2,
    y: cy - S / 2,
    width: S,
    height: S,
  });
  const walk = "transition-transform duration-[1.1s] ease-out-soft";
  return (
    <svg
      aria-hidden="true"
      viewBox="60 30 300 225"
      preserveAspectRatio="xMidYMid slice"
      className="absolute inset-0 size-full"
    >
      <defs>
        <pattern
          id="sail-meetup-floor"
          width="20"
          height="20"
          patternUnits="userSpaceOnUse"
        >
          <rect x="9" y="9" width="2" height="2" style={fill("rule")} />
        </pattern>
      </defs>
      <rect width="400" height="300" fill="url(#sail-meetup-floor)" />

      {/* the table */}
      <rect
        x="150"
        y="112"
        width="120"
        height="56"
        style={{ ...fill("paper"), stroke: "var(--color-ink)" }}
        strokeWidth="1.5"
      />

      {/* people already seated */}
      <rect {...seat(210, 90)} style={fill("ink")} />
      <rect {...seat(250, 90)} style={fill("sail")} />
      <rect {...seat(170, 190)} style={fill("ink")} />
      <rect {...seat(250, 190)} style={fill("ink")} />
      <rect {...seat(124, 140)} style={fill("ink")} />
      {/* the checkered mark of the logo, as one of the people */}
      <g transform="translate(202 182)">
        <rect width="8" height="8" style={fill("sail")} />
        <rect x="8" y="8" width="8" height="8" style={fill("sail")} />
        <rect x="8" width="8" height="8" style={fill("ink")} />
        <rect y="8" width="8" height="8" style={fill("ink")} />
      </g>

      {/* free seats */}
      <rect
        {...seat(170, 90)}
        style={{ fill: "none", stroke: "var(--color-ink-2)" }}
        strokeDasharray="3 2.5"
        strokeWidth="1.2"
      />
      <rect
        {...seat(296, 140)}
        style={{ fill: "none", stroke: "var(--color-ink-2)" }}
        strokeDasharray="3 2.5"
        strokeWidth="1.2"
      />

      {/* people arriving */}
      <rect
        {...seat(84, 56)}
        style={fill("sail")}
        className={`${walk} group-hover:translate-x-[86px] group-hover:translate-y-[34px]`}
      />
      <rect
        {...seat(334, 230)}
        style={fill("ink")}
        className={`${walk} delay-150 group-hover:-translate-x-[38px] group-hover:-translate-y-[90px]`}
      />
    </svg>
  );
}

/**
 * Weekly lunch: a long cafeteria table seen from above, people (squares) along both sides, each
 * with the lunch box they brought, and the time. On hover one more person brings theirs to the
 * free seat. Fills its parent (which needs `relative` and, for the hover, `group`).
 */
export function LunchTable() {
  const S = 16; // a person
  const B = { w: 13, h: 9 }; // a lunch box
  const seats = [130, 170, 210, 250, 290];
  const person = (cx: number, cy: number) => ({ x: cx - S / 2, y: cy - S / 2, width: S, height: S });
  const box = (cx: number, cy: number) => ({ x: cx - B.w / 2, y: cy - B.h / 2, width: B.w, height: B.h });
  const boxStyle = { ...fill("paper"), stroke: "var(--color-ink)" };
  // who sits where: [x, colour], "free" for the empty seat
  const top: [number, string][] = [
    [seats[0], "ink"],
    [seats[1], "sail"],
    [seats[2], "ink"],
    [seats[3], "free"],
    [seats[4], "ink"],
  ];
  const bottom: [number, string][] = [
    [seats[0], "ink"],
    [seats[1], "ink"],
    [seats[2], "logo"],
    [seats[3], "sail"],
    [seats[4], "ink"],
  ];
  const walk = "transition-transform duration-[1.1s] ease-out-soft";
  return (
    <svg
      aria-hidden="true"
      viewBox="60 30 300 225"
      preserveAspectRatio="xMidYMid slice"
      className="absolute inset-0 size-full"
    >
      <defs>
        <pattern id="sail-lunch-floor" width="20" height="20" patternUnits="userSpaceOnUse">
          <rect x="9" y="9" width="2" height="2" style={fill("rule")} />
        </pattern>
      </defs>
      <rect width="400" height="300" fill="url(#sail-lunch-floor)" />

      {/* the time, as a tag on the floor */}
      <g transform="translate(78 44)">
        <rect width={lunch.day ? 80 : 58} height="24" style={{ ...fill("paper"), stroke: "var(--color-ink)" }} strokeWidth="1.2" />
        <text
          x={lunch.day ? 40 : 29}
          y="16.5"
          textAnchor="middle"
          style={{ ...fill("ink"), fontFamily: "var(--font-display)", fontWeight: 600 }}
          fontSize="13"
        >
          {lunch.day ? `${lunch.day.slice(0, 3)} ${lunch.time}` : lunch.time}
        </text>
      </g>

      {/* the table */}
      <rect
        x="104"
        y="118"
        width="212"
        height="46"
        style={{ ...fill("paper"), stroke: "var(--color-ink)" }}
        strokeWidth="1.5"
      />

      {/* people along the table, each with a lunch box in front of them */}
      {top.map(([x, who]) =>
        who === "free" ? (
          <rect
            key={`t${x}`}
            {...person(x, 98)}
            style={{ fill: "none", stroke: "var(--color-ink-2)" }}
            strokeDasharray="3 2.5"
            strokeWidth="1.2"
          />
        ) : (
          <g key={`t${x}`}>
            <rect {...person(x, 98)} style={fill(who)} />
            <rect {...box(x, 130)} style={boxStyle} strokeWidth="1.1" />
          </g>
        ),
      )}
      {bottom.map(([x, who]) => (
        <g key={`b${x}`}>
          {who === "logo" ? (
            // the checkered mark of the logo, as one of the people
            <g transform={`translate(${x - 8} 176)`}>
              <rect width="8" height="8" style={fill("sail")} />
              <rect x="8" y="8" width="8" height="8" style={fill("sail")} />
              <rect x="8" width="8" height="8" style={fill("ink")} />
              <rect y="8" width="8" height="8" style={fill("ink")} />
            </g>
          ) : (
            <rect {...person(x, 184)} style={fill(who)} />
          )}
          <rect {...box(x, 152)} style={boxStyle} strokeWidth="1.1" />
        </g>
      ))}

      {/* someone arriving with their lunch box, for the free seat */}
      <g className={`${walk} group-hover:translate-x-[-82px] group-hover:translate-y-[52px]`}>
        <rect {...person(332, 46)} style={fill("sail")} />
        <rect {...box(332, 78)} style={boxStyle} strokeWidth="1.1" />
      </g>
    </svg>
  );
}

/** For an activity added later without a visual of its own: a field of checkered marks. */
function CheckerField() {
  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 [background:conic-gradient(var(--color-sail)_0_25%,transparent_0_50%,var(--color-sail)_0_75%,transparent_0)_0_0/20px_20px] opacity-15"
    />
  );
}

/* ---------- Next date (decided in the browser) ---------- */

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

const part = (iso: string, tz: string, opts: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: tz, ...opts }).format(
    new Date(iso),
  );

/** "Wed 10.12 · 18:30" */
function shortWhen(e: ComingEvent) {
  const weekday = part(e.startAt, e.timezone, { weekday: "short" });
  const date = part(e.startAt, e.timezone, {
    day: "2-digit",
    month: "2-digit",
  }).replace("/", ".");
  const time = part(e.startAt, e.timezone, {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  return `${weekday} ${date} · ${time}`;
}

function NextDate({
  activity,
  events,
  now,
}: {
  activity: Activity;
  events: ComingEvent[];
  now: number;
}) {
  const next = events
    .filter(
      (e) =>
        nameMatches(e.name, activity.match) &&
        new Date(e.endAt ?? e.startAt).getTime() >= now,
    )
    .sort((a, b) => a.startAt.localeCompare(b.startAt))[0];
  if (!next) return null;
  const live = new Date(next.startAt).getTime() <= now;
  return (
    <a
      href={next.url}
      target="_blank"
      rel="noopener noreferrer"
      className="relative z-10 mt-6 flex items-center justify-between gap-4 border border-rule px-4 py-3 transition-colors duration-300 hover:border-ink"
    >
      <span>
        <span className="label block text-sail-ink">
          {live ? "Happening now" : "Next date"}
        </span>
        <span className="mt-0.5 block font-semibold tabular-nums">
          {shortWhen(next)}
        </span>
      </span>
      <span className="text-[14px] font-semibold whitespace-nowrap">
        Register <span className="text-sail-ink">↗</span>
      </span>
      <span className="sr-only"> on Luma: {next.name}</span>
    </a>
  );
}

/* ---------- Cards ---------- */

function ActivityCard({
  activity: a,
  index,
  events,
  now,
}: {
  activity: Activity;
  index: number;
  events: ComingEvent[];
  now: number;
}) {
  const look = looks[a.href] ?? fallbackLook(a);
  return (
    <article
      className="group relative outline-offset-[6px] outline-sail-ink has-[[data-card-link]:focus-visible]:outline-2 md:grid md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-x-8 xl:flex xl:flex-col"
      data-reveal
      style={vars({ "--d": index })}
    >
      <div className="relative aspect-[4/3] w-full self-start overflow-hidden bg-mist">
        {look.visual()}
      </div>

      <div className="flex flex-1 flex-col pt-6 md:pt-1 xl:pt-7">
        <p className="flex items-center gap-3 text-[14px] font-semibold">
          <span className="text-sail-ink tabular-nums">{pad(index + 1)}</span>
          <span aria-hidden="true" className="h-px flex-1 bg-rule" />
          {look.verb && <span className="label">{look.verb}</span>}
        </p>
        <h3 className="mt-4 text-[clamp(28px,2.6vw,34px)] leading-[1.05] font-semibold tracking-[-0.02em]">
          <Link
            href={a.href}
            data-card-link
            className="transition-colors duration-300 group-hover:text-sail-ink after:absolute after:inset-0 focus-visible:outline-none"
          >
            {a.name}
          </Link>
        </h3>
        <div className="mt-5 flex gap-3 border-y border-rule py-4">
          <Checker className="mt-[9px] shrink-0" />
          <p>
            <span className="block font-display text-[clamp(24px,2.2vw,28px)] leading-[1.1] font-semibold tracking-[-0.018em]">
              {a.cadence}
            </span>
            {whenDetail(a) && (
              <span className="mt-1 block text-[15px] text-ink-2">
                {whenDetail(a)}
              </span>
            )}
          </p>
        </div>
        <p className="mt-4 text-[16px] text-ink-2">{a.summary}</p>
        <NextDate activity={a} events={events} now={now} />
        <p aria-hidden="true" className="mt-auto pt-7">
          <span className="text-action">
            {look.more} <Arrow href={a.href} />
          </span>
        </p>
      </div>
    </article>
  );
}

/** The activities side by side (stacked, picture beside the text, on tablets). */
export function ActivityCards({
  events: built,
  builtAt,
}: {
  events: ComingEvent[];
  builtAt: string;
}) {
  // The latest list from Luma once it has loaded, the copy from the build until then
  const events = useLiveEvents(built);
  const now = useNow(builtAt);
  return (
    <div className="grid gap-y-16 md:gap-y-14 xl:grid-cols-4 xl:gap-x-6">
      {activities.map((a, i) => (
        <ActivityCard
          key={a.href}
          activity={a}
          index={i}
          events={events}
          now={now}
        />
      ))}
    </div>
  );
}

/* ---------- Where to start ---------- */

// Ordered from no preparation at all to reading a paper first.
const starts: {
  href: string;
  question: string;
  preparation: string;
  note?: string;
}[] = [
  {
    href: "/lunch",
    question: "Want to start with lunch?",
    preparation: "Bring your own food",
  },
  {
    href: "/meetups",
    question: "Want to meet people first?",
    preparation: "No preparation",
  },
  {
    href: "/ai-safety-series",
    question: "Want to hear from experts?",
    preparation: "No preparation",
  },
  {
    href: "/reading-group",
    question: "Want to dig into a paper together?",
    preparation: "Read the paper first",
    note: readingGroup.format,
  },
];

/** "If you want to … → start with …", one block per activity, linking to its page. */
export function WhereToStart() {
  const rows = starts.flatMap((s) => {
    const a = activities.find((x) => x.href === s.href);
    return a ? [{ ...s, activity: a }] : [];
  });
  return (
    <ul className="grid border-t border-l border-rule lg:grid-cols-4 lg:grid-rows-[auto_auto]">
      {rows.map((r, i) => (
        <li
          key={r.href}
          className="flex border-r border-b border-rule lg:row-span-2 lg:grid lg:grid-rows-subgrid"
          data-reveal
          style={vars({ "--d": i })}
        >
          <Link
            href={r.href}
            className="group flex w-full flex-col gap-y-6 bg-paper p-6 transition-colors duration-300 hover:bg-mist sm:p-8 md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:gap-x-8 lg:row-span-2 lg:grid-cols-1 lg:grid-rows-subgrid lg:gap-y-10"
          >
            <span>
              <span aria-hidden="true" className="slab-line" />
              <span className="mt-6 block font-display text-[clamp(23px,2.1vw,28px)] leading-[1.15] font-medium tracking-[-0.018em]">
                {r.question}
              </span>
            </span>
            <span className="mt-auto block md:mt-0">
              <span className="tag">{r.preparation}</span>
              <span className="mt-4 flex items-baseline justify-between gap-4">
                <span className="font-display text-[22px] leading-tight font-semibold tracking-[-0.012em] text-sail-ink">
                  <span className="sr-only">Start with </span>
                  {r.activity.name}
                </span>
                <span
                  aria-hidden="true"
                  className="text-[20px] leading-none transition duration-300 group-hover:translate-x-1 group-hover:text-sail-ink"
                >
                  →
                </span>
              </span>
              <span className="mt-1.5 block text-[15px] text-ink-2">
                {r.note ?? `${r.activity.short}.`}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/* ---------- Rhythm ---------- */

/** How each activity's mark looks in the chart; an activity not listed gets the last one. */
const markLooks: Record<string, string> = {
  "/reading-group": "size-2 bg-ink sm:size-2.5",
  "/ai-safety-series": "size-2.5 bg-sail sm:size-3.5",
  "/meetups": "size-2.5 border-2 border-ink bg-paper sm:size-3.5",
  "/lunch": "size-1.5 border-[1.5px] border-sail bg-paper sm:size-2",
};
const otherMark = "size-2.5 bg-ink-2 sm:size-3";

/**
 * How often each activity happens and how they fit together over four months, week by week, from
 * each activity's `weeks`: the reading group every two weeks, talks and meetups in alternate months,
 * and lunch every week. Schematic, not a calendar (no dates).
 */
export function RhythmChart({ delay = 0 }: { delay?: number }) {
  const weeks = cycle.map((_, w) => w);
  const months = Array.from({ length: MONTHS_SHOWN }, (_, m) => m);
  // a firmer line where a month starts
  const edge = (w: number) => (w % WEEKS_PER_MONTH === 0 ? "border-l border-ink-2/60" : "border-l border-rule/70");
  const cols = { gridTemplateColumns: `repeat(${weeks.length}, minmax(0, 1fr))` };
  const row =
    "grid grid-cols-[minmax(0,8.5rem)_minmax(0,1fr)] items-center gap-x-4 sm:grid-cols-[10rem_minmax(0,1fr)]";
  return (
    <figure>
      <div className="border-t-2 border-ink">
        <div className={`${row} pt-3 pb-2`} aria-hidden="true">
          <span className="label">How often</span>
          <span className="grid" style={{ gridTemplateColumns: `repeat(${MONTHS_SHOWN}, minmax(0, 1fr))` }}>
            {months.map((m) => (
              <span
                key={m}
                className="border-l border-ink-2/60 pl-2 text-[11px] font-semibold tracking-[0.08em] text-ink-2 uppercase"
              >
                <span className="max-sm:hidden">Month </span>
                {m + 1}
              </span>
            ))}
          </span>
        </div>
        <ul>
          {activities.map((a, i) => (
            <li key={a.href} className={`${row} border-t border-rule py-3.5`}>
              <Link href={a.href} className="group/row leading-tight">
                <span className="block text-[15px] font-semibold transition-colors group-hover/row:text-sail-ink">
                  {a.name}
                </span>
                <span className="mt-0.5 block text-[14px] text-ink-2">
                  {a.cadence}
                </span>
              </Link>
              <span
                aria-hidden="true"
                className="relative grid h-7"
                style={cols}
              >
                <span className="absolute inset-x-0 top-1/2 h-px bg-rule" />
                {weeks.map((w) => (
                  <span key={w} className={`relative ${edge(w)}`}>
                    {a.weeks.includes(w + 1) && (
                      <span
                        className={`pop-in absolute top-1/2 left-1/2 -translate-1/2 ${markLooks[a.href] ?? otherMark}`}
                        style={vars({
                          "--delay": `${delay + Math.round((w + 0.5) * 50) + i * 60}ms`,
                        })}
                      />
                    )}
                  </span>
                ))}
              </span>
            </li>
          ))}
        </ul>
      </div>
      <figcaption className="mt-1 border-t border-rule pt-3 text-[14px] leading-relaxed text-ink-2">
        {rhythm} {datesOnLuma}
      </figcaption>
    </figure>
  );
}

/* ---------- Page header ---------- */

/** Headline words that rise into place one after the other (as in PageHeader). */
function RiseWords({ text }: { text: string }) {
  const words = text.split(" ");
  return words.map((w, i) => (
    <Fragment key={i}>
      <span className="rise-word">
        <span style={vars({ "--i": i })}>{w}</span>
      </span>
      {i < words.length - 1 && " "}
    </Fragment>
  ));
}

/**
 * The page header, like PageHeader (breadcrumb, a headline that rises in, the lead and actions, and a
 * rule that draws across), with the rhythm of the activities beside it so how often each one
 * happens is clear on arrival. The page adds the breadcrumb's structured data.
 */
export function ActivitiesHero({
  title,
  lead,
  actions,
}: {
  title: string;
  lead: ReactNode;
  actions?: ReactNode;
}) {
  // What follows the headline comes in once its words have risen (ms)
  const after = (extra = 0) => 260 + title.split(" ").length * 55 + extra;
  return (
    <header className="relative">
      <div className="wrap pt-7 pb-16 sm:pb-20 lg:pb-24">
        <nav aria-label="Breadcrumb" className="fade-in text-[13px] text-ink-2">
          <ol className="flex items-center gap-2">
            <li>
              <Link href="/" className="transition-colors hover:text-sail-ink">
                SAIL
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li aria-current="page" className="text-ink">
              Activities
            </li>
          </ol>
        </nav>
        <div className="mt-14 grid gap-x-6 sm:mt-20 lg:grid-cols-12">
          <div className="lg:col-span-6 lg:row-start-1 lg:self-end">
            <h1>
              <RiseWords text={title} />
            </h1>
            <p
              className="lead fade-in mt-7 max-w-xl"
              style={vars({ "--delay": `${after()}ms` })}
            >
              {lead}
            </p>
          </div>
          <div
            className="fade-in mt-12 lg:col-span-6 lg:row-span-2 lg:row-start-1 lg:mt-0 lg:self-end xl:col-span-5 xl:col-start-8"
            style={vars({ "--delay": `${after(250)}ms` })}
          >
            <RhythmChart delay={after(450)} />
          </div>
          {actions && (
            <div
              className="fade-in mt-10 flex flex-wrap items-center gap-x-6 gap-y-4 lg:col-span-6 lg:row-start-2 lg:mt-9"
              style={vars({ "--delay": `${after(150)}ms` })}
            >
              {actions}
            </div>
          )}
        </div>
      </div>
      <div aria-hidden="true" className="relative h-px">
        <span
          className="draw-in-x absolute inset-0 bg-rule"
          style={vars({ "--delay": "250ms" })}
        />
        <span className="draw-in-x lead-in absolute -top-px left-0 h-[3px] bg-sail" />
      </div>
    </header>
  );
}

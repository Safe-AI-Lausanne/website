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
import { readingGroup } from "@/content/reading-group";
import { Arrow, Checker } from "./blocks";

/** What a card needs to know about an event (the page passes only events that had not ended at build time). */
export type ComingEvent = Pick<
  SailEvent,
  "id" | "name" | "startAt" | "endAt" | "timezone" | "url"
>;

const vars = (v: Record<string, string | number>) => v as CSSProperties;
const pad = (n: number) => String(n).padStart(2, "0");
const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** The line under how often on a card: what the `when` adds to `cadence`, else that dates are announced on Luma and Telegram. */
function whenDetail(a: Activity) {
  if (!a.when) return datesOnLuma;
  if (!a.when.toLowerCase().startsWith(a.cadence.toLowerCase())) return a.when;
  const rest = a.when.slice(a.cadence.length).replace(/^[\s,;:–-]+/, "");
  return rest ? capitalise(rest) : null;
}

/* ---------- Per-activity look ---------- */

type Look = {
  /** One word, echoing the page headline "Read, listen, meet." */
  verb: string;
  /** The link at the bottom of the card */
  more: string;
  visual: () => ReactNode;
};

const looks: Record<string, Look> = {
  "/reading-group": {
    verb: "Read",
    more: "About the reading group",
    visual: () => <ReadingScene />,
  },
  "/ai-safety-series": {
    verb: "Listen",
    more: "About the series",
    visual: () => <TalkScene />,
  },
  "/meetups": {
    verb: "Meet",
    more: "About the meetups",
    visual: () => <MeetupTable />,
  },
};

const fallbackLook = (a: Activity): Look => ({
  verb: "",
  more: `More about ${a.name}`,
  visual: () => <CheckerField />,
});

/* ---------- Visuals ---------- */

/**
 * Reading group: the paper on the table and the group around it, each with a copy. One line
 * after another is marked in red, with a tick in the margin, and someone at the table speaks up
 * about it; then the paper is clean again for the next session.
 */
function ReadingScene() {
  const S = 16; // a person
  const ink = fill("ink");
  const lineY = (i: number) => 112 + i * 16;
  const widths = [92, 84, 96, 70, 88, 80, 94, 60];
  // the lines marked, one after another, and who at the table speaks up about each
  const marks = [
    { line: 1, by: 3 },
    { line: 4, by: 1 },
    { line: 6, by: 5 },
  ];
  const people = [
    { x: 100, y: 96 },
    { x: 100, y: 152 },
    { x: 100, y: 208 },
    { x: 300, y: 96 },
    { x: 300, y: 152 },
    { x: 300, y: 208 },
  ];
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 400 300"
      preserveAspectRatio="xMidYMid slice"
      className="absolute inset-0 size-full"
    >
      <defs>
        <pattern id="sail-reading-floor" width="20" height="20" patternUnits="userSpaceOnUse">
          <rect x="9" y="9" width="2" height="2" style={fill("rule")} />
        </pattern>
      </defs>
      <rect width="400" height="300" fill="url(#sail-reading-floor)" />

      {/* the paper, on two sheets behind it */}
      <rect x="148" y="52" width="120" height="216" style={{ ...fill("paper"), stroke: "var(--color-rule)" }} />
      <rect x="144" y="48" width="120" height="216" style={{ ...fill("paper"), stroke: "var(--color-rule)" }} />
      <rect x="140" y="44" width="120" height="216" style={{ ...fill("paper"), stroke: "var(--color-ink)" }} strokeWidth="1.5" />
      <rect x="140" y="43" width="30" height="3" style={fill("sail")} />
      <g transform="translate(152 58)">
        <rect width="5" height="5" style={fill("sail")} />
        <rect x="5" y="5" width="5" height="5" style={fill("sail")} />
        <rect x="5" width="5" height="5" style={ink} />
        <rect y="5" width="5" height="5" style={ink} />
      </g>
      <rect x="152" y="76" width="72" height="7" style={ink} />
      <rect x="152" y="89" width="40" height="3" style={fill("ink-2")} />

      {/* the marks: behind the text lines */}
      {marks.map((m, k) => (
        <g key={k}>
          <rect
            className={`rg-mark rg-mark-${k}`}
            x="149"
            y={lineY(m.line) - 3.5}
            width={widths[m.line] + 6}
            height="9"
            style={{ fill: "color-mix(in srgb, var(--color-sail) 26%, transparent)" }}
          />
          <rect className={`rg-tick rg-tick-${k}`} x="143.5" y={lineY(m.line) - 3} width="3" height="8" style={fill("sail")} />
        </g>
      ))}
      {widths.map((w, i) => (
        <rect key={i} x="152" y={lineY(i)} width={w} height="2.5" style={fill("ink-2")} />
      ))}

      {/* the group around the table, each with a copy */}
      {people.map((p, i) => {
        const left = p.x < 200;
        const copy = { x: left ? p.x + 14 : p.x - 24, y: p.y - 7, width: 10, height: 14 };
        return (
          <g key={i}>
            <rect {...copy} style={{ ...fill("paper"), stroke: "var(--color-ink-2)" }} strokeWidth="1" />
            <rect x={copy.x + 2} y={copy.y + 3} width="6" height="1.2" style={fill("ink-2")} />
            <rect x={copy.x + 2} y={copy.y + 6} width="5" height="1.2" style={fill("ink-2")} />
            {i === 5 ? (
              // the checkered mark of the logo, as one of the people
              <g transform={`translate(${p.x - S / 2} ${p.y - S / 2})`}>
                <rect width="8" height="8" style={fill("sail")} />
                <rect x="8" y="8" width="8" height="8" style={fill("sail")} />
                <rect x="8" width="8" height="8" style={ink} />
                <rect y="8" width="8" height="8" style={ink} />
              </g>
            ) : (
              <rect x={p.x - S / 2} y={p.y - S / 2} width={S} height={S} style={fill(i === 0 ? "sail" : "ink")} />
            )}
          </g>
        );
      })}

      {/* who speaks up about each mark: a dotted line to it, and a speech bubble */}
      {marks.map((m, k) => {
        const p = people[m.by];
        const left = p.x < 200;
        const bx = p.x + 2;
        const by = p.y - 10;
        return (
          <g key={k} className="rg-say" style={vars({ "--i": k })}>
            <line
              x1={left ? p.x + 26 : p.x - 26}
              y1={p.y}
              x2={left ? 140 : 260}
              y2={lineY(m.line)}
              style={{ stroke: "var(--color-sail)" }}
              strokeWidth="1"
              strokeDasharray="2 2.5"
            />
            <path
              d={`M${bx - 4} ${by - 18} h22 v12 h-16 l-4 5 v-5 h-2 z`}
              style={{ ...fill("paper"), stroke: "var(--color-ink)" }}
              strokeWidth="1"
            />
            {[0, 1, 2].map((d) => (
              <rect key={d} x={bx + 1 + d * 5} y={by - 13} width="2" height="2" style={ink} />
            ))}
          </g>
        );
      })}
    </svg>
  );
}

/**
 * AI Safety Series: a talk. The speaker (red) stands at the lectern beside the screen and the
 * audience sits in rows. The slides change every few seconds: points that build up, a chart
 * whose bars grow, then questions, when someone in the audience raises a hand.
 */
function TalkScene() {
  const P = 12; // a person in the audience
  const cols = [140, 166, 192, 218, 244, 270, 296];
  const rows = [198, 226, 254];
  const empty = new Set(["1-1", "2-5", "0-6"]);
  const asker = "0-4"; // raises a hand at question time
  const logo = "2-3"; // the checkered mark of the logo, as one of the people
  const ink = fill("ink");
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 400 300"
      preserveAspectRatio="xMidYMid slice"
      className="absolute inset-0 size-full"
    >
      <defs>
        <pattern id="sail-talk-floor" width="20" height="20" patternUnits="userSpaceOnUse">
          <rect x="9" y="9" width="2" height="2" style={fill("rule")} />
        </pattern>
      </defs>
      <rect width="400" height="300" fill="url(#sail-talk-floor)" />

      {/* the screen */}
      <rect x="125" y="34" width="190" height="112" style={{ ...fill("paper"), stroke: "var(--color-ink)" }} strokeWidth="1.5" />
      <g transform="translate(137 46)">
        <rect width="6" height="6" style={fill("sail")} />
        <rect x="6" y="6" width="6" height="6" style={fill("sail")} />
        <rect x="6" width="6" height="6" style={ink} />
        <rect y="6" width="6" height="6" style={ink} />
      </g>
      {[0, 1, 2].map((k) => (
        <rect key={k} x={285 + k * 8} y="48" width="5" height="5" style={fill("rule")} />
      ))}

      {/* slide 1: points that build up */}
      <g className="ts-slide ts-slide-1">
        <rect x="285" y="48" width="5" height="5" style={fill("sail")} />
        <rect x="137" y="68" width="96" height="7" style={ink} />
        {[0, 1, 2].map((i) => (
          <g key={i}>
            <rect x="137" y={88 + i * 14} width="4" height="4" style={fill("sail")} />
            <rect
              className="ts-line"
              x="147"
              y={88 + i * 14}
              width={[124, 100, 112][i]}
              height="4"
              style={{ ...fill("ink-2"), ...vars({ "--i": i }) }}
            />
          </g>
        ))}
      </g>

      {/* slide 2: a chart */}
      <g className="ts-slide ts-slide-2">
        <rect x="293" y="48" width="5" height="5" style={fill("sail")} />
        <rect x="137" y="68" width="70" height="7" style={ink} />
        <rect x="137" y="132" width="166" height="1.5" style={fill("ink-2")} />
        {[18, 30, 24, 40, 50].map((h, i) => (
          <rect
            key={i}
            className="ts-bar"
            x={152 + i * 28}
            y={132 - h}
            width="16"
            height={h}
            style={{ ...fill(i === 4 ? "sail" : "ink"), ...vars({ "--i": i }) }}
          />
        ))}
      </g>

      {/* slide 3: questions */}
      <g className="ts-slide ts-slide-3">
        <rect x="301" y="48" width="5" height="5" style={fill("sail")} />
        <g className="ts-bubble">
          <path
            d="M178 66 h84 v42 h-46 l-10 10 v-10 h-28 z"
            style={{ ...fill("paper"), stroke: "var(--color-ink)" }}
            strokeWidth="1.5"
            strokeLinejoin="miter"
          />
          {[0, 1, 2].map((i) => (
            <circle key={i} className="ts-dot" cx={206 + i * 14} cy="87" r="3.5" style={{ ...fill("sail"), ...vars({ "--i": i }) }} />
          ))}
        </g>
      </g>

      {/* the speaker, behind the lectern */}
      <rect className="ts-speaker" x="88" y="112" width="16" height="16" style={fill("sail")} />
      <rect x="82" y="124" width="28" height="22" style={{ ...fill("paper"), stroke: "var(--color-ink)" }} strokeWidth="1.5" />

      {/* the audience */}
      {rows.map((y, r) =>
        cols.map((x, c) => {
          const key = `${r}-${c}`;
          const box = { x: x - P / 2, y: y - P / 2, width: P, height: P };
          if (empty.has(key))
            return (
              <rect key={key} {...box} style={{ fill: "none", stroke: "var(--color-ink-2)" }} strokeDasharray="3 2.5" strokeWidth="1.2" />
            );
          if (key === logo)
            return (
              <g key={key} transform={`translate(${box.x} ${box.y})`}>
                <rect width="6" height="6" style={fill("sail")} />
                <rect x="6" y="6" width="6" height="6" style={fill("sail")} />
                <rect x="6" width="6" height="6" style={ink} />
                <rect y="6" width="6" height="6" style={ink} />
              </g>
            );
          return (
            <Fragment key={key}>
              {key === asker && <rect className="ts-hand" x={x - 2} y={y - P / 2 - 9} width="4" height="7" style={fill("sail")} />}
              <rect {...box} style={ink} />
            </Fragment>
          );
        }),
      )}
    </svg>
  );
}

const fill = (color: string): CSSProperties => ({
  fill: `var(--color-${color})`,
});

/**
 * Meetups: a table with people (squares) around it, on a dotted floor. Two people walk over and
 * take the free seats, then conversations start around the table, one after another.
 */
export function MeetupTable() {
  const S = 16; // a person
  const seat = (cx: number, cy: number) => ({
    x: cx - S / 2,
    y: cy - S / 2,
    width: S,
    height: S,
  });
  // A speech bubble with three dots, its tail at (x, y): above someone's head
  const bubble = (x: number, y: number, i: number) => (
    <g className="mt-talk" style={vars({ "--i": i })}>
      <path
        d={`M${x - 4} ${y - 18} h22 v12 h-16 l-4 5 v-5 h-2 z`}
        style={{ ...fill("paper"), stroke: "var(--color-ink)" }}
        strokeWidth="1"
      />
      {[0, 1, 2].map((k) => (
        <rect key={k} x={x + 1 + k * 5} y={y - 13} width="2" height="2" style={fill(i === 1 ? "sail" : "ink")} />
      ))}
    </g>
  );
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

      {/* free seats, until the two people below take them */}
      <rect
        {...seat(170, 90)}
        style={{ fill: "none", stroke: "var(--color-ink-2)" }}
        strokeDasharray="3 2.5"
        strokeWidth="1.2"
        className="mt-free"
      />
      <rect
        {...seat(296, 140)}
        style={{ fill: "none", stroke: "var(--color-ink-2)" }}
        strokeDasharray="3 2.5"
        strokeWidth="1.2"
        className="mt-free"
      />

      {/* people arriving: drawn in their seats, and walking there from (84, 56) and (334, 230) */}
      <rect {...seat(170, 90)} style={fill("sail")} className="mt-arrive mt-arrive-1" />
      <rect {...seat(296, 140)} style={fill("ink")} className="mt-arrive mt-arrive-2" />

      {/* conversations */}
      {bubble(258, 82, 0)}
      {bubble(130, 132, 1)}
      {bubble(302, 132, 2)}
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
        <p className="mt-4 text-[16px] text-ink-2">{a.description}</p>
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
    <div className="grid gap-y-16 md:gap-y-14 xl:grid-cols-3 xl:gap-x-6">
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
    <ul className="grid border-t border-l border-rule lg:grid-cols-3 lg:grid-rows-[auto_auto]">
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
};
const otherMark = "size-2.5 bg-ink-2 sm:size-3";

/**
 * How often each activity happens and how they fit together over four months, week by week, from
 * each activity's `weeks`: the reading group every two weeks, a talk and a meetup every month.
 * Schematic, not a calendar (no dates).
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
        {/* On touch screens the link gets a target about 40px tall (the text stays where it is) */}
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

// SAIL's regular activities: the Activities menu, the Activities page and the home page list them.
// Each one also has its own page (src/app/<page>/page.tsx).
//
// `match` picks the activity's events from the Luma calendar: an event belongs to it when its name
// contains this text (case-insensitive), or one of these. Name Luma events accordingly,
// e.g. "AI Safety Series: <title>", or add an event's name to the list.

import type { EventMatch } from "@/lib/luma";

export type Activity = {
  name: string;
  href: string;
  /** One line, for the menu */
  short: string;
  /** One or two short sentences, for the home page and the activity's own page */
  summary: string;
  /** What it is, in two or three lines, on its card on the Activities page */
  description: string;
  /** How often, in a few words, for menus and cards: "Every two weeks" */
  cadence: string;
  /** How often and when, in full */
  when?: string;
  /**
   * The weeks it falls in over four months of four weeks, for the schedule graphics: 1–4 are the
   * first month, 5–8 the second, and so on. [2, 10] is the second week of months 1 and 3.
   */
  weeks: number[];
  match: EventMatch;
};

export const activities: Activity[] = [
  {
    name: "Reading group",
    href: "/reading-group",
    short: "A recent paper, discussed together",
    summary: "A recent AI safety paper, discussed together. Reading it is all the preparation you need.",
    description:
      "A recent AI safety paper, presented by one of us, then discussed together. Skimming it beforehand is enough.",
    cadence: "Every two weeks",
    weeks: [1, 3, 5, 7, 9, 11, 13, 15],
    match: "reading group",
  },
  {
    name: "AI Safety Series",
    href: "/ai-safety-series",
    short: "Talks by experts in AI safety",
    summary: "An expert in AI safety gives a talk, then takes your questions. Open to everyone.",
    description:
      "A researcher or specialist in AI safety talks about their work, then takes questions from the room. Free, in English and open to everyone.",
    cadence: "Every month",
    weeks: [2, 6, 10, 14],
    // (the EPFL x MATS Research Talk, November 2026, was part of the series)
    match: ["ai safety series", "epfl x mats research talk"],
  },
  {
    name: "Meetups",
    href: "/meetups",
    short: "Relaxed evenings, just to hang out",
    // A no-break space before the last word, so "background." never sits alone on a line (phones)
    summary: "A relaxed evening in Lausanne with no agenda. Just come and talk, whatever your\u00a0background.",
    description:
      "A relaxed evening to meet others who care about AI safety. Share what you’re reading or working on, and find people to work with.",
    cadence: "Every month",
    weeks: [4, 8, 12, 16],
    match: "meetup",
  },
];

/** The rhythm of the year, in one line: the reading group every two weeks, a talk and a meetup every month */
export const rhythm =
  "The reading group meets every two weeks, and every month there is a talk in the AI Safety Series and a meetup.";

/** The graphics show four months of four weeks */
export const WEEKS_PER_MONTH = 4;
export const MONTHS_SHOWN = 4;

/** What is on in each week of those four months, in order: cycle[0] is week 1 of month 1 */
export const cycle: Activity[][] = Array.from({ length: WEEKS_PER_MONTH * MONTHS_SHOWN }, (_, i) =>
  activities.filter((a) => a.weeks.includes(i + 1)),
);

/** Where the exact dates are */
export const datesOnLuma = "Dates are announced on Luma and Telegram.";

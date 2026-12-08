// SAIL's regular activities: the Activities menu, the Activities page and the home page list them.
// Each one also has its own page (src/app/<page>/page.tsx).
//
// `match` picks the activity's events from the Luma calendar: an event belongs to it when its name
// contains this text (case-insensitive), or one of these. Name Luma events accordingly,
// e.g. "AI Safety Series: <title>", or add an event's name to the list.

import type { EventMatch } from "@/lib/luma";
import { lunch, lunchEvery, lunchWhen } from "./lunch";
import { readingGroup } from "./reading-group";

export type Activity = {
  name: string;
  href: string;
  /** One line, for the menu */
  short: string;
  /** Two or three lines, for the home and Activities pages */
  summary: string;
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
    summary: "Every other Wednesday we discuss a recent AI safety paper. Reading it is the only preparation.",
    cadence: "Every two weeks",
    when: readingGroup.when,
    weeks: [1, 3, 5, 7, 9, 11, 13, 15],
    match: "reading group",
  },
  {
    name: "AI Safety Series",
    href: "/ai-safety-series",
    short: "Talks by experts in AI safety",
    summary:
      "Every two months we invite an expert in AI safety, a researcher or specialist with experience in the field, to give a talk, followed by questions and discussion. Open to everyone.",
    cadence: "Every two months",
    when: "Every two months, taking turns with the meetups",
    weeks: [2, 10],
    // (the EPFL x MATS Research Talk, November 2026, was part of the series)
    match: ["ai safety series", "epfl x mats research talk"],
  },
  {
    name: "Meetups",
    href: "/meetups",
    short: "Relaxed evenings, just to hang out",
    summary:
      "Relaxed evenings with no agenda, just to hang out: meet other people in Lausanne who care about AI safety, whatever your background.",
    cadence: "Every two months",
    when: "Every two months, taking turns with the AI Safety Series",
    weeks: [6, 14],
    match: "meetup",
  },
  {
    name: "Weekly lunch",
    href: "/lunch",
    short: "Lunch together, bring your own food",
    summary: `${lunchEvery.charAt(0).toUpperCase()}${lunchEvery.slice(1)} at ${lunch.time} we have lunch together at the ${lunch.place}, ${lunch.campus}. Bring your own food and join us.`,
    cadence: "Every week",
    when: `Every week, ${lunchWhen}, ${lunch.place}, ${lunch.campus}`,
    weeks: Array.from({ length: 16 }, (_, i) => i + 1),
    match: "lunch",
  },
];

/**
 * The rhythm of the year, in one line: the reading group every two weeks, talks and meetups in
 * alternate months, so there is one or the other every month, and lunch every week
 */
export const rhythm =
  "The reading group meets every two weeks. The AI Safety Series and the meetups take turns, each every two months, so there is one or the other every month. And there is lunch together every week.";

/** The graphics show four months of four weeks */
export const WEEKS_PER_MONTH = 4;
export const MONTHS_SHOWN = 4;

/** What is on in each week of those four months, in order: cycle[0] is week 1 of month 1 */
export const cycle: Activity[][] = Array.from({ length: WEEKS_PER_MONTH * MONTHS_SHOWN }, (_, i) =>
  activities.filter((a) => a.weeks.includes(i + 1)),
);

/** Where the exact dates are */
export const datesOnLuma = "Dates are announced on Luma and Telegram.";

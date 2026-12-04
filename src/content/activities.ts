// SAIL's regular activities: the Activities menu, the Activities page and the home page list them.
// Each one also has its own page (src/app/<page>/page.tsx).
//
// `match` picks the activity's events from the Luma calendar: an event belongs to it when its name
// contains this text (case-insensitive), or one of these. Name Luma events accordingly,
// e.g. "AI Safety Series: <title>", or add an event's name to the list.

import type { EventMatch } from "@/lib/luma";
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
    match: "reading group",
  },
  {
    name: "AI Safety Series",
    href: "/ai-safety-series",
    short: "Talks by experts in AI safety",
    summary:
      "Every two months we invite an expert in AI safety, a researcher or specialist with experience in the field, to give a talk, followed by questions and discussion. Open to everyone.",
    cadence: "Every two months",
    when: "Every two months, alternating with the meetups",
    // (the EPFL x MATS Research Talk, November 2026, was part of the series)
    match: ["ai safety series", "epfl x mats research talk"],
  },
  {
    name: "Meetups",
    href: "/meetups",
    short: "Informal evenings, no agenda",
    summary:
      "Informal evenings with no agenda: come and meet other people in Lausanne who care about AI safety, whatever your background.",
    cadence: "Every two months",
    when: "Every two months, alternating with the AI Safety Series",
    match: "meetup",
  },
];

/** The rhythm of the year, in one line: talks and meetups alternate, so there is one or the other every month */
export const rhythm =
  "The reading group meets every two weeks. The AI Safety Series and the meetups take turns, each every two months, so there is one or the other every month.";

/** Where the exact dates are */
export const datesOnLuma = "Dates are announced on Luma and Telegram.";

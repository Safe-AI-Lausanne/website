// SAIL's regular activities: the Activities menu, the Activities page and the home page list them.
// Each one also has its own page (src/app/<page>/page.tsx).
//
// `match` picks the activity's events from the Luma calendar: an event belongs to it when its name
// contains this text (case-insensitive), or one of these. Name Luma events accordingly,
// e.g. "AI Safety Series: <title>", or add an event's name to the list.

import type { EventMatch } from "@/lib/luma";
import { lunch } from "./lunch";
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
  /** The weeks of a four-week month it falls in (1–4), for the rhythm graphics: [2] is the second week of each month */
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
    weeks: [1, 3],
    match: "reading group",
  },
  {
    name: "AI Safety Series",
    href: "/ai-safety-series",
    short: "Monthly talks by experts in AI safety",
    summary:
      "Once a month we invite an expert in AI safety, a researcher or specialist with experience in the field, to give a talk, followed by questions and discussion. Open to everyone.",
    cadence: "Every month",
    when: "Every month, in a week with no reading group",
    weeks: [2],
    // (the EPFL x MATS Research Talk, November 2026, was part of the series)
    match: ["ai safety series", "epfl x mats research talk"],
  },
  {
    name: "Meetups",
    href: "/meetups",
    short: "Informal evenings, no agenda",
    summary:
      "Informal evenings with no agenda: come and meet other people in Lausanne who care about AI safety, whatever your background.",
    cadence: "Every month",
    when: "Every month, in the week with no talk and no reading group",
    weeks: [4],
    match: "meetup",
  },
  {
    name: "Weekly lunch",
    href: "/lunch",
    short: "Lunch together, bring your own food",
    summary: `Every week at ${lunch.time} we have lunch together at the ${lunch.place}, ${lunch.campus}. Bring your own food and join us.`,
    cadence: "Every week",
    when: `Every week, ${lunch.day ? `${lunch.day} ` : ""}${lunch.time}, ${lunch.place}, ${lunch.campus}`,
    weeks: [1, 2, 3, 4],
    match: "lunch",
  },
];

/**
 * A month at SAIL, in one line: the reading group in weeks 1 and 3, a talk in week 2, a meetup in
 * week 4 (the week with neither), and lunch every week
 */
export const rhythm =
  "There is something every week: the reading group every two weeks, a talk from the AI Safety Series once a month, and a meetup in the week with neither. And lunch together every week.";

/** What is on in each week of a four-week month, in order: month[0] is week 1 */
export const month: Activity[][] = [1, 2, 3, 4].map((w) => activities.filter((a) => a.weeks.includes(w)));

/** Where the exact dates are */
export const datesOnLuma = "Dates are announced on Luma and Telegram.";

import type { SailEvent } from "@/lib/luma";

// Events that are NOT on SAIL's Luma calendar (e.g. hosted by another organisation)
// but should still appear on the site. Everything on Luma appears automatically.
// Times are in UTC (ISO format); `timezone` controls how they are displayed.
export const extraEvents: SailEvent[] = [
  {
    id: "extra-ai-control-hackathon-2026",
    name: "AI Control Hackathon",
    startAt: "2026-03-20T08:00:00.000Z",
    endAt: "2026-03-22T17:00:00.000Z",
    timezone: "Europe/Zurich",
    url: "https://apartresearch.com/sprints/ai-control-hackathon-2026-03-20-to-2026-03-22",
    coverUrl: null,
    location: "Online, with local sites",
    description:
      "3-day hackathon co-organized with Redwood Research focusing on AI control protocols, red teaming, and safety measures.",
    calendarId: null,
  },
  {
    id: "extra-reading-group-2025-10-08",
    name: "AI Safety Reading Group: Chain-of-Thought Is Not Explainability",
    startAt: "2025-10-08T16:30:00.000Z",
    endAt: "2025-10-08T18:00:00.000Z",
    timezone: "Europe/Zurich",
    url: "https://www.oxfordmartin.ox.ac.uk/publications/chain-of-thought-is-not-explainability",
    coverUrl: null,
    location: "EPFL",
    description: null,
    calendarId: null,
  },
];

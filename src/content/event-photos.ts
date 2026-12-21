import type { EventMatch } from "@/lib/luma";

/** A photo of a past event, as <src>-800.jpg and <src>-1600.jpg (4:3) in public/. On a card it is
 * decorative (the card's text names the event), so it needs no alt text here. */
export type EventPhoto = { src: string; match: EventMatch };

// Photos of past events, shown on their cards on the home and Events pages, matched by the
// event's name on Luma. The same photos can be reused from an activity's page.
export const eventPhotos: EventPhoto[] = [
  {
    match: "AI Safety Christmas Meetup",
    src: "/meetups/christmas-room",
  },
  {
    match: "EPFL x MATS Research Talk",
    src: "/ai-safety-series/talk-room",
  },
];

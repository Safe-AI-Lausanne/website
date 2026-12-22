import { Blocks, Button, Section } from "@/components/blocks";
import { site, telegramHint } from "@/content/site";
import LumaFrame from "./LumaFrame";

/** The two places to hear what's next: the Telegram group (day to day) and the Luma calendar (events). */
export const followLinks = [
  {
    title: "Join the Telegram group",
    text: `Announcements of every event, the next reading-group paper, and discussion. ${telegramHint}`,
    href: site.links.telegram,
    // Not telegramCta: the card's title already says "Join the Telegram group"
    action: "How to join",
  },
  {
    title: "Subscribe on Luma",
    // "one-click" kept on one line: in the narrow cards it broke after the hyphen ("one- / click")
    text: (
      <>
        New events by email, with <span className="whitespace-nowrap">one-click</span> registration.
      </>
    ),
    href: site.links.luma,
    action: "Subscribe",
  },
];

/** Closing section for a page, so the visitor leaves with a next step: Telegram and Luma side by side. */
export function StayInTheLoop({ index, title = "Hear about new dates first." }: { index?: number; title?: string }) {
  return (
    <Section index={index} label="Stay in the loop" title={title}>
      <Blocks cols={2} items={followLinks} />
    </Section>
  );
}

/**
 * Live list of SAIL's upcoming public events, straight from Luma.
 * New events appear as soon as they are published; visitors can register inside it.
 */
export function LumaCalendar({ height = 560 }: { height?: number }) {
  return (
    <div className="border border-rule bg-paper">
      <LumaFrame height={height} />
    </div>
  );
}

/** Ways to follow the SAIL calendar: Luma (email updates) or your own calendar app. */
export function SubscribeLinks({ direction = "column" }: { direction?: "row" | "column" }) {
  return (
    <ul className={direction === "row" ? "flex flex-wrap gap-x-7 gap-y-3" : "space-y-3"}>
      <li>
        <Button href={site.links.luma} variant="text">
          Subscribe on Luma
        </Button>
      </li>
      <li>
        <Button href={site.links.googleCalendar} variant="text">
          Google Calendar
        </Button>
      </li>
      <li>
        <Button href={site.links.lumaSubscribe} variant="text">
          Apple / Outlook
        </Button>
      </li>
    </ul>
  );
}

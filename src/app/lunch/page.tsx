import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { Button, Section } from "@/components/blocks";
import { ActivityHero, FactStrip, FollowBand, Rhythm, RhythmMark, Sequence } from "@/components/activity-page";
import { LunchTable } from "@/components/activities-overview";
import { site } from "@/content/site";
import { activities, rhythm } from "@/content/activities";
import { lunch } from "@/content/lunch";

const path = "/lunch";
const weekly = activities.find((a) => a.href === path)!;

// "12:00", or "Thursdays at 12:00" once the day is set in src/content/lunch.ts
const when = lunch.day ? `${lunch.day} at ${lunch.time}` : lunch.time;

export const metadata: Metadata = pageMetadata({
  title: "Weekly lunch",
  description: `Lunch together every week at ${lunch.time} at the ${lunch.place}, ${lunch.campus}. Bring your own food and meet other people interested in AI safety. Open to everyone.`,
  path,
});

export default function LunchPage() {
  return (
    <>
      <ActivityHero
        name={weekly.name}
        path={path}
        cadence={weekly.cadence}
        when={weekly.when}
        mark={<RhythmMark weeks={weekly.weeks} />}
        title="Bring your lunch, meet the community."
        lead={weekly.summary}
        actions={
          <>
            <Button href={site.links.telegram}>Join Telegram</Button>
            <Button href="/activities" variant="text">
              All activities
            </Button>
          </>
        }
        media={
          <figure>
            <div className="group relative aspect-[4/3] overflow-hidden bg-mist">
              <LunchTable />
            </div>
            <figcaption className="mt-3 flex gap-3 text-[14px] leading-snug text-ink-2">
              <span aria-hidden="true" className="mt-[7px] h-px w-6 shrink-0 bg-sail" />
              <span>
                Every week at {lunch.time}, {lunch.place}, {lunch.campus}.
              </span>
            </figcaption>
          </figure>
        }
      />

      <FactStrip
        facts={[
          {
            label: "How often",
            value: weekly.cadence,
            detail: `${when}, every week.`,
            mark: <RhythmMark weeks={weekly.weeks} />,
          },
          {
            label: "Where",
            value: lunch.place,
            detail: `On the ${lunch.campus} campus.`,
          },
          {
            label: "Food",
            value: "Bring your own",
            detail: "Bring your lunch and eat it with us.",
          },
          {
            label: "Who",
            value: "Open to all",
            detail: "Members, newcomers and anyone curious about AI safety.",
          },
        ]}
      />

      <Section
        index={1}
        label="How it works"
        title="Bring your food, find the table, have lunch."
        lead="The easiest way to meet the community: no preparation, no topic, just lunch and conversation."
      >
        <Sequence
          steps={[
            {
              title: "Bring your own food",
              text: "Pack a lunch or bring whatever you like to eat.",
            },
            {
              title: `Come at ${lunch.time}`,
              text: `To the ${lunch.place}, ${lunch.campus}${lunch.day ? `, on ${lunch.day.toLowerCase()}` : ""}.`,
            },
            {
              title: "Join us",
              text: "Sit down and talk about AI safety, or anything else. Can’t find us? Ask in the Telegram group.",
            },
          ]}
        />
      </Section>

      <Section
        index={2}
        label="The rest of the month"
        title="Lunch every week, and one more thing each week."
        lead="Besides lunch, there is one more SAIL activity each week: the reading group, a talk or a meetup."
      >
        <div className="max-w-3xl">
          <Rhythm own={path} caption={rhythm} />
        </div>
      </Section>

      <FollowBand
        title="Hear what’s on at SAIL first."
        text="SAIL news is on Telegram, and every event is on Luma."
      />
    </>
  );
}

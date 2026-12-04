import type { Metadata } from "next";
import { eventsJsonLd, pageMetadata } from "@/lib/seo";
import JsonLd from "@/components/JsonLd";
import { Button, Section } from "@/components/blocks";
import {
  ActivityHero,
  FactStrip,
  FollowBand,
  NextUp,
  PastEvents,
  Rhythm,
  RhythmMark,
  Sequence,
} from "@/components/activity-page";
import { allEvents, builtAt } from "@/lib/events";
import { meetup, site } from "@/content/site";
import { activities, rhythm } from "@/content/activities";

const path = "/meetups";
const meetups = activities.find((a) => a.href === path)!;

export const metadata: Metadata = pageMetadata({
  title: "AI safety meetups in Lausanne",
  description:
    "Informal SAIL meetups in Lausanne, with no agenda: meet other people who care about AI safety, talk about what you are reading or working on, and find people to work with.",
  path,
});

export default function MeetupsPage() {
  return (
    <>
      <ActivityHero
        name={meetups.name}
        path={path}
        cadence={meetups.cadence}
        when={meetups.when}
        mark={<RhythmMark first={1} />}
        title="Meet the people working on AI safety in Lausanne."
        lead={meetups.summary}
        actions={
          <>
            <Button href={site.links.luma}>See the dates on Luma</Button>
            <Button href={site.links.telegram} variant="text">
              Join Telegram
            </Button>
          </>
        }
        media={<Rhythm turns={["Meetup", "Talk"]} first={1} caption={rhythm} />}
      />

      <FactStrip
        facts={[
          {
            label: "How often",
            value: meetups.cadence,
            detail: "Taking turns with the AI Safety Series: a meetup one month, a talk the next.",
            mark: <RhythmMark first={1} />,
          },
          {
            label: "Format",
            value: "Informal, no agenda",
            detail: "No set programme and no preparation: just conversation.",
          },
          {
            label: "Who",
            value: "Open to all",
            detail: "Anyone interested in AI safety, whatever your background.",
          },
          {
            label: "Where",
            value: meetup?.place ?? "Lausanne",
            detail: "The place is on each Luma event.",
          },
        ]}
      />

      <Section index={1} label="Next meetup">
        <JsonLd
          data={eventsJsonLd(allEvents, builtAt, {
            match: meetups.match,
            limit: 2,
          })}
        />
        <NextUp
          events={allEvents}
          builtAt={builtAt}
          match={meetups.match}
          noun="meetup"
          cadence={meetups.cadence}
          mark={<RhythmMark size="lg" first={1} />}
          emptyText="Meetups are every two months, taking turns with the AI Safety Series. Each one is announced on Luma and Telegram: subscribe and you will hear first."
        />
      </Section>

      <Section
        index={2}
        label="How it works"
        title="No agenda, no preparation. Just come and talk."
        lead="Talk about what you are reading or working on, ask questions, and find people to work with."
      >
        <Sequence
          steps={[
            {
              title: "Find the next date",
              text: "Meetups are on the SAIL calendar on Luma and announced on Telegram.",
            },
            {
              title: "Register on Luma",
              text: "So we know how many people to expect.",
            },
            {
              title: "Come along",
              text: "Come for as long as you like, on your own or with a friend.",
            },
          ]}
        />
      </Section>

      <PastEvents
        events={allEvents}
        builtAt={builtAt}
        match={meetups.match}
        index={3}
        label="Past meetups"
        noun="meetup"
      />

      <FollowBand
        title="Hear about the next meetup first."
        text="New dates are published on Luma and announced on Telegram."
      />
    </>
  );
}

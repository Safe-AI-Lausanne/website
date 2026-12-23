import type { Metadata } from "next";
import { activityJsonLd, pageMetadata } from "@/lib/seo";
import JsonLd from "@/components/JsonLd";
import { Button, Section } from "@/components/blocks";
import {
  ActivityHero,
  FactStrip,
  FollowBand,
  NextUp,
  PastEvents,
  PhotoFigure,
  RhythmMark,
  Sequence,
} from "@/components/activity-page";
import { allEvents, builtAt } from "@/lib/events";
import { site, telegramCta } from "@/content/site";
import { activities } from "@/content/activities";

const path = "/meetups";
const meetups = activities.find((a) => a.href === path)!;

export const metadata: Metadata = pageMetadata({
  title: "AI safety meetups in Lausanne",
  description:
    "A relaxed AI safety meetup every month in Lausanne, with no agenda and nothing to prepare: meet people who care about AI safety, whatever your background.",
  path,
});

// Photos from past meetups, in public/meetups/ (each as <name>-800.jpg and <name>-1600.jpg; src names the -1600 one)
const roomPhoto = {
  src: "/meetups/christmas-room-1600.jpg",
  alt: "A speaker presenting a slide titled “Programmes and fellowships” to people seated in an EPFL lecture hall",
};
const photoCaption =
  "The SAIL intro talk at the AI Safety Christmas Meetup, EPFL, 15 December 2026.";
// Shown with the meetup it was taken at (matched by the event's name on Luma)
const pastPhotos = [
  {
    match: "AI Safety Christmas Meetup",
    src: "/meetups/christmas-talk-1600.jpg",
    alt: "A speaker presenting a slide titled “Several ways AI could go badly” in an EPFL lecture hall",
  },
];

export default function MeetupsPage() {
  return (
    <>
      <JsonLd data={activityJsonLd(meetups, allEvents, builtAt, { upcoming: 2, past: 8 })} />
      <ActivityHero
        name={meetups.name}
        cadence={meetups.cadence}
        when={meetups.when}
        mark={<RhythmMark weeks={meetups.weeks} />}
        title="Meet people who care about AI safety."
        lead={meetups.summary}
        actions={
          <>
            <Button href={site.links.luma}>See the dates on Luma</Button>
            <Button href={site.links.telegram} variant="text">
              {telegramCta}
            </Button>
          </>
        }
        media={<PhotoFigure photo={roomPhoto} caption={photoCaption} eager />}
      />

      <FactStrip
        facts={[
          {
            label: "How often",
            value: meetups.cadence,
            detail: "Plus a talk every month in the AI Safety Series.",
            mark: <RhythmMark weeks={meetups.weeks} />,
          },
          {
            label: "Format",
            value: "Relaxed, no agenda",
            detail: "No talk and nothing to prepare.",
          },
          {
            label: "Who",
            value: "Open to all",
            detail: "Whatever your background.",
          },
          {
            label: "Where",
            value: "Lausanne",
            detail: "The place is on each Luma event.",
          },
        ]}
      />

      <Section index={1} label="Next meetup">
        <NextUp
          events={allEvents}
          builtAt={builtAt}
          match={meetups.match}
          noun="meetup"
          cadence={meetups.cadence}
          mark={<RhythmMark size="lg" weeks={meetups.weeks} />}
          emptyText="A meetup every month, announced on Luma and Telegram. Follow either to hear first."
        />
        <p className="mt-8">
          <Button href="/events" variant="text">
            All SAIL events
          </Button>
        </p>
      </Section>

      <Section
        index={2}
        label="How it works"
        title="Just come and talk."
        lead="Share what you’re reading or working on, ask questions, and find people to work with."
      >
        <Sequence
          steps={[
            {
              title: "Find a date",
              // A no-break space before the last word, so "Telegram." never sits alone on a line (tablets)
              text: "On Luma, and announced on\u00a0Telegram.",
            },
            {
              title: "Register on Luma",
              text: "So we know how many to expect.",
            },
            {
              title: "Come along",
              text: "Stay as long as you like. Bring a friend.",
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
        photos={pastPhotos}
      />

      <FollowBand
        title="Hear about the next meetup first."
        text="New dates go up on Luma and Telegram."
      />
    </>
  );
}

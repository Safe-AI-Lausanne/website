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
  title: "Meetups",
  description:
    "Relaxed evenings with no agenda, every month in Lausanne: hang out with other people who care about AI safety, whatever your background.",
  path,
});

// Photos from past meetups, in public/meetups/ (each as <name>-800.jpg and <name>-1600.jpg)
const roomPhoto = {
  src: "/meetups/christmas-room",
  alt: "A speaker presenting a slide titled “Programmes and fellowships” to people seated in an EPFL lecture hall",
};
const photoCaption =
  "The SAIL intro talk at the AI Safety Christmas Meetup, EPFL, 15 December 2026.";
// Shown with the meetup it was taken at (matched by the event's name on Luma)
const pastPhotos = [
  {
    match: "AI Safety Christmas Meetup",
    src: "/meetups/christmas-talk",
    alt: "A speaker presenting a slide titled “Several ways AI could go badly” in an EPFL lecture hall",
  },
];

export default function MeetupsPage() {
  return (
    <>
      <ActivityHero
        name={meetups.name}
        path={path}
        cadence={meetups.cadence}
        when={meetups.when}
        mark={<RhythmMark weeks={meetups.weeks} />}
        title="Meet the people working on AI safety in Lausanne."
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
            detail: "And a talk in the AI Safety Series every month too.",
            mark: <RhythmMark weeks={meetups.weeks} />,
          },
          {
            label: "Format",
            value: "Relaxed, no agenda",
            detail: "No programme, no talk and no preparation: just hanging out.",
          },
          {
            label: "Who",
            value: "Open to all",
            detail: "Anyone interested in AI safety, whatever your background.",
          },
          {
            label: "Where",
            value: "Lausanne",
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
          mark={<RhythmMark size="lg" weeks={meetups.weeks} />}
          emptyText="There is a meetup every month. Each one is announced on Luma and Telegram: subscribe and you will hear first."
        />
      </Section>

      <Section
        index={2}
        label="How it works"
        title="No agenda, no preparation. Just come and hang out."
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
        photos={pastPhotos}
      />

      <FollowBand
        title="Hear about the next meetup first."
        text="New dates are published on Luma and announced on Telegram."
      />
    </>
  );
}

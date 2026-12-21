import type { Metadata } from "next";
import { eventsJsonLd, pageMetadata } from "@/lib/seo";
import JsonLd from "@/components/JsonLd";
import { Button, RowList, Section } from "@/components/blocks";
import {
  ActivityHero,
  FactStrip,
  FollowBand,
  NextUp,
  PastEvents,
  PhotoFigure,
  Rhythm,
  RhythmMark,
  SplitSection,
} from "@/components/activity-page";
import { allEvents, builtAt } from "@/lib/events";
import { site } from "@/content/site";
import { activities, rhythm } from "@/content/activities";

const path = "/ai-safety-series";
const series = activities.find((a) => a.href === path)!;

export const metadata: Metadata = pageMetadata({
  title: "AI Safety Series",
  description:
    "A series of talks by experts in AI safety in Lausanne, every two months, followed by questions and discussion. Open to everyone; each talk is announced on Luma.",
  path,
});

// Photos from past talks, in public/ai-safety-series/ (each as <name>-800.jpg and <name>-1600.jpg)
const roomPhoto = {
  src: "/ai-safety-series/talk-room",
  alt: "A full room at the EPFL AI Center listening to a talk titled “The Absolute State of Model Organisms”",
};
const photoCaption = "EPFL x MATS Research Talk at the EPFL AI Center, 17 November 2026.";
// Shown with the talk it was taken at (matched by the event's name on Luma)
const pastPhotos = [
  {
    match: "EPFL x MATS Research Talk",
    src: "/ai-safety-series/talk-speaker",
    alt: "A speaker presenting “Capability sandbagging vs. safety-critical sandbagging” at the EPFL AI Center",
  },
];

const mail = (subject: string) => `mailto:${site.email}?subject=${encodeURIComponent(subject)}`;

export default function AiSafetySeriesPage() {
  return (
    <>
      <ActivityHero
        name={series.name}
        path={path}
        cadence={series.cadence}
        when={series.when}
        mark={<RhythmMark weeks={series.weeks} />}
        title="Experts on the problems they work on."
        lead={`${series.summary} We announce each talk on Luma.`}
        actions={
          <>
            <Button href={site.links.luma}>See the dates on Luma</Button>
            <Button href={site.links.telegram} variant="text">
              Join Telegram
            </Button>
          </>
        }
        media={<PhotoFigure photo={roomPhoto} caption={photoCaption} eager />}
      />

      <FactStrip
        facts={[
          {
            label: "How often",
            value: series.cadence,
            detail: "Taking turns with the meetups, so there is a talk or a meetup every month.",
            mark: <RhythmMark weeks={series.weeks} />,
          },
          {
            label: "Speakers",
            value: "Experts",
            detail: "Researchers and specialists with experience in AI safety.",
          },
          {
            label: "Format",
            value: "Talk and discussion",
            detail: "A talk, then questions and open discussion.",
          },
          {
            label: "Who",
            value: "Open to everyone",
            detail: "Students, researchers and professionals.",
          },
        ]}
      />

      <Section index={1} label="Next talk">
        <JsonLd
          data={eventsJsonLd(allEvents, builtAt, {
            match: series.match,
            limit: 2,
          })}
        />
        <NextUp
          events={allEvents}
          builtAt={builtAt}
          match={series.match}
          noun="talk"
          cadence={series.cadence}
          mark={<RhythmMark size="lg" weeks={series.weeks} />}
          emptyText="Talks are every two months, taking turns with the meetups. Each one is announced on Luma and Telegram: subscribe and you will hear first."
        />
      </Section>

      <Section index={2} label="The schedule" title="Where the talks fit in.">
        <Rhythm own={path} caption={rhythm} wide />
      </Section>

      <PastEvents
        events={allEvents}
        builtAt={builtAt}
        match={series.match}
        index={3}
        label="Past talks"
        noun="talk"
        photos={pastPhotos}
      />

      <SplitSection
        index={4}
        label="Get involved"
        title="Who should we hear from next?"
        lead={
          <>
            Suggest a speaker by writing to us at{" "}
            <a href={`mailto:${site.email}`} className="link">
              {site.email}
            </a>
            . Want to give a talk yourself? Fill in the{" "}
            <a href={site.links.speakerForm} className="link">
              speaker form
            </a>
            .
          </>
        }
      >
        <RowList
          items={[
            {
              title: "Suggest a speaker",
              text: "Know someone whose work on AI safety should be heard in Lausanne? Tell us.",
              href: mail("AI Safety Series: a speaker suggestion"),
            },
            {
              title: "Give a talk",
              text: "Working on AI safety yourself? Interested? Please fill in this form.",
              href: site.links.speakerForm,
            },
            {
              title: "Bring a friend",
              text: "Talks are open to everyone. No background needed to come and listen.",
              href: site.links.luma,
            },
          ]}
        />
      </SplitSection>

      <FollowBand
        title="Hear about the next talk first."
        text="New dates are published on Luma and announced on Telegram."
      />
    </>
  );
}

import type { Metadata } from "next";
import { activityJsonLd, pageMetadata } from "@/lib/seo";
import JsonLd from "@/components/JsonLd";
import { Button, RowList, Section } from "@/components/blocks";
import {
  ActivityHero,
  FactStrip,
  FollowBand,
  NextUp,
  PastEvents,
  PhotoFigure,
  RhythmMark,
  SplitSection,
} from "@/components/activity-page";
import { allEvents, builtAt } from "@/lib/events";
import { site } from "@/content/site";
import { activities } from "@/content/activities";

const path = "/ai-safety-series";
const series = activities.find((a) => a.href === path)!;

export const metadata: Metadata = pageMetadata({
  title: "AI Safety Series: expert talks at EPFL",
  description:
    "Every month, an expert in AI safety gives a talk at EPFL in Lausanne, followed by questions and discussion. Free, in English and open to everyone.",
  path,
});

// Photos from past talks, in public/ai-safety-series/ (each as <name>-800.jpg and <name>-1600.jpg; src names the -1600 one)
const roomPhoto = {
  src: "/ai-safety-series/talk-room-1600.jpg",
  alt: "A full room at the EPFL AI Center listening to a talk titled “The Absolute State of Model Organisms”",
};
const photoCaption = "EPFL x MATS Research Talk at the EPFL AI Center, 17 November 2026.";
// Shown with the talk it was taken at (matched by the event's name on Luma)
const pastPhotos = [
  {
    match: "EPFL x MATS Research Talk",
    src: "/ai-safety-series/talk-speaker-1600.jpg",
    alt: "A speaker presenting “Capability sandbagging vs. safety-critical sandbagging” at the EPFL AI Center",
  },
];

const mail = (subject: string) => `mailto:${site.email}?subject=${encodeURIComponent(subject)}`;

export default function AiSafetySeriesPage() {
  return (
    <>
      <JsonLd data={activityJsonLd(series, allEvents, builtAt, { upcoming: 2, past: 8 })} />
      <ActivityHero
        name={series.name}
        cadence={series.cadence}
        when={series.when}
        mark={<RhythmMark weeks={series.weeks} />}
        title="Hear it from the experts."
        lead={`${series.summary} Free, in English, and held at EPFL.`}
        actions={
          <>
            <Button href={site.links.luma}>See the dates on Luma</Button>
            <Button href={site.links.speakerForm} variant="text">
              Propose a talk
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
            detail: "Plus a meetup every month.",
            mark: <RhythmMark weeks={series.weeks} />,
          },
          {
            label: "Speakers",
            value: "Experts",
            detail: "Researchers and specialists in AI safety.",
          },
          {
            label: "Format",
            value: "Talk and discussion",
            detail: "A talk, then questions and discussion.",
          },
          {
            label: "Who",
            value: "Open to everyone",
            detail: "Students, researchers and professionals.",
          },
        ]}
      />

      <Section index={1} label="Next talk">
        <NextUp
          events={allEvents}
          builtAt={builtAt}
          match={series.match}
          noun="talk"
          cadence={series.cadence}
          mark={<RhythmMark size="lg" weeks={series.weeks} />}
          emptyText="A talk every month, announced on Luma and Telegram. Follow either to hear first."
        />
        <p className="mt-8">
          <Button href="/events" variant="text">
            All SAIL events
          </Button>
        </p>
      </Section>

      <PastEvents
        events={allEvents}
        builtAt={builtAt}
        match={series.match}
        index={2}
        label="Past talks"
        noun="talk"
        photos={pastPhotos}
      />

      <SplitSection
        index={3}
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
              text: "Know someone whose AI safety work should be heard in Lausanne? Tell us.",
              href: mail("AI Safety Series: a speaker suggestion"),
            },
            {
              title: "Give a talk",
              text: "Working on AI safety yourself? Fill in this short form.",
              href: site.links.speakerForm,
            },
            {
              title: "Bring a friend",
              text: "Talks are free, in English and open to all. Send them the Luma link.",
              href: site.links.luma,
            },
          ]}
        />
      </SplitSection>

      <FollowBand
        title="Hear about the next talk first."
        text="New dates go up on Luma and Telegram."
      />
    </>
  );
}

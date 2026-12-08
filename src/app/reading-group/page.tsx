import type { Metadata } from "next";
import { eventsJsonLd, pageMetadata } from "@/lib/seo";
import JsonLd from "@/components/JsonLd";
import { Button, ResourceList, RowList, Section } from "@/components/blocks";
import {
  ActivityHero,
  FactStrip,
  FollowBand,
  NextUp,
  PaperStackFigure,
  Rhythm,
  RhythmMark,
  Sequence,
  SplitSection,
} from "@/components/activity-page";
import { allEvents, builtAt } from "@/lib/events";
import { site } from "@/content/site";
import { activities, rhythm } from "@/content/activities";
import { papersRead } from "@/content/reading-group";
import { resourceGroups } from "@/content/resources";

const path = "/reading-group";
const group = activities.find((a) => a.href === path)!;

export const metadata: Metadata = pageMetadata({
  title: "Reading group",
  description:
    "Every other Wednesday during the semester, we discuss a recent AI safety paper at EPFL. Newcomers and experts welcome: reading the paper is the only preparation.",
  path,
});

// Swiss date format: 10.12.2025
const swissDate = (iso: string) => iso.split("-").reverse().join(".");

const mail = (subject: string) => `mailto:${site.email}?subject=${encodeURIComponent(subject)}`;

export default function ReadingGroupPage() {
  const startHere = resourceGroups[0];
  return (
    <>
      <ActivityHero
        name={group.name}
        path={path}
        cadence={group.cadence}
        when={group.when}
        mark={<RhythmMark weeks={group.weeks} />}
        title="One paper, one evening, a good discussion."
        lead="Every other Wednesday during the semester we read a recent AI safety paper and talk it through. Newcomers and experts are equally welcome."
        actions={
          <>
            <Button href={site.links.telegram}>Get the next paper on Telegram</Button>
            <Button href={site.links.luma} variant="text">
              Register on Luma
            </Button>
          </>
        }
        media={<PaperStackFigure papers={papersRead} caption="The latest papers we’ve discussed." />}
      />

      <FactStrip
        facts={[
          {
            label: "How often",
            value: group.cadence,
            detail: "Wednesdays, 18:30–20:00, during the semester.",
            mark: <RhythmMark weeks={group.weeks} />,
          },
          { label: "Where", value: "EPFL campus", detail: "The room is on each Luma event." },
          { label: "Format", value: "Paper and discussion", detail: "A short presentation, then open discussion." },
          { label: "Who", value: "Open to all", detail: "Newcomers and experts alike." },
        ]}
      />

      <Section index={1} label="Next session">
        <JsonLd data={eventsJsonLd(allEvents, builtAt, { match: group.match, limit: 2 })} />
        <NextUp
          events={allEvents}
          builtAt={builtAt}
          match={group.match}
          noun="session"
          cadence={group.cadence}
          mark={<RhythmMark size="lg" weeks={group.weeks} />}
          emptyText="The reading group meets every other Wednesday during the semester. Each session is on Luma, and its paper is announced on Telegram."
        />
      </Section>

      <Section index={2} label="The schedule" title="Where the reading group fits in the month.">
        <div className="max-w-4xl">
          <Rhythm own={path} caption={rhythm} />
        </div>
      </Section>

      <Section index={3} label="How it works" title="Read the paper, then come and discuss it.">
        <Sequence
          steps={[
            { title: "Join the Telegram group", text: "The paper for each session is announced there." },
            { title: "Register on Luma", text: "So we know how many people to expect, and you get the room and a reminder." },
            { title: "Read the paper", text: "Skimming is fine. Note what surprised you or what you didn’t follow." },
            { title: "Come and discuss", text: "A member presents the key ideas, then we open it up for discussion." },
          ]}
        />
      </Section>

      <Section index={4} label="Papers we’ve read" title="Recent sessions.">
        <ol className="border-t border-rule">
          {papersRead.map((p) => (
            <li key={p.url} className="border-b border-rule" data-reveal>
              <a
                href={p.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group row-fill grid gap-x-4 gap-y-0.5 py-4 sm:grid-cols-[7.5rem_minmax(0,1fr)_auto]"
              >
                <span className="text-[15px] text-ink-2 tabular-nums">{swissDate(p.date)}</span>
                <span className="font-medium transition-colors duration-300 group-hover:text-sail-ink">{p.title}</span>
                <span className="text-[14.5px] text-ink-2">{p.venue}</span>
              </a>
            </li>
          ))}
        </ol>
        <p className="mt-6">
          <Button href={site.links.lumaPast} variant="text">
            All past sessions on Luma
          </Button>
        </p>
      </Section>

      {startHere && (
        <SplitSection
          index={5}
          label="New to the field?"
          title="Good reading before your first session."
          lead="No background is needed to join. If you would like some context first, start here."
        >
          <ResourceList items={startHere.items} numbered />
        </SplitSection>
      )}

      <SplitSection
        index={6}
        label="Get involved"
        title="Which paper should we read next?"
        lead={
          <>
            Suggest a paper, or present one yourself. Post it in the Telegram group or write to us at{" "}
            <a href={`mailto:${site.email}`} className="link">
              {site.email}
            </a>
            .
          </>
        }
      >
        <RowList
          items={[
            {
              title: "Suggest a paper",
              text: "Found something worth discussing? Share it in the Telegram group.",
              href: site.links.telegram,
            },
            {
              title: "Present a paper",
              text: "Presenting is the best way to understand a paper deeply. Tell us which one you’d like to take.",
              href: mail("Reading group: presenting a paper"),
            },
            {
              title: "Bring a friend",
              text: "No background needed. Sessions are designed so that newcomers can follow and contribute.",
              href: site.links.luma,
            },
          ]}
        />
      </SplitSection>

      <FollowBand title="Get the next paper first." text="Each paper is announced on Telegram, and each session is on Luma." />
    </>
  );
}

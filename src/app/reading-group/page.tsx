import type { Metadata } from "next";
import Link from "next/link";
import { activityJsonLd, pageMetadata } from "@/lib/seo";
import JsonLd from "@/components/JsonLd";
import { Button, RowList, Section } from "@/components/blocks";
import {
  ActivityHero,
  FactStrip,
  FollowBand,
  NextUp,
  PaperStackFigure,
  RhythmMark,
  Sequence,
  SplitSection,
} from "@/components/activity-page";
import { allEvents, builtAt } from "@/lib/events";
import { site, telegramCta } from "@/content/site";
import { activities } from "@/content/activities";
import { papersRead } from "@/content/reading-group";

const path = "/reading-group";
const group = activities.find((a) => a.href === path)!;

export const metadata: Metadata = pageMetadata({
  title: "AI safety reading group at EPFL",
  description:
    "Every two weeks during the semester, we discuss a recent AI safety paper at EPFL: a short presentation, then open discussion. Newcomers and experts welcome.",
  path,
});

// Swiss date format: 10.12.2025
const swissDate = (iso: string) => iso.split("-").reverse().join(".");

const mail = (subject: string) => `mailto:${site.email}?subject=${encodeURIComponent(subject)}`;

export default function ReadingGroupPage() {
  return (
    <>
      <JsonLd data={activityJsonLd(group, allEvents, builtAt, { upcoming: 2 })} />
      <ActivityHero
        name={group.name}
        cadence={group.cadence}
        when={group.when}
        mark={<RhythmMark weeks={group.weeks} />}
        title="One paper, one evening."
        lead="We read a recent AI safety paper, then meet at EPFL to talk it through. New to the field? You’re welcome too."
        actions={
          <>
            <Button href={site.links.telegram}>{telegramCta}</Button>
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
            detail: "In the semester, on a day announced in advance.",
            mark: <RhythmMark weeks={group.weeks} />,
          },
          { label: "Where", value: "EPFL campus", detail: "The room is on each Luma event." },
          { label: "Format", value: "Paper and discussion", detail: "A short presentation, then open discussion." },
          { label: "Who", value: "Open to all", detail: "Newcomers and experts alike." },
        ]}
      />

      <Section index={1} label="Next session">
        <NextUp
          events={allEvents}
          builtAt={builtAt}
          match={group.match}
          noun="session"
          cadence={group.cadence}
          mark={<RhythmMark size="lg" weeks={group.weeks} />}
          emptyText="Every two weeks in the semester. Each day is announced on Luma, and each paper on Telegram."
        />
        <p className="mt-8">
          <Button href="/events" variant="text">
            All SAIL events
          </Button>
        </p>
      </Section>

      <Section index={2} label="How it works" title="Read it, then talk it through.">
        <Sequence
          steps={[
            {
              title: "Join the Telegram group",
              text: (
                <>
                  Each paper is announced there.{" "}
                  <Link href={site.links.telegram} className="link">
                    How to join
                  </Link>
                </>
              ),
            },
            // A no-break space before the last word, so "reminder." never sits alone on a line (tablets)
            { title: "Register on Luma", text: "For the room and a\u00a0reminder." },
            { title: "Read the paper", text: "Skimming is fine. Note what surprised you." },
            { title: "Come and discuss", text: "Someone presents the key ideas, then we discuss." },
          ]}
        />
      </Section>

      <Section index={3} label="Papers we’ve read" title="Papers we’ve discussed.">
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

      <Section
        index={4}
        label="New to the field?"
        title="No background needed."
        lead={
          <>
            Want some context first? Our Resources page has a short reading list, and talks in the{" "}
            <Link href="/ai-safety-series" className="link">
              AI Safety Series
            </Link>{" "}
            need no preparation.
          </>
        }
      >
        <Button href="/resources" variant="text">
          Where to start with AI safety
        </Button>
      </Section>

      <SplitSection
        index={5}
        label="Get involved"
        title="Which paper should we read next?"
        lead={
          <>
            Suggest a paper, or present one yourself: write to us at{" "}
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
              text: "Found something worth discussing? Email us.",
              href: `mailto:${site.email}?subject=${encodeURIComponent("Reading group: a paper to suggest")}`,
            },
            {
              title: "Present a paper",
              text: "The best way to really understand a paper. Tell us which one you’d take.",
              href: mail("Reading group: presenting a paper"),
            },
            {
              title: "Bring a friend",
              text: "Sessions are made so newcomers can follow and join in.",
              href: site.links.luma,
            },
          ]}
        />
      </SplitSection>

      <FollowBand title="Get the next paper first." text="Papers are announced on Telegram, sessions on Luma." />
    </>
  );
}

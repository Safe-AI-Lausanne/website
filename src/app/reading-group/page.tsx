import type { Metadata } from "next";
import { eventsJsonLd, pageMetadata } from "@/lib/seo";
import JsonLd from "@/components/JsonLd";
import { EventsArchive, UpcomingList } from "@/components/events";
import { StayInTheLoop } from "@/components/Luma";
import { Blocks, Button, InfoRows, NumberedSteps, PageHeader, ResourceList, Section } from "@/components/blocks";
import { allEvents, builtAt } from "@/lib/events";
import { site } from "@/content/site";
import { papersRead, readingGroup } from "@/content/reading-group";
import { resourceGroups } from "@/content/resources";

const path = "/reading-group";

export const metadata: Metadata = pageMetadata({
  title: "AI safety reading group at EPFL",
  description:
    "SAIL's AI safety reading group meets every other Wednesday during the semester at EPFL in Lausanne to discuss recent papers on alignment, interpretability and safety.",
  path,
});

// Swiss date format: 10.12.2025
const swissDate = (iso: string) => iso.split("-").reverse().join(".");

export default function ReadingGroupPage() {
  const startHere = resourceGroups[0];
  return (
    <>
      <PageHeader
        crumb="Reading group"
        path={path}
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
      />

      <Section index={1} label="How it works">
        <InfoRows
          rows={[
            { label: "When", value: readingGroup.when },
            { label: "Where", value: readingGroup.where },
            { label: "Format", value: readingGroup.format },
            { label: "Who", value: readingGroup.who },
          ]}
        />
        <div className="mt-12">
          <NumberedSteps
            steps={[
              { title: "Join the Telegram group", text: "The paper for each session is announced there." },
              {
                title: "Register on Luma",
                text: "So we know how many people to expect, and you get the room and a reminder.",
              },
              { title: "Read the paper", text: "Skimming is fine. Note what surprised you or what you didn’t follow." },
              {
                title: "Come and discuss",
                text: "A member presents the key ideas, then we open it up for discussion.",
              },
            ]}
          />
        </div>
      </Section>

      <Section index={2} label="Next session">
        <JsonLd data={eventsJsonLd(allEvents, builtAt, { match: "reading group", limit: 2 })} />
        <UpcomingList events={allEvents} builtAt={builtAt} match="reading group" limit={2} />
      </Section>

      <Section index={3} label="Papers we’ve read" lead="A sample of recent sessions.">
        <ol className="border-t border-rule">
          {papersRead.map((p) => (
            <li key={p.url} className="border-b border-rule" data-reveal>
              <a
                href={p.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group row-fill grid gap-x-4 py-4 sm:grid-cols-[6.5rem_minmax(0,1fr)_auto]"
              >
                <span className="text-[15px] text-ink-2 tabular-nums">{swissDate(p.date)}</span>
                <span className="font-medium transition-colors duration-300 group-hover:text-sail-ink">{p.title}</span>
                <span className="text-[14.5px] text-ink-2">{p.venue}</span>
              </a>
            </li>
          ))}
        </ol>
      </Section>

      {startHere && (
        <Section index={4} label="New to the field?" lead="Good background reading before your first session.">
          <ResourceList items={startHere.items} numbered />
        </Section>
      )}

      <Section index={5} label="Contribute">
        <Blocks
          items={[
            {
              title: "Suggest a paper",
              text: "Found something worth discussing? Post it in the Telegram group or email us.",
            },
            {
              title: "Present a paper",
              text: "Presenting is the best way to understand a paper deeply. Tell us which one you’d like to take.",
            },
            {
              title: "Bring a friend",
              text: "No background needed. Sessions are designed so that newcomers can follow and contribute.",
            },
          ]}
        />
      </Section>

      <EventsArchive
        events={allEvents}
        builtAt={builtAt}
        match="reading group"
        limit={5}
        label="Past sessions"
        index={6}
      />

      <StayInTheLoop index={7} title="Get the next paper first." />
    </>
  );
}

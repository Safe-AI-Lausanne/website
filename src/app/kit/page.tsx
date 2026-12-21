import type { Metadata } from "next";
import type { ReactNode } from "react";
import { EventsTeaser, NextEventCard, PastRow, UpcomingRow } from "@/components/events";
import { LumaCalendar, SubscribeLinks } from "@/components/Luma";
import {
  Blocks,
  BulletList,
  Button,
  Checker,
  LogoMarquee,
  Notice,
  Faq,
  HomeHero,
  InfoRows,
  NoteBox,
  NumberedSteps,
  PageHeader,
  PersonCard,
  ProjectRow,
  ResourceList,
  RowList,
  Section,
  Tag,
} from "@/components/blocks";
import { allEvents, builtAt } from "@/lib/events";
import { projects } from "@/content/projects";
import { partners } from "@/content/people";
import { resourceGroups } from "@/content/resources";
import { faqs } from "@/content/faq";

export const metadata: Metadata = {
  title: "Templates",
  robots: { index: false, follow: false },
};

/** Labels each example with the component name to use. */
function Demo({ name, file, children }: { name: string; file: string; children: ReactNode }) {
  return (
    <div className="border-t border-rule">
      <div className="wrap flex flex-wrap items-baseline justify-between gap-2 py-4">
        <p className="text-[14px] font-semibold text-sail-ink">&lt;{name} /&gt;</p>
        <p className="text-[13px] text-ink-2">{file}</p>
      </div>
      {children}
    </div>
  );
}

export default function KitPage() {
  const sample = [...allEvents].reverse();
  // Show the latest event as if it were still upcoming.
  const now = new Date(sample[0]?.startAt ?? builtAt).getTime() - 1;

  return (
    <>
      <PageHeader
        crumb="Templates"
        title="SAIL page templates"
        lead="Every building block for pages, with sample content. Import them from @/components/blocks (and the other files listed) and pass your own text. This page is hidden from search engines."
      />

      <Demo name="HomeHero" file="components/blocks.tsx (the red rule continues the logo's crossbar)">
        <HomeHero
          title="A big statement, at most three lines."
          lead="One or two sentences, then a red button and an outline button. The panel draws the logo's construction lines."
          actions={
            <>
              <Button href="#">Primary</Button>
              <Button href="#" variant="outline">
                Outline
              </Button>
            </>
          }
        />
      </Demo>

      <Demo name="Notice / LogoMarquee" file="components/blocks.tsx (logos and marks: content/people.ts)">
        <div className="wrap pb-8">
          <Notice href="#" action="Apply">
            A short notice with a pulsing dot
          </Notice>
        </div>
        <LogoMarquee items={partners} />
        <div className="pb-10" />
      </Demo>

      <Demo name="PageHeader" file="components/blocks.tsx (crumb = page name in the breadcrumb)">
        <PageHeader
          crumb="Page name"
          title="Text page header."
          lead="A lead paragraph, then optional actions."
          actions={<Button href="#">Action</Button>}
        />
      </Demo>

      <Demo name="Section" file="components/blocks.tsx (index, label, title, lead, aside under the label)">
        <Section
          index={1}
          label="Label"
          title="A section heading."
          lead="Lead paragraph. Children go below."
          aside={<p className="text-[15px] text-ink-2">Optional aside under the label.</p>}
        >
          <p>Section content.</p>
        </Section>
      </Demo>

      <Demo
        name="Button / Tag / Checker"
        file="components/blocks.tsx (one red button per screen; the rest are text actions)"
      >
        <div className="wrap flex flex-wrap items-center gap-8 pb-10">
          <Button href="#">Primary</Button>
          <Button href="#" size="sm">
            Small
          </Button>
          <Button href="#" variant="outline">
            Outline
          </Button>
          <Button href="#" variant="text">
            Text action
          </Button>
          <Button href="https://example.com" variant="text">
            External
          </Button>
          <Tag>Tag</Tag>
          <Checker />
        </div>
      </Demo>

      <Demo name="RowList" file="components/blocks.tsx (numbered or not; href makes a row a link)">
        <div className="wrap max-w-4xl pb-10">
          <RowList
            items={[
              { title: "A row", text: "One line of text.", href: "#" },
              { title: "Another row", text: "Rows with an href are links.", href: "https://example.com" },
              { title: "A row without a link", text: "No arrow." },
            ]}
          />
        </div>
      </Demo>

      <Demo name="Blocks" file="components/blocks.tsx (cols 2, 3 or 4)">
        <div className="wrap pb-10">
          <Blocks
            items={[
              { title: "A block", text: "Short text in a ruled grid. The red line draws in." },
              { title: "A linked block", text: "Give it an href and an action.", href: "#", action: "Action" },
              { title: "A third block", text: "Columns stack on phones." },
            ]}
          />
        </div>
      </Demo>

      <Demo name="NumberedSteps / BulletList / NoteBox" file="components/blocks.tsx">
        <div className="wrap grid max-w-5xl gap-10 pb-10 md:grid-cols-2">
          <NumberedSteps
            steps={[
              { title: "First step", text: "Explain it in a sentence." },
              { title: "Second step", text: "Another sentence." },
            ]}
          />
          <div className="space-y-8">
            <BulletList items={["A point worth making", "Another point", "A third point"]} />
            <NoteBox>A note, e.g. a deadline: applications close on 1 March.</NoteBox>
          </div>
        </div>
      </Demo>

      <Demo name="ResourceList" file="components/blocks.tsx">
        <div className="wrap max-w-4xl pb-10">
          <ResourceList items={resourceGroups[0].items.slice(0, 3)} numbered />
        </div>
      </Demo>

      <Demo name="InfoRows" file="components/blocks.tsx">
        <div className="wrap max-w-3xl pb-10">
          <InfoRows
            rows={[
              { label: "When", value: "Every two weeks, day announced in advance" },
              { label: "Where", value: "EPFL" },
            ]}
          />
        </div>
      </Demo>

      <Demo name="Faq" file="components/blocks.tsx">
        <div className="wrap max-w-3xl pb-10">
          <Faq items={faqs.slice(0, 3)} />
        </div>
      </Demo>

      <Demo name="LumaCalendar / SubscribeLinks" file="components/Luma.tsx (live from Luma)">
        <div className="wrap grid gap-8 pb-10 lg:grid-cols-[220px_minmax(0,1fr)]">
          <SubscribeLinks />
          <LumaCalendar height={480} />
        </div>
      </Demo>

      <Demo name="UpcomingRow / PastRow / EventsTeaser" file="components/events.tsx (dates in Swiss format)">
        <div className="wrap max-w-5xl pb-10">
          {sample[0] && (
            <div className="border-t border-rule">
              <UpcomingRow event={sample[0]} now={now} />
            </div>
          )}
          <ol className="mt-10 border-t border-rule">
            {sample.slice(1, 4).map((e) => (
              <PastRow key={e.id} event={e} showYear />
            ))}
          </ol>
          <div className="mt-10">
            <EventsTeaser events={allEvents} builtAt={builtAt} />
          </div>
        </div>
      </Demo>

      <Demo
        name="NextEventCard / EventPopup"
        file="components/events.tsx (the pop-up appears by itself when an event is coming up on Luma)"
      >
        <div className="wrap pb-10">{sample[0] && <NextEventCard event={sample[0]} className="max-w-[340px]" />}</div>
      </Demo>

      <Demo name="ProjectRow" file="components/blocks.tsx">
        <div className="wrap pb-10">
          <div className="border-t border-rule">
            <ProjectRow {...projects[0]} />
          </div>
        </div>
      </Demo>

      <Demo name="PersonCard" file="components/blocks.tsx (photo, bio and LinkedIn optional)">
        <div className="wrap grid gap-x-6 gap-y-12 pb-10 sm:grid-cols-2 lg:grid-cols-4">
          <PersonCard name="Jane Doe" role="President" bio="One-line bio." />
          <PersonCard name="Alex Martin" role="Events lead" bio="One-line bio." />
        </div>
      </Demo>
    </>
  );
}

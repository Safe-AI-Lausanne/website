import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { EventsArchive } from "@/components/events";
import { LumaCalendar, StayInTheLoop, SubscribeLinks } from "@/components/Luma";
import { PageHeader, RowList, Section } from "@/components/blocks";
import { allEvents, builtAt } from "@/lib/events";
import { activities, rhythm } from "@/content/activities";

const path = "/events";

export const metadata: Metadata = pageMetadata({
  title: "AI safety events at EPFL",
  description:
    "AI safety events in Lausanne: the SAIL reading group, the AI Safety Series of talks, and meetups. Register on Luma, or subscribe to the SAIL calendar.",
  path,
});

export default function EventsPage() {
  return (
    <>
      <PageHeader
        crumb="Events"
        path={path}
        title="Reading groups, talks and meetups in Lausanne."
        lead="Registration happens on Luma. Subscribe once and new SAIL events reach you by email, or add the calendar to the app you already use."
      />

      <Section index={1} label="Regular events" title="How often we meet." lead={rhythm}>
        <RowList
          items={activities.map((a) => ({
            title: a.name,
            text: a.when,
            href: a.href,
            meta: <span className="label hidden text-sail-ink sm:inline">{a.cadence}</span>,
          }))}
        />
      </Section>

      <Section
        index={2}
        label="Coming up"
        lead="Live from the SAIL calendar on Luma: new events appear here as soon as they are published."
        aside={<SubscribeLinks />}
      >
        <LumaCalendar />
      </Section>

      <EventsArchive events={allEvents} builtAt={builtAt} limit={5} label="Recent events" index={3} />

      <StayInTheLoop index={4} />
    </>
  );
}

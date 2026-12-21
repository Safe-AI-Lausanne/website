import type { Metadata } from "next";
import { eventsJsonLd, pageMetadata } from "@/lib/seo";
import JsonLd from "@/components/JsonLd";
import { EventsArchive } from "@/components/events";
import { NextUp } from "@/components/activity-page";
import { StayInTheLoop, SubscribeLinks } from "@/components/Luma";
import { PageHeader, RowList, Section } from "@/components/blocks";
import { allEvents, builtAt } from "@/lib/events";
import { activities, datesOnLuma } from "@/content/activities";

const path = "/events";

export const metadata: Metadata = pageMetadata({
  title: "Events",
  description:
    "Upcoming and past SAIL events in Lausanne: the reading group, AI Safety Series talks and meetups, and hackathons. Register on Luma.",
  path,
});

export default function EventsPage() {
  return (
    <>
      <PageHeader
        crumb="Events"
        path={path}
        title="What’s on at SAIL."
        lead="The reading group every two weeks, and each month a talk and a meetup. Each event is on Luma, where you register."
      />

      <Section
        index={1}
        label="Coming up"
        title="The next events."
        lead="Straight from the SAIL calendar on Luma: new events appear here as soon as they are published."
        aside={<SubscribeLinks />}
      >
        <JsonLd data={eventsJsonLd(allEvents, builtAt, { limit: 6 })} />
        <NextUp
          events={allEvents}
          builtAt={builtAt}
          noun="event"
          showKind
          cadence="Almost every week"
          limit={6}
          emptyText="New dates are published on Luma and announced on Telegram. Subscribe and you will hear first."
        />
      </Section>

      <Section index={2} label="How often" title="When and where.">
        <RowList
          items={activities.map((a) => ({
            title: a.name,
            text: a.when ?? `${a.cadence}. ${datesOnLuma}`,
            href: a.href,
            meta: <span className="label hidden text-sail-ink sm:inline">{a.cadence}</span>,
          }))}
        />
      </Section>

      <EventsArchive events={allEvents} builtAt={builtAt} limit={6} label="Recent events" index={3} />

      <StayInTheLoop index={4} />
    </>
  );
}

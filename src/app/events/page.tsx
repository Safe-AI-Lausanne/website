import type { Metadata } from "next";
import { eventsJsonLd, pageJsonLd, pageMetadata } from "@/lib/seo";
import JsonLd from "@/components/JsonLd";
import { EventsArchive } from "@/components/events";
import { NextUp } from "@/components/activity-page";
import { StayInTheLoop } from "@/components/Luma";
import { Button, PageHeader, Section } from "@/components/blocks";
import { allEvents, builtAt } from "@/lib/events";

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
      <JsonLd
        data={pageJsonLd({
          name: "Events",
          path,
          type: "CollectionPage",
          items: eventsJsonLd(allEvents, builtAt, { upcoming: 6, past: 6 }),
        })}
      />
      <PageHeader
        crumb="Events"
        title="What’s on at SAIL."
        lead="The reading group every two weeks, and each month a talk and a meetup. Each event is on Luma, where you register."
      />

      <Section
        index={1}
        label="Coming up"
        title="The next events."
        lead="Straight from the SAIL calendar on Luma: new events appear here as soon as they are published."
      >
        <NextUp
          events={allEvents}
          builtAt={builtAt}
          noun="event"
          showKind
          cadence="Almost every week"
          limit={6}
          emptyText="New dates are published on Luma and announced on Telegram. Subscribe and you will hear first."
        />
        <p className="mt-8">
          <Button href="/activities" variant="text">
            What each activity is
          </Button>
        </p>
      </Section>

      <EventsArchive
        events={allEvents}
        builtAt={builtAt}
        limit={6}
        label="Recent events"
        index={2}
      />

      <StayInTheLoop index={3} />
    </>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { eventsJsonLd, pageJsonLd, pageMetadata } from "@/lib/seo";
import JsonLd from "@/components/JsonLd";
import { EventsArchive } from "@/components/events";
import { NextUp } from "@/components/activity-page";
import { StayInTheLoop } from "@/components/Luma";
import { Button, PageHeader, Section } from "@/components/blocks";
import { allEvents, builtAt } from "@/lib/events";

const path = "/events";

export const metadata: Metadata = pageMetadata({
  title: "AI safety events in Lausanne",
  description:
    "Upcoming and past AI safety events by Safe AI Lausanne, at EPFL and in Lausanne: the reading group, expert talks, meetups and hackathons. Register on Luma.",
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
        lead={
          <>
            AI safety events in Lausanne: the{" "}
            <Link href="/reading-group" className="link">
              reading group
            </Link>{" "}
            every two weeks, and each month an{" "}
            <Link href="/ai-safety-series" className="link">
              AI Safety Series
            </Link>{" "}
            talk and a{" "}
            <Link href="/meetups" className="link">
              meetup
            </Link>
            . Each event is on Luma, where you register.
          </>
        }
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

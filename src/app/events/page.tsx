import type { Metadata } from "next";
import { eventsJsonLd, pageMetadata } from "@/lib/seo";
import JsonLd from "@/components/JsonLd";
import { EventsArchive } from "@/components/events";
import { NextUp, Rhythm } from "@/components/activity-page";
import { StayInTheLoop, SubscribeLinks } from "@/components/Luma";
import { PageHeader, RowList, Section } from "@/components/blocks";
import { allEvents, builtAt } from "@/lib/events";
import { activities, rhythm } from "@/content/activities";
import { lunch, lunchEvery } from "@/content/lunch";

const path = "/events";

export const metadata: Metadata = pageMetadata({
  title: "Events",
  description:
    "Upcoming and past SAIL events in Lausanne: the reading group, AI Safety Series talks and meetups, lunch every week, and hackathons. Register on Luma.",
  path,
});

export default function EventsPage() {
  return (
    <>
      <PageHeader
        crumb="Events"
        path={path}
        title="What’s on at SAIL."
        lead={`Lunch ${lunchEvery} at ${lunch.time}, the reading group every two weeks, and each month a talk and a meetup. Each event is on Luma, where you register.`}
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
          cadence="Every week"
          limit={6}
          emptyText="New dates are published on Luma and announced on Telegram. Subscribe and you will hear first."
        />
      </Section>

      <Section index={2} label="The schedule" title="Four months at SAIL, week by week.">
        <Rhythm caption={rhythm} wide />
        <div className="mt-14">
          <p className="label mb-3">Times and places</p>
          <RowList
            items={activities.map((a) => ({
              title: a.name,
              text: a.when,
              href: a.href,
              meta: <span className="label hidden text-sail-ink sm:inline">{a.cadence}</span>,
            }))}
          />
        </div>
      </Section>

      <EventsArchive events={allEvents} builtAt={builtAt} limit={6} label="Recent events" index={3} />

      <StayInTheLoop index={4} />
    </>
  );
}

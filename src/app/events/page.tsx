import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { EventsArchive } from "@/components/events";
import { LumaCalendar, StayInTheLoop, SubscribeLinks } from "@/components/Luma";
import { InfoRows, PageHeader, Section } from "@/components/blocks";
import { allEvents, builtAt } from "@/lib/events";
import { meetup } from "@/content/site";

const path = "/events";

export const metadata: Metadata = pageMetadata({
  title: "AI safety events at EPFL",
  description:
    "Talks, hackathons, workshops and reading groups on AI safety at EPFL in Lausanne. Register on Luma, or subscribe to the SAIL calendar.",
  path,
});

export default function EventsPage() {
  return (
    <>
      <PageHeader
        crumb="Events"
        path={path}
        title="Talks, hackathons and reading groups at EPFL."
        lead="Registration happens on Luma. Subscribe once and new SAIL events reach you by email, or add the calendar to the app you already use."
      />

      <Section
        index={1}
        label="Coming up"
        lead="Live from the SAIL calendar on Luma: new events appear here as soon as they are published."
        aside={<SubscribeLinks />}
      >
        <LumaCalendar />
      </Section>

      <EventsArchive events={allEvents} builtAt={builtAt} limit={5} label="Recent events" index={2} />

      {meetup && (
        <Section index={3} label="Every week">
          <InfoRows
            rows={[
              { label: "Informal meetup", value: `${meetup.day}, ${meetup.time}` },
              { label: "Where", value: meetup.place },
            ]}
          />
        </Section>
      )}

      <StayInTheLoop index={meetup ? 4 : 3} />
    </>
  );
}

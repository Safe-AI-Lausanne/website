import type { Metadata } from "next";
import { breadcrumbJsonLd, pageMetadata } from "@/lib/seo";
import JsonLd from "@/components/JsonLd";
import { StayInTheLoop } from "@/components/Luma";
import { Button, Section } from "@/components/blocks";
import {
  ActivitiesHero,
  ActivityCards,
  WhereToStart,
  type ComingEvent,
} from "@/components/activities-overview";
import { allEvents, builtAt } from "@/lib/events";

const path = "/activities";

export const metadata: Metadata = pageMetadata({
  title: "Activities",
  description:
    "Three ways to take part in AI safety in Lausanne: a reading group every two weeks, and an expert talk and a meetup each month. Open to everyone.",
  path,
});

// Events that had not ended when the site was built: each card picks its next date in the browser.
const comingUp: ComingEvent[] = allEvents
  .filter((e) => (e.endAt ?? e.startAt) >= builtAt)
  .map(({ id, name, startAt, endAt, timezone, url }) => ({
    id,
    name,
    startAt,
    endAt,
    timezone,
    url,
  }));

export default function ActivitiesPage() {
  return (
    <>
      <JsonLd data={breadcrumbJsonLd("Activities", path)} />
      <ActivitiesHero
        title="Read, listen, meet."
        lead="SAIL, the AI safety community in Lausanne, has three regular activities, so there is something almost every week. None of them needs a background in AI: start with whichever suits you."
        actions={
          <>
            <Button href="/events">See all dates</Button>
            <Button href="#where-to-start" variant="text">
              Where to start
            </Button>
          </>
        }
      />

      <Section index={1} label="The activities">
        <ActivityCards events={comingUp} builtAt={builtAt} />
      </Section>

      <Section
        id="where-to-start"
        index={2}
        label="Where to start"
        title="Not sure which one to try first?"
        lead="Talks and meetups need no preparation at all. For the reading group, you read the paper beforehand. Newcomers are welcome at all three."
      >
        <WhereToStart />
      </Section>

      <StayInTheLoop index={3} />
    </>
  );
}

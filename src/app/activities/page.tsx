import type { Metadata } from "next";
import { breadcrumbJsonLd, pageMetadata } from "@/lib/seo";
import JsonLd from "@/components/JsonLd";
import { EventsTeaser } from "@/components/events";
import { StayInTheLoop, SubscribeLinks } from "@/components/Luma";
import { Button, Section, SectionRule } from "@/components/blocks";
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
    "Four ways to take part in AI safety in Lausanne: a reading group every two weeks, monthly expert talks, meetups every two months and lunch together every week. Open to everyone.",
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
        title="Read, listen, meet, eat."
        lead="SAIL, the AI safety community in Lausanne, has four regular activities, so there is something every week. None of them needs a background in AI: start with whichever suits you."
        actions={
          <>
            <Button href="#coming-up">What’s coming up</Button>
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
        lead="Lunch, meetups and talks need no preparation at all. For the reading group, you read the paper beforehand. Newcomers are welcome at all four."
      >
        <WhereToStart />
      </Section>

      <section id="coming-up" className="py-14 lg:py-20">
        <div className="wrap">
          <SectionRule>
            <p className="label" data-reveal>
              <span className="mr-2 text-sail-ink tabular-nums">03</span>
              What’s coming up
            </p>
          </SectionRule>
          <div className="mt-8 grid gap-x-6 gap-y-10 lg:mt-10 lg:grid-cols-12">
            <div className="lg:sticky lg:top-28 lg:col-span-4 lg:self-start">
              <h2 data-reveal>The next dates.</h2>
              <p data-reveal className="lead mt-5 max-w-md">
                Every SAIL event is published on Luma. Subscribe and new dates
                reach you first.
              </p>
              <div data-reveal className="mt-8">
                <SubscribeLinks />
              </div>
            </div>
            <div className="lg:col-span-8">
              <EventsTeaser events={allEvents} builtAt={builtAt} />
              <p className="mt-8">
                <Button href="/events" variant="text">
                  All events
                </Button>
              </p>
            </div>
          </div>
        </div>
      </section>

      <StayInTheLoop index={4} />
    </>
  );
}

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
  title: "Activities: reading group, AI Safety Series and meetups",
  description:
    "SAIL's activities in Lausanne: an AI safety reading group, the AI Safety Series of talks by experts, and informal meetups with no agenda. Open to everyone, no background needed.",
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
        lead="SAIL, the AI safety community in Lausanne, has three regular activities. None of them needs a background in AI: start with whichever suits you."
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
        lead="Meetups and talks need no preparation at all. For the reading group, you read the paper beforehand. Newcomers are welcome at all three."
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

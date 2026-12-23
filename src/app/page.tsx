import type { Metadata } from "next";
import { EventsTeaser } from "@/components/events";
import JsonLd from "@/components/JsonLd";
import { followLinks, SubscribeLinks } from "@/components/Luma";
import { Blocks, Button, HomeHero, LogoMarquee, Notice, ProjectRow, Section } from "@/components/blocks";
import { allEvents, builtAt } from "@/lib/events";
import { homeJsonLd, homeTitle, pageMetadata } from "@/lib/seo";
import { site, volunteerCall } from "@/content/site";
import { projects } from "@/content/projects";
import { activities, rhythm } from "@/content/activities";
import { partners } from "@/content/people";

export const metadata: Metadata = {
  ...pageMetadata({
    title: site.name,
    shareTitle: site.name,
    description: site.description,
    path: "/",
  }),
  // "Safe AI Lausanne (SAIL): AI safety community in Lausanne", in the tab and in search results
  title: { absolute: homeTitle },
};

export default function Home() {
  return (
    <>
      <JsonLd data={homeJsonLd(allEvents, builtAt)} />
      <HomeHero
        notice={
          volunteerCall && (
            <Notice href={volunteerCall.formUrl} action="Apply">
              Volunteers wanted<span className="max-sm:hidden"> for next semester</span>
            </Notice>
          )
        }
        title="Steer AI before it steers us."
        lead="Safe AI Lausanne (SAIL) is an AI safety community in Lausanne that meets at EPFL. We help people go from worrying about AI to working on making it safe."
        actions={
          <>
            <Button href="/events">
              <span>
                See <span className="max-sm:hidden">upcoming </span>events
              </span>
            </Button>
            <Button href="/contact" variant="outline">
              Get involved
            </Button>
          </>
        }
      />

      <LogoMarquee items={partners} />

      <Section
        id="why"
        index={1}
        label="Why it matters"
        title="AI is getting more capable faster than we are learning to make it safe."
        lead="Frontier AI systems improve every year and are already used by millions of people. Keeping them reliable, honest and under human control is one of the most important technical problems of our time."
        aside={
          <Button href="/resources" variant="text">
            New to AI safety? Start here
          </Button>
        }
      >
        <Blocks
          items={[
            {
              title: "Capabilities are moving fast",
              text: "Each new generation of models can do more, and is deployed widely before we fully understand how it works or how it fails.",
            },
            {
              title: "Safety research needs people",
              text: "Far fewer researchers work on making AI interpretable, robust and controllable than on making it more capable.",
            },
            {
              title: "Newcomers can contribute now",
              text: "Evaluations, interpretability and robustness all have open problems that newcomers can work on. Our members have already published at top venues.",
            },
          ]}
        />
      </Section>

      <Section
        id="events"
        index={2}
        label="Events"
        title="Come to an event."
        lead="Reading-group sessions, talks and meetups. Follow the calendar to hear about new dates first."
        aside={<SubscribeLinks />}
      >
        <EventsTeaser events={allEvents} builtAt={builtAt} />
        <p className="mt-8">
          <Button href="/events" variant="text">
            All events
          </Button>
        </p>
      </Section>

      <Section
        id="activities"
        index={3}
        label="Activities"
        title="Three ways to take part."
        lead={rhythm}
        aside={
          <Button href="/activities" variant="text">
            All activities
          </Button>
        }
      >
        <Blocks
          numbered
          cols={3}
          items={activities.map((a) => ({
            title: a.name,
            text: (
              <>
                <span className="label mb-2.5 block text-sail-ink">{a.cadence}</span>
                {a.summary}
              </>
            ),
            href: a.href,
            action: "Learn more",
          }))}
        />
      </Section>

      <Section
        id="research"
        index={4}
        label="Research"
        title="Selected publications."
        lead="Recent AI safety papers by SAIL members (names in bold)."
      >
        <div className="border-t border-rule">
          {projects
            .filter((p) => p.featured)
            .map((p) => (
            <ProjectRow key={p.title} {...p} />
          ))}
        </div>
        <p className="mt-8">
          <Button href="/projects" variant="text">
            See our research
          </Button>
        </p>
      </Section>

      <Section id="join" index={5} label="Get involved" title="No background needed. Start with one event.">
        <Blocks
          items={[
            ...followLinks,
            ...(volunteerCall
              ? [
                  {
                    title: "Volunteer next semester",
                    text: volunteerCall.text,
                    href: volunteerCall.formUrl,
                    action: "Apply",
                  },
                ]
              : [{ title: "Email us", text: site.email, href: `mailto:${site.email}`, action: "Write to us" }]),
          ]}
        />
        <p className="mt-8 text-ink-2" data-reveal>
          Questions? Write to{" "}
          <a href={`mailto:${site.email}`} className="link">
            {site.email}
          </a>
          .
        </p>
      </Section>
    </>
  );
}

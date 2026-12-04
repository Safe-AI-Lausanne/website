import type { Metadata } from "next";
import { EventsTeaser } from "@/components/events";
import JsonLd from "@/components/JsonLd";
import { followLinks, SubscribeLinks } from "@/components/Luma";
import { Blocks, Button, HomeHero, LogoMarquee, Notice, ProjectRow, Section } from "@/components/blocks";
import { allEvents, builtAt } from "@/lib/events";
import { homeJsonLd, homeTitle, pageMetadata } from "@/lib/seo";
import { site, volunteerCall } from "@/content/site";
import { projects } from "@/content/projects";
import { partners } from "@/content/people";

export const metadata: Metadata = pageMetadata({
  title: homeTitle,
  absoluteTitle: true,
  description: site.description,
  path: "/",
});

export default function Home() {
  return (
    <>
      <JsonLd data={homeJsonLd(allEvents, builtAt)} />
      <HomeHero
        notice={
          volunteerCall && (
            <Notice href={volunteerCall.formUrl} action="Apply">
              Volunteers wanted for next semester
            </Notice>
          )
        }
        title="Helping make advanced AI safe, starting from Lausanne."
        lead="SAIL is an AI safety community in Lausanne. We read and discuss AI safety research, run hackathons and talks, and help members start research projects."
        actions={
          <>
            <Button href="/events">See upcoming events</Button>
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
              title: "Students can contribute now",
              text: "Evaluations, interpretability and robustness all have open problems that students can work on. Our members have already published at top venues.",
            },
          ]}
        />
      </Section>

      <Section id="what" index={2} label="What we do" title="Four ways to take part.">
        <Blocks
          cols={4}
          numbered
          items={[
            {
              title: "Reading group",
              text: "Every other Wednesday we discuss a recent AI safety paper. Reading it is the only preparation.",
              href: "/reading-group",
              action: "How it works",
            },
            {
              title: "Research",
              text: "Papers by SAIL members on AI safety, from a safety benchmark for AI agents to LLM watermarking.",
              href: "/projects",
              action: "See publications",
            },
            {
              title: "Hackathons and talks",
              text: "Weekend research sprints, workshops, and talks by researchers working in the field.",
              href: "/events",
              action: "See events",
            },
            {
              title: "Intro fellowship",
              text: "Weekly small-group sessions on the fundamentals of AI safety, for newcomers. Rounds are announced on Telegram.",
              href: site.links.telegram,
              action: "Join Telegram",
            },
          ]}
        />
      </Section>

      <Section
        id="events"
        index={3}
        label="Events"
        title="Come to an event."
        lead="Talks, hackathons and reading-group sessions at EPFL. Follow the calendar to hear about new dates first."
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
        id="research"
        index={4}
        label="Research"
        title="Selected publications."
        lead="Recent papers by SAIL members (names in bold)."
      >
        <div className="border-t border-rule">
          {projects.slice(0, 2).map((p) => (
            <ProjectRow key={p.title} {...p} />
          ))}
        </div>
        <p className="mt-8">
          <Button href="/projects" variant="text">
            All publications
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

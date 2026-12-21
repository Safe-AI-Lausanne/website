import type { Metadata } from "next";
import { faqJsonLd, pageMetadata } from "@/lib/seo";
import JsonLd from "@/components/JsonLd";
import { Blocks, Button, Faq, InfoRows, NumberedSteps, PageHeader, RowList, Section } from "@/components/blocks";
import { site, volunteerCall } from "@/content/site";
import { faqs } from "@/content/faq";
import { lunch, lunchEvery } from "@/content/lunch";

const path = "/contact";

export const metadata: Metadata = pageMetadata({
  title: "Get involved",
  description:
    "Ways to join SAIL: come to an event, join the reading group, start a research project or volunteer with us. No background in AI safety needed.",
  path,
});

const ext = { target: "_blank", rel: "noopener noreferrer", className: "link" } as const;

export default function ContactPage() {
  return (
    <>
      <PageHeader
        crumb="Get involved"
        path={path}
        title="There’s a place for you, whatever your background."
        lead="Most members started with no background in AI safety. The easiest first step is to join the Telegram group and come to an event."
        actions={
          <>
            <Button href={site.links.telegram}>Join Telegram</Button>
            <Button href={`mailto:${site.email}`} variant="text">
              Email us
            </Button>
          </>
        }
      />

      {volunteerCall && (
        <Section index={1} label="Volunteer" title={volunteerCall.title} lead={volunteerCall.text}>
          <Button href={volunteerCall.formUrl} variant="text">
            Fill in the volunteer form
          </Button>
        </Section>
      )}

      <Section index={2} label="How to start">
        <NumberedSteps
          steps={[
            { title: "Join the Telegram group", text: "Announcements, papers and discussion all happen there. Ask for the link with a short form, or in person at an event." },
            {
              title: "Come to an event",
              text: "A lunch, a reading-group session, a talk or a meetup is a good first step. Upcoming dates are on the Events page.",
            },
            {
              title: "Find your thing",
              text: "Keep coming to the reading group and the AI Safety Series, or start a research project.",
            },
          ]}
        />
      </Section>

      <Section index={3} label="Ways in">
        <RowList
          items={[
            {
              title: "Reading group",
              text: "Discuss a recent paper every other Wednesday.",
              href: "/reading-group",
            },
            {
              title: "AI Safety Series",
              text: "Talks by experts in AI safety, every two months.",
              href: "/ai-safety-series",
            },
            { title: "Meetups", text: "Relaxed evenings with no agenda, every two months.", href: "/meetups" },
            {
              title: "Weekly lunch",
              text: `Lunch together ${lunchEvery} at ${lunch.time} at the ${lunch.place}. Bring your own food.`,
              href: "/lunch",
            },
            {
              title: "Research",
              text: "Selected papers by SAIL members on AI safety.",
              href: "/projects",
            },
            {
              title: "Help run SAIL",
              text: "Organise events, present papers or help with outreach.",
              href: volunteerCall?.formUrl ?? `mailto:${site.email}`,
            },
          ]}
        />
      </Section>

      <Section index={4} label="Questions">
        <JsonLd data={faqJsonLd(faqs)} />
        <Faq items={faqs} />
      </Section>

      <Section index={5} label="For organisations" title="Researchers, labs and other groups.">
        <Blocks
          cols={4}
          items={[
            {
              title: "Academic institutions",
              text: "Visiting researchers, talks and joint projects, especially interdisciplinary ones.",
            },
            {
              title: "Industry",
              text: "Applied research projects and internships that connect research with deployment.",
            },
            { title: "NGOs and policy", text: "Work on AI governance, policy and societal impact." },
            {
              title: "Other AI safety groups",
              text: "Coordinating events, sharing resources and running things together.",
            },
          ]}
        />
      </Section>

      <Section index={6} label="Contact">
        <InfoRows
          rows={[
            {
              label: "Email",
              value: (
                <a href={`mailto:${site.email}`} className="link">
                  {site.email}
                </a>
              ),
            },
            {
              label: "Telegram",
              value: (
                <a href={site.links.telegram} {...ext}>
                  Community group
                </a>
              ),
            },
            {
              label: "LinkedIn",
              value: (
                <a href={site.links.linkedin} {...ext}>
                  Safe AI Lausanne
                </a>
              ),
            },
          ]}
        />
      </Section>
    </>
  );
}

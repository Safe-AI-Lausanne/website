import type { Metadata } from "next";
import Link from "next/link";
import { faqJsonLd, pageJsonLd, pageMetadata } from "@/lib/seo";
import JsonLd from "@/components/JsonLd";
import { Blocks, Button, Faq, InfoRows, NumberedSteps, PageHeader, RowList, Section } from "@/components/blocks";
import { site, telegramCta, volunteerCall } from "@/content/site";
import { faqs } from "@/content/faq";

const path = "/contact";

export const metadata: Metadata = pageMetadata({
  title: "Get involved in AI safety",
  description:
    "Ways into AI safety in Lausanne: come to a SAIL event at EPFL, join the reading group, give a talk or volunteer. Free, in English, and no background needed.",
  path,
});

const ext = { target: "_blank", rel: "noopener noreferrer", className: "link" } as const;

export default function ContactPage() {
  const partnerMail = `mailto:${site.email}?subject=${encodeURIComponent("Working together with SAIL")}`;
  return (
    <>
      <JsonLd data={pageJsonLd({ name: "Get involved", path, type: "FAQPage", mainEntity: faqJsonLd(faqs) })} />
      <PageHeader
        crumb="Get involved"
        title="There’s a place for you, whatever your background."
        lead="Most members started with no background in AI safety. The easiest first step is to come to an event at EPFL: they are free, in English and open to everyone."
        actions={
          <>
            <Button href="/events">See upcoming events</Button>
            <Button href={site.links.telegram} variant="text">
              {telegramCta}
            </Button>
          </>
        }
      />

      <Section id="start" index={1} label="How to start">
        <NumberedSteps
          steps={[
            {
              title: "Come to an event",
              text: (
                <>
                  A reading-group session, a talk or a meetup is a good first step. They are free and in English.
                  Upcoming dates are on the{" "}
                  <Link href="/events" className="link">
                    Events page
                  </Link>
                  .
                </>
              ),
            },
            {
              title: "Join the Telegram group",
              text: (
                <>
                  Announcements, papers and discussion all happen there.{" "}
                  <Link href={site.links.telegram} className="link">
                    Read our community norms and ask for the link
                  </Link>{" "}
                  (we reply within 5 working days), or ask us in person at an event.
                </>
              ),
            },
            {
              title: "Find your thing",
              text: "Keep coming to the reading group, the talks and the meetups, or help run SAIL as a volunteer.",
            },
          ]}
        />
      </Section>

      <Section id="ways-in" index={2} label="Ways in">
        <RowList
          items={[
            {
              title: "Reading group",
              text: "Discuss a recent paper every two weeks.",
              href: "/reading-group",
            },
            {
              title: "AI Safety Series",
              text: "Talks by experts in AI safety, every month.",
              href: "/ai-safety-series",
            },
            { title: "Meetups", text: "Relaxed evenings with no agenda, every month.", href: "/meetups" },
            {
              title: "Give a talk",
              text: "Working on AI safety? Propose a talk for the AI Safety Series with a short form.",
              href: site.links.speakerForm,
            },
            {
              title: "Help run SAIL",
              text: "Organise events, present papers or help with outreach.",
              href: volunteerCall?.formUrl ?? `mailto:${site.email}`,
            },
          ]}
        />
      </Section>

      {volunteerCall && (
        <Section id="volunteer" index={3} label="Volunteer" title={volunteerCall.title} lead={volunteerCall.text}>
          <Button href={volunteerCall.formUrl} variant="text">
            Fill in the volunteer form
          </Button>
        </Section>
      )}

      <Section
        id="organisations"
        index={volunteerCall ? 4 : 3}
        label="For organisations"
        title="Researchers, labs and other groups."
        lead="Want to give a talk, host an event or do something together? Write to us."
        aside={
          <Button href={partnerMail} variant="text">
            Email us about working together
          </Button>
        }
      >
        <Blocks
          cols={4}
          items={[
            {
              title: "Academic institutions",
              text: "Visiting researchers and talks, especially interdisciplinary ones.",
            },
            {
              title: "Industry",
              text: "Talks and events that connect research with practice.",
            },
            { title: "NGOs and policy", text: "Work on AI governance, policy and societal impact." },
            {
              title: "Other AI safety groups",
              text: "Coordinating events, sharing resources and running things together.",
            },
          ]}
        />
      </Section>

      <Section id="faq" index={volunteerCall ? 5 : 4} label="Questions">
        <Faq items={faqs} />
      </Section>

      <Section id="contact" index={volunteerCall ? 6 : 5} label="Contact">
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
                <Link href={site.links.telegram} className="link">
                  {telegramCta}
                </Link>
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

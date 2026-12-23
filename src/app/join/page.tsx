import type { Metadata } from "next";
import Link from "next/link";
import { pageJsonLd, pageMetadata } from "@/lib/seo";
import JsonLd from "@/components/JsonLd";
import { Button, NoteBox, NumberedSteps, PageHeader, RowList, Section } from "@/components/blocks";
import { site, volunteerCall } from "@/content/site";

const path = "/join";

export const metadata: Metadata = pageMetadata({
  title: "Join our AI safety Telegram group",
  description:
    "How to join the Safe AI Lausanne Telegram group, where we share AI safety talks, reading groups and meetups, and the community norms everyone in it agrees to.",
  path,
});

/** The community norms. Joining the Telegram group means agreeing to them. */
const norms = [
  {
    title: "Be respectful.",
    text: "Disagree with ideas, not with people. No insults, harassment or discrimination, for any reason.",
  },
  {
    title: "Welcome newcomers.",
    text: "Many members are new to AI safety. No question is too basic: answer kindly and help people find their way in.",
  },
  {
    title: "Discuss in good faith.",
    text: "Explain your reasoning, share sources when you can, and be open to changing your mind.",
  },
  {
    title: "Stay on topic.",
    text: "Keep to AI safety, our events and related opportunities. No spam or advertising: ask an organiser before promoting something.",
  },
  {
    title: "Respect privacy.",
    text: "What members share in the group stays in the group. Don’t post screenshots or anyone’s personal details elsewhere without their permission.",
  },
];

export default function JoinPage() {
  const reportMail = `mailto:${site.email}?subject=${encodeURIComponent("A concern about the SAIL community")}`;
  return (
    <>
      <JsonLd data={pageJsonLd({ name: "Join", path })} />
      <PageHeader
        crumb="Join"
        title="Join the community."
        lead="Our Telegram group is where we announce our talks, reading groups and meetups, and where people in Lausanne talk about AI safety. It’s open to anyone interested in AI safety, whatever their background. Joining it means agreeing to our community norms."
        actions={
          <>
            <Button href="#norms">Read the community norms</Button>
            <Button href={site.links.telegramForm} variant="text">
              Ask for the Telegram link
            </Button>
          </>
        }
      />

      <Section id="how" index={1} label="How it works">
        <NumberedSteps
          steps={[
            {
              title: "Read the community norms",
              text: "They’re short, and they’re just below. By joining the group you agree to follow them.",
            },
            {
              title: "Fill in the short form",
              text: (
                <>
                  It takes about 3 minutes: your name, your email and a few questions about you. Only the organisers
                  see your answers (see our{" "}
                  <Link href="/legal#privacy" className="link">
                    privacy policy
                  </Link>
                  ). Prefer to ask in person? Ask any of us at an event.
                </>
              ),
            },
            {
              title: "Get the link by email",
              text: "We reply within 5 working days with the link to the group. When you join, say hello: who you are and what brings you to AI safety.",
            },
          ]}
        />
      </Section>

      <Section
        id="norms"
        index={2}
        label="Community norms"
        title="What we ask of everyone."
        lead="These norms apply in our Telegram group and at SAIL events. They keep SAIL a welcoming and useful place for everyone who cares about making AI safe."
      >
        <RowList items={norms} />
        <div className="mt-10 space-y-8">
          <NoteBox>
            If someone breaks these norms, the organisers may delete their messages. Anyone who keeps breaking them,
            or who harasses someone, may be removed from the group and from our events. We may update the norms; the
            current version is always on this page.
          </NoteBox>
          <Button href={site.links.telegramForm}>I agree: ask for the Telegram link</Button>
        </div>
      </Section>

      <Section
        id="concern"
        index={3}
        label="Something wrong?"
        title="Tell an organiser."
        lead={
          <>
            If something in the group or at an event makes you uncomfortable, tell one of us in person or by private
            message, or email us at{" "}
            <a href={reportMail} className="link">
              {site.email}
            </a>
            . We keep every report confidential.
          </>
        }
      />

      <Section id="ways-in" index={4} label="Other ways in">
        <RowList
          items={[
            {
              title: "Come to an event",
              text: "Talks, reading groups and meetups: free, in English and open to everyone.",
              href: "/events",
            },
            {
              title: "Start reading",
              // A no-break space before the last word, so "programme." never sits alone on a line (phones)
              text: "The reading, courses and communities we recommend, from a first read to a research\u00a0programme.",
              href: "/resources",
            },
            {
              title: "Help run SAIL",
              text: "Organise events, present papers or help with outreach.",
              href: volunteerCall?.formUrl ?? `mailto:${site.email}`,
            },
          ]}
        />
      </Section>
    </>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { aboutJsonLd, pageMetadata } from "@/lib/seo";
import JsonLd from "@/components/JsonLd";
import {
  Blocks,
  Button,
  FramedPhoto,
  InfoRows,
  LogoMarquee,
  PageHeader,
  Section,
} from "@/components/blocks";
import {
  funders,
  home,
  site,
  telegramCta,
  volunteerCall,
} from "@/content/site";
import { partners, team } from "@/content/people";
import { TeamBoard } from "@/components/Team";

const path = "/about";

export const metadata: Metadata = pageMetadata({
  // Not "About SAIL": for a search for the name ("SAIL Lausanne"), the home page should be the result
  title: "About us: our aims, team and funders",
  description:
    "Safe AI Lausanne (SAIL) is an AI safety community in Lausanne that holds its events at EPFL. Our aims, how we work, and who funds and supports us.",
  path,
});

const ext = {
  target: "_blank",
  rel: "noopener noreferrer",
  className: "link",
} as const;

// The team photo, in public/about/ (team-800.jpg and team-1600.jpg, 4:3; src names the -1600 one)
const teamPhoto = {
  src: "/about/team-1600.jpg",
  alt: "Six members of the SAIL team standing in front of a projected Safe AI Lausanne slide in an EPFL lecture hall",
};

export default function AboutPage() {
  // The team section is shown only when the list in src/content/people.ts is filled in; later sections shift their numbers by one.
  const hasTeam = team.length > 0;
  const t = hasTeam ? 1 : 0;
  return (
    <>
      <JsonLd data={aboutJsonLd(path)} />
      <PageHeader
        crumb="About"
        title="A community in Lausanne working to make AI go well."
        lead="Safe AI Lausanne (SAIL) is an AI safety community in Lausanne of people concerned about the risks that advanced AI can pose. We want to develop the talent to reduce them, and bring together the people who care about them."
        actions={
          <>
            <Button href="/contact">Get involved</Button>
            {hasTeam && (
              <Button href="#team" variant="outline">
                Meet the team
              </Button>
            )}
          </>
        }
        media={
          <FramedPhoto
            photo={teamPhoto}
            caption="The SAIL team at EPFL, December 2026"
          />
        }
      />

      <Section
        index={1}
        label="Our aims"
        title="Take the risks of AI seriously, and help more people work on them."
        lead="AI systems become more capable every year. We think some of the risks they bring are serious, and that too few people are working to reduce them."
      >
        <Blocks
          items={[
            {
              title: "Develop talent",
              text: "Help students, researchers and professionals in Lausanne learn about AI safety and take their first steps into the field.",
            },
            {
              title: "Bring people together",
              text: "Connect the people who care about AI risk, across universities and disciplines, and with the wider AI safety community.",
            },
            {
              title: "Open the conversation",
              text: "Talks and meetups open to everyone, so anyone in Lausanne can learn about the risks and discuss them.",
            },
          ]}
        />
      </Section>

      {hasTeam && (
        <Section
          id="team"
          index={2}
          label="Team"
          title="Meet the people behind SAIL."
          lead={
            <>
              We’re all volunteers. Between us, we run the{" "}
              <Link href="/ai-safety-series" className="link">
                talks
              </Link>
              , the{" "}
              <Link href="/reading-group" className="link">
                reading group
              </Link>{" "}
              and the{" "}
              <Link href="/meetups" className="link">
                meetups
              </Link>
              , and build SAIL’s partnerships with other groups.
            </>
          }
        >
          <TeamBoard people={team} />
        </Section>
      )}

      <Section
        index={2 + t}
        label="Join the team"
        title={volunteerCall?.title ?? "Want to join the team?"}
        lead={
          volunteerCall?.text ??
          "Organise events, present papers or help with outreach."
        }
        aside={
          volunteerCall ? (
            <Button href={volunteerCall.formUrl}>Apply to volunteer</Button>
          ) : (
            <Button href={`mailto:${site.email}`}>Write to us</Button>
          )
        }
      />

      <Section index={3 + t} label="How we work">
        <Blocks
          cols={4}
          items={[
            {
              title: "Scientific rigour",
              text: "Evidence-based approaches grounded in solid technical foundations and empirical evaluation.",
            },
            {
              title: "Global perspective",
              text: "AI safety is a global challenge. We welcome members from all backgrounds and disciplines.",
            },
            {
              title: "Collaboration",
              text: "We work with labs and other AI safety groups to share knowledge and coordinate efforts.",
            },
            {
              title: "Long-term thinking",
              text: "We work on today’s problems while keeping in mind where AI capabilities are heading.",
            },
          ]}
        />
      </Section>

      <Section index={4 + t} label="Where we are">
        <InfoRows
          rows={[
            {
              label: "Where we meet",
              value: (
                <>
                  <a href={home.url} {...ext}>
                    {home.name}
                  </a>
                  , Lausanne. EPFL is where we hold our events.
                </>
              ),
            },
            {
              label: "Funded by",
              value: (
                <ul className="space-y-2">
                  {funders.map((f) => (
                    <li key={f.name}>
                      <a href={f.url} {...ext}>
                        {f.name}
                      </a>
                      {f.note && ` (${f.note})`}.{" "}
                      <span className="text-ink-2">{f.about}</span>
                    </li>
                  ))}
                </ul>
              ),
            },
            {
              label: "Part of",
              value: (
                <a href={site.links.eaLausanne} {...ext}>
                  Effective Altruism Lausanne
                </a>
              ),
            },
          ]}
        />
      </Section>

      <LogoMarquee items={partners} label="Funders and partners" />

      <Section index={5 + t} label="Contact">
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
              label: "Events",
              value: (
                <a href={site.links.luma} {...ext}>
                  luma.com/sailausanne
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

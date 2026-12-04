import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { Blocks, Button, InfoRows, LogoMarquee, PageHeader, PersonCard, Section } from "@/components/blocks";
import { funders, home, site, volunteerCall } from "@/content/site";
import { partners, team } from "@/content/people";

const path = "/about";

export const metadata: Metadata = pageMetadata({
  title: "About SAIL",
  description:
    "About SAIL (Safe AI Lausanne), an AI safety community in Lausanne: what we believe, how we work, our research areas, funders and partners.",
  path,
});

const areas = [
  { title: "Interpretability", text: "Understanding how models reach their outputs, from features to circuits." },
  { title: "Alignment", text: "Making systems pursue intended goals: reward modelling, human feedback, oversight." },
  {
    title: "Robustness",
    text: "Reliable behaviour under distribution shift, adversarial inputs and unexpected conditions.",
  },
  { title: "Evaluation", text: "Benchmarks and methods to measure capabilities and risks before deployment." },
  { title: "Governance", text: "Policy, standards and institutions for the development of advanced AI." },
  { title: "Security", text: "Protecting AI systems from misuse and studying dual-use risks." },
];

const ext = { target: "_blank", rel: "noopener noreferrer", className: "link" } as const;

export default function AboutPage() {
  // The team section is shown only when the list in src/content/people.ts is filled in; later sections shift their numbers by one.
  const hasTeam = team.length > 0;
  const t = hasTeam ? 1 : 0;
  return (
    <>
      <PageHeader
        crumb="About"
        path={path}
        title="A community in Lausanne working to make AI go well."
        lead="Safe AI Lausanne (SAIL) was founded on the belief that, as AI systems become more powerful and pervasive, making them safe and aligned with human values is one of the most important challenges of our time."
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
      />

      <Section index={1} label="What we believe">
        <div className="max-w-3xl space-y-5 text-[clamp(18px,1.5vw,20px)] leading-relaxed">
          <p>
            We are a group committed to research, education and community around AI safety. We want Lausanne to be a
            place where students, researchers and professionals work together on making AI systems safer and more
            beneficial.
          </p>
          <p className="text-ink-2">
            Papers by our members include a NeurIPS 2025 spotlight, two 2026 workshop papers and an ICLR 2027
            submission. Several members have gone on to the MATS research programme.
          </p>
        </div>
      </Section>

      {hasTeam && (
        <Section
          id="team"
          index={2}
          label="Team"
          title="The people behind SAIL."
          lead="SAIL is run by a team of volunteers."
        >
          <div className="grid grid-cols-2 gap-x-5 gap-y-10 sm:gap-x-6 sm:gap-y-12 lg:grid-cols-4">
            {team.map((p) => (
              <PersonCard key={p.name} {...p} />
            ))}
          </div>
        </Section>
      )}

      <Section
        index={2 + t}
        label="Join the team"
        title={volunteerCall?.title ?? "Want to join the team?"}
        lead={volunteerCall?.text ?? "Organise events, present papers or help with outreach."}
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

      <Section index={4 + t} label="Research areas" lead="Our members work across the field.">
        <Blocks items={areas} />
      </Section>

      <Section index={5 + t} label="Where we are">
        <InfoRows
          rows={[
            {
              label: "Where we meet",
              value: (
                <>
                  <a href={home.url} {...ext}>
                    {home.name}
                  </a>
                  , Lausanne. EPFL is where we hold our events and where our members do their research projects.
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
                      {f.note && ` (${f.note})`}. <span className="text-ink-2">{f.about}</span>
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

      <Section index={6 + t} label="Contact">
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
              label: "Events",
              value: (
                <a href={site.links.luma} {...ext}>
                  luma.com/safe-ai-lausanne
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

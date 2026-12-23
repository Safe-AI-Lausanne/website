import type { Metadata } from "next";
import { pageJsonLd, pageMetadata } from "@/lib/seo";
import JsonLd from "@/components/JsonLd";
import { Button, PageHeader, ResourceList, Section } from "@/components/blocks";
import { resourceGroups } from "@/content/resources";
import { site } from "@/content/site";

const path = "/resources";

export const metadata: Metadata = pageMetadata({
  title: "Where to start with AI safety",
  description:
    "Where to start with AI safety: introductory reading, courses, programmes and communities recommended by Safe AI Lausanne members, from a first read to research.",
  path,
});

export default function ResourcesPage() {
  return (
    <>
      <JsonLd data={pageJsonLd({ name: "Resources", path })} />
      <PageHeader
        crumb="Resources"
        title="Where to start with AI safety."
        lead="AI safety is about keeping AI systems reliable, honest and under human control. Here is a short list of the reading, courses and communities we recommend, from a first read to a research\u00a0programme."
      />
      {resourceGroups.map((group, i) => (
        <Section
          key={group.title}
          index={i + 1}
          label={group.title}
          lead={group.intro}
        >
          <ResourceList items={group.items} numbered={group.numbered} />
        </Section>
      ))}
      <Section
        index={resourceGroups.length + 1}
        label="Next step"
        title="Talk it through with others."
        lead="The reading group is the easiest way to go from reading about AI safety to discussing it."
      >
        <div className="flex flex-wrap items-center gap-x-7 gap-y-4">
          <Button href="/reading-group">See the reading group</Button>
          <Button
            href={`mailto:${site.email}?subject=${encodeURIComponent("A question about AI safety")}`}
            variant="text"
          >
            Ask us by email
          </Button>
        </div>
      </Section>
    </>
  );
}

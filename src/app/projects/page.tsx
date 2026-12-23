import type { Metadata } from "next";
import { pageJsonLd, pageMetadata, publicationsJsonLd } from "@/lib/seo";
import JsonLd from "@/components/JsonLd";
import { PageHeader, ProjectRow, RowList, Section } from "@/components/blocks";
import { projects } from "@/content/projects";

const path = "/projects";

export const metadata: Metadata = pageMetadata({
  // Not "SAIL": for a search for the name, the home page should be the result
  title: "AI safety research by our members",
  description:
    "AI safety research by Safe AI Lausanne members: papers on harmful agent behaviour, evaluation awareness, LLM watermarking, faithful reasoning and memorization.",
  path,
});

export default function ResearchPage() {
  // Group the papers by year, keeping the order they are listed in.
  const years = [...new Set(projects.map((p) => p.term))];

  return (
    <>
      <JsonLd
        data={pageJsonLd({
          name: "Research",
          path,
          type: "CollectionPage",
          mainEntity: publicationsJsonLd("Selected publications", projects),
        })}
      />
      <PageHeader
        crumb="Research"
        title="Selected AI safety publications."
        lead="AI safety papers by SAIL members: benchmarks for harmful agent behaviour, evaluation awareness, watermarking, faithful reasoning and memorization. Names in bold are SAIL members."
      />

      {years.map((year, i) => (
        <Section key={year} index={i + 1} label={year}>
          <div className="border-t border-rule">
            {projects
              .filter((p) => p.term === year)
              .map((p) => (
                <ProjectRow key={p.title} {...p} showTerm={false} />
              ))}
          </div>
        </Section>
      ))}

      <Section
        index={years.length + 1}
        label="Next step"
        title="Want to get into AI safety research?"
        lead="Start with the reading group, where we discuss papers like these, and the reading, courses and research programmes we recommend."
      >
        <RowList
          items={[
            { title: "Reading group", text: "Discuss a recent paper every two weeks.", href: "/reading-group" },
            {
              title: "Resources",
              // A no-break space before the last word, so "programme." never sits alone on a line (phones)
              text: "From a first read to a research\u00a0programme.",
              href: "/resources",
            },
          ]}
        />
      </Section>
    </>
  );
}

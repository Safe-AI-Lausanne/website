import type { Metadata } from "next";
import { publicationsJsonLd, pageMetadata } from "@/lib/seo";
import JsonLd from "@/components/JsonLd";
import { PageHeader, ProjectRow, Section } from "@/components/blocks";
import { projects } from "@/content/projects";

const path = "/projects";

export const metadata: Metadata = pageMetadata({
  title: "Selected publications on AI safety",
  description:
    "Selected AI safety papers by members of SAIL (Safe AI Lausanne): benchmarks for harmful agent behaviour, evaluation awareness, watermarking, faithful reasoning and memorization.",
  path,
});

export default function ResearchPage() {
  // Group the papers by year, keeping the order they are listed in.
  const years = [...new Set(projects.map((p) => p.term))];

  return (
    <>
      <JsonLd data={publicationsJsonLd("Selected publications", path, projects)} />
      <PageHeader
        crumb="Research"
        path={path}
        title="Selected publications."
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
    </>
  );
}

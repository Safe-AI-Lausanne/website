import type { Metadata } from "next";
import { Button, PageHeader } from "@/components/blocks";

// Next.js also adds "noindex" by itself; saying it here replaces the layout's "index, follow".
export const metadata: Metadata = { title: "Page not found", robots: { index: false, follow: true } };

export default function NotFound() {
  return (
    <PageHeader
      crumb="Not found"
      title="This page doesn’t exist."
      lead="It may have moved when we redesigned the site."
      rule={false}
      actions={
        <>
          <Button href="/">Go to the home page</Button>
          <Button href="/events" variant="text">
            Upcoming events
          </Button>
          <Button href="/contact" variant="text">
            Get involved
          </Button>
        </>
      }
    />
  );
}

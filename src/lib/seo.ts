// Search engines and link previews: page titles, descriptions, canonical URLs,
// the preview image, and the structured data (JSON-LD) on the home page.
import type { Metadata } from "next";
import { nameMatches, SAIL_CALENDAR_ID, type EventMatch, type SailEvent } from "@/lib/luma";
import { funders, site } from "@/content/site";
import { activities } from "@/content/activities";
import { legal } from "@/content/legal";
import type { Faq } from "@/content/faq";
import type { Project } from "@/content/projects";

/**
 * Browser tabs show the page's name and the short name: "Events · SAIL" (the layout adds " · SAIL").
 * The home page, and any page without a title of its own, is just "Safe AI Lausanne": Google shows
 * the home page's title in search results, and uses it with the WebSite data below as the site's name.
 */
export const homeTitle = site.name;
export const titleTemplate = `%s · ${site.shortName}`;

/** Image shown when a link to the site is shared (public/og-image.png, made from the logo). */
const previewImage = {
  url: "/og-image.png",
  width: 1200,
  height: 630,
  alt: "The SAIL logo next to the words Safe AI Lausanne, an AI safety community in Lausanne",
};

/** Open Graph fields shared by every page. Each page adds its own title, description and URL. */
export const openGraph: NonNullable<Metadata["openGraph"]> = {
  type: "website",
  siteName: site.name,
  locale: "en_GB",
  images: [previewImage],
};

export const twitter: NonNullable<Metadata["twitter"]> = {
  card: "summary_large_image",
  images: [previewImage],
};

/**
 * Metadata for one page: its title, short, as in the menu ("Events": the tab reads "Events · SAIL"),
 * its description (one or two sentences for search results and link previews), canonical URL and
 * link previews. `path` is the page's address, e.g. "/events".
 */
export function pageMetadata({
  title,
  description,
  path,
  shareTitle = `${title} · ${site.name}`,
}: {
  title: string;
  description: string;
  path: string;
  /** Title of the link preview when the page is shared (default: "Events · Safe AI Lausanne") */
  shareTitle?: string;
}): Metadata {
  const images = [pagePreview(path, shareTitle)];
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { ...openGraph, title: shareTitle, description, url: path, images },
    twitter: { ...twitter, title: shareTitle, description, images },
  };
}

/**
 * The page's own link-preview image (its name, headline and how often it happens, beside a photo
 * or graphic): public/og/<address>/<name>.jpg, "home" for /. The address is written on each image. Made by scripts/og/render.mjs: run it again after adding a page
 * or changing a headline.
 */
function pagePreview(path: string, alt: string) {
  const name = path === "/" ? "home" : path.slice(1).replaceAll("/", "-");
  const host = new URL(site.url).host;
  return { url: `/og/${host}/${name}.jpg`, width: 1200, height: 630, type: "image/jpeg", alt };
}

/* ---------- Structured data (schema.org JSON-LD) ---------- */

const context = "https://schema.org";
const organizationId = `${site.url}/#organization`;
/** SAIL, as referred to from other items (the full description is on the home page). */
const sail = { "@type": "Organization", "@id": organizationId, name: site.name, url: site.url };
const lausanne = { "@type": "PostalAddress", addressLocality: "Lausanne", addressCountry: "CH" };

/** The first paragraph of an event description, at most `max` characters. */
function firstParagraph(text: string | null, max = 300) {
  if (!text) return null;
  const first = (text.split(/\n\s*\n/).find((p) => p.trim().length > 40) ?? text).replace(/\s+/g, " ").trim();
  return first.length <= max ? first : `${first.slice(0, first.lastIndexOf(" ", max))}…`;
}

/** Talks: their performer is the speaker, whom Luma does not name */
const talks = activities.find((a) => a.href === "/ai-safety-series")?.match;

/** Registration on Luma, when Luma says what it costs (a price of 0 when free). */
function offerJsonLd(e: SailEvent) {
  const t = e.tickets;
  if (!t || (!t.free && t.price === undefined)) return null;
  return {
    "@type": "Offer",
    url: e.url,
    price: t.free ? 0 : t.price,
    priceCurrency: t.free ? "CHF" : t.currency,
    availability: `https://schema.org/${t.soldOut ? "SoldOut" : "InStock"}`,
  };
}

/**
 * An event, from the facts Luma gives us. Only events held at EPFL are described
 * (their place is known to be in Lausanne, in person). SAIL is named as organiser only
 * for events on its own Luma calendar, and as the performer of those it runs itself
 * (reading group, meetups, workshops), not of talks. An event listed on Luma is scheduled.
 */
function eventJsonLd(e: SailEvent) {
  const description = firstParagraph(e.description);
  const ours = e.calendarId === SAIL_CALENDAR_ID;
  const offer = offerJsonLd(e);
  return {
    "@type": "Event",
    name: e.name,
    startDate: e.startAt,
    ...(e.endAt ? { endDate: e.endAt } : {}),
    eventStatus: "https://schema.org/EventScheduled",
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    url: e.url,
    location: { "@type": "Place", name: e.location, address: lausanne },
    ...(e.coverUrl ? { image: e.coverUrl } : {}),
    ...(description ? { description } : {}),
    ...(offer ? { offers: offer } : {}),
    ...(ours ? { organizer: sail } : {}),
    ...(ours && !nameMatches(e.name, talks ?? []) ? { performer: sail } : {}),
  };
}

/**
 * The upcoming events a page lists (same rule as the event lists in src/components/events.tsx:
 * not ended when the site was built, optionally only names containing `match`, at most `limit`),
 * keeping those held at EPFL.
 */
function upcomingAtEpfl(events: SailEvent[], builtAt: string, { match, limit }: { match?: EventMatch; limit: number }) {
  return events
    .filter((e) => nameMatches(e.name, match))
    .filter((e) => (e.endAt ?? e.startAt) >= builtAt)
    .slice(0, limit)
    .filter((e) => e.location?.includes("EPFL"));
}

/**
 * Home page: who SAIL is (Organization), the website itself (WebSite, which gives
 * search engines the site's name), and the upcoming events listed on the page.
 */
export function homeJsonLd(events: SailEvent[], builtAt: string) {
  const organization = {
    ...sail,
    // The other names people search for: "SAIL", "SAIL Lausanne"
    alternateName: [site.shortName, `${site.shortName} Lausanne`],
    logo: { "@type": "ImageObject", url: `${site.url}/logo.png`, width: 1250, height: 1250 },
    image: `${site.url}${previewImage.url}`,
    description: site.description,
    email: site.email,
    address: lausanne,
    location: { "@type": "Place", name: site.city, address: lausanne },
    knowsAbout: ["AI safety", "AI alignment", "Interpretability", "AI safety in Switzerland"],
    areaServed: { "@type": "City", name: "Lausanne", containedInPlace: { "@type": "Country", name: "Switzerland" } },
    parentOrganization: { "@type": "Organization", name: legal.organisation, url: legal.organisationUrl },
    funder: funders.map((f) => ({ "@type": "Organization", name: f.name, url: f.url })),
    sameAs: [site.links.linkedin, site.links.luma],
  };

  const website = {
    "@type": "WebSite",
    "@id": `${site.url}/#website`,
    // The home page's address, as Google asks for the site name
    url: `${site.url}/`,
    name: site.name,
    alternateName: [site.shortName, `${site.shortName} Lausanne`],
    inLanguage: "en",
    publisher: { "@id": organizationId },
  };

  // The same events the home page shows: the next three.
  const upcoming = upcomingAtEpfl(events, builtAt, { limit: 3 });

  return { "@context": context, "@graph": [organization, website, ...upcoming.map(eventJsonLd)] };
}

/** Upcoming events listed on a page, or null when there are none to describe. */
export function eventsJsonLd(events: SailEvent[], builtAt: string, opts: { match?: EventMatch; limit: number }) {
  const upcoming = upcomingAtEpfl(events, builtAt, opts);
  return upcoming.length ? { "@context": context, "@graph": upcoming.map(eventJsonLd) } : null;
}

/** The visible breadcrumb of an inner page: SAIL (home) / page name. */
/** SAIL › (parent ›) this page */
export function breadcrumbJsonLd(name: string, path: string, parent?: { name: string; path: string }) {
  const trail = [
    { name: site.shortName, item: site.url },
    ...(parent ? [{ name: parent.name, item: `${site.url}${parent.path}` }] : []),
    { name, item: `${site.url}${path}` },
  ];
  return {
    "@context": context,
    "@type": "BreadcrumbList",
    itemListElement: trail.map((t, i) => ({ "@type": "ListItem", position: i + 1, ...t })),
  };
}

/** The papers on the publications page: title, authors, link and year, as listed in src/content/projects.ts. */
export function publicationsJsonLd(name: string, path: string, papers: Project[]) {
  return {
    "@context": context,
    "@type": "ItemList",
    name,
    url: `${site.url}${path}`,
    numberOfItems: papers.length,
    itemListElement: papers.map((p, i) => ({
      "@type": "ListItem",
      position: i + 1,
      item: {
        "@type": "ScholarlyArticle",
        name: p.title,
        author: p.authors.map((author) => ({ "@type": "Person", name: author })),
        ...(p.paperUrl ? { url: p.paperUrl } : {}),
        datePublished: p.term,
      },
    })),
  };
}

/** The questions and answers shown on the Get involved page, word for word. */
export function faqJsonLd(items: Faq[]) {
  return {
    "@context": context,
    "@type": "FAQPage",
    mainEntity: items.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
}

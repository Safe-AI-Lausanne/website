// Search engines and link previews: page titles, descriptions, canonical URLs,
// the preview image, and the structured data (JSON-LD) on every page.
import type { Metadata } from "next";
import { nameMatches, shortPlace, type EventMatch, type SailEvent } from "@/lib/luma";
import { funders, home, site } from "@/content/site";
import { activities, type Activity } from "@/content/activities";
import { legal } from "@/content/legal";
import { team } from "@/content/people";
import type { Faq } from "@/content/faq";
import type { Project } from "@/content/projects";

/**
 * Titles say what the page is about, then the full name: "AI safety events in Lausanne · Safe AI Lausanne"
 * (the layout adds " · Safe AI Lausanne"). "SAIL" alone is not used: in search results it is a sailing
 * club. The home page, and any page without a title of its own, names SAIL and what it is; Google uses
 * the WebSite data below for the site's name.
 */
export const homeTitle = `${site.name} (${site.shortName}): AI safety community in Lausanne`;
export const titleTemplate = `%s · ${site.name}`;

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
 * Metadata for one page: its title, the page's topic ("AI safety events in Lausanne": the tab reads
 * "AI safety events in Lausanne · Safe AI Lausanne"),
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
//
// Each page renders one graph, with <JsonLd data={…} /> at the top of the page: the page itself, its
// breadcrumb and what it shows (SAIL, events, questions, papers). Items name each other by "@id", so
// search engines see one SAIL and one website however many pages mention them. Only what the page
// shows is described. SAIL meets at EPFL but is not part of it: EPFL appears only as the place.

const context = "https://schema.org";
const organizationId = `${site.url}/#organization`;
const websiteId = `${site.url}/#website`;
/** A page's address, as in its canonical link (the home page without a slash) */
const pageUrl = (path: string) => (path === "/" ? site.url : `${site.url}${path}`);
/** An activity as a series of events, described on the activity's page */
const seriesId = (a: Activity) => `${site.url}${a.href}#series`;
const offline = "https://schema.org/OfflineEventAttendanceMode";

/** SAIL, as referred to from other items (the full description is on the home and About pages). */
const sail = { "@type": "Organization", "@id": organizationId, name: site.name, url: site.url };

/** EPFL's address, as in the legal notice: "EPFL, 1015 Lausanne, Switzerland". */
const epflAddress = {
  "@type": "PostalAddress",
  streetAddress: home.name,
  postalCode: "1015",
  addressLocality: "Lausanne",
  addressCountry: "CH",
};
/** EPFL as a place: where SAIL holds its events. */
const epfl = { "@type": "Place", name: home.name, url: home.url, address: epflAddress };

/** "2026-12-15T17:15:00.000Z" in Europe/Zurich gives "2026-12-15T18:15:00+01:00": the time the page shows, with its offset. */
function localTime(iso: string, timeZone: string) {
  const date = new Date(iso);
  const at = new Intl.DateTimeFormat("sv-SE", { timeZone, dateStyle: "short", timeStyle: "medium" }).format(date);
  const zone = new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "longOffset" })
    .formatToParts(date)
    .find((p) => p.type === "timeZoneName")?.value;
  return `${at.replace(" ", "T")}${zone?.replace("GMT", "") || "Z"}`;
}

/** The first paragraph of an event description, at most `max` characters (as the event lists show it). */
function firstParagraph(text: string | null, max = 220) {
  if (!text) return null;
  const first = (text.split(/\n\s*\n/).find((p) => p.trim().length > 40) ?? text).replace(/\s+/g, " ").trim();
  return first.length <= max ? first : `${first.slice(0, first.lastIndexOf(" ", max))}…`;
}

/**
 * Who SAIL is: its names, logo, contact, where it meets, the association it is part of and who funds
 * it, as on the About page. On the home page, and on the About page with the team.
 */
function organizationJsonLd({ withTeam = false } = {}) {
  return {
    ...sail,
    // The short name the site uses everywhere
    alternateName: site.shortName,
    logo: { "@type": "ImageObject", url: `${site.url}/logo.png`, width: 1250, height: 1250 },
    image: `${site.url}${previewImage.url}`,
    description: site.description,
    email: site.email,
    address: { "@type": "PostalAddress", addressLocality: "Lausanne", addressCountry: "CH" },
    location: epfl,
    areaServed: { "@type": "City", name: "Lausanne", containedInPlace: { "@type": "Country", name: "Switzerland" } },
    knowsAbout: ["AI safety", "AI alignment", "Interpretability"],
    // SAIL is a commission of EA Lausanne, a non-profit association ("Part of" on the About page)
    parentOrganization: { "@type": "NGO", name: legal.organisation, url: legal.organisationUrl },
    funder: funders.map((f) => ({ "@type": "Organization", name: f.name, url: f.url })),
    sameAs: [site.links.linkedin, site.links.luma],
    ...(withTeam
      ? {
          member: team.map((p) => ({
            "@type": "Person",
            name: p.name,
            jobTitle: p.role,
            ...(p.social?.linkedin ? { sameAs: p.social.linkedin } : {}),
          })),
        }
      : {}),
  };
}

/** The website: gives search engines the site's name (on the home page). */
const website = {
  "@type": "WebSite",
  "@id": websiteId,
  // The home page's address, as Google asks for the site name
  url: `${site.url}/`,
  name: site.name,
  alternateName: site.shortName,
  inLanguage: "en",
  publisher: { "@id": organizationId },
};

/**
 * The graph of one page: the page (part of the website), its breadcrumb (SAIL › (parent ›) the page,
 * as shown at its top; none on the home page), what it is mainly about, and the other items it shows.
 */
export function pageJsonLd({
  name,
  path,
  type = "WebPage",
  parent,
  mainEntity,
  items = [],
}: {
  /** The page's name, as in its breadcrumb: "Events" */
  name: string;
  /** Its address: "/events" */
  path: string;
  /** Its kind on schema.org: "AboutPage", "CollectionPage", "FAQPage"… */
  type?: string;
  /** The page above it in the breadcrumb, if any: { name: "Activities", path: "/activities" } */
  parent?: { name: string; path: string };
  /** What the page is mainly about: an item, a list of items, or { "@id": … } of one in `items` */
  mainEntity?: object;
  /** The other items the page shows (null ones are left out) */
  items?: (object | null)[];
}) {
  const url = pageUrl(path);
  const trail = [{ name: site.shortName, path: "/" }, ...(parent ? [parent] : []), { name, path }];
  const breadcrumb =
    path === "/"
      ? null
      : {
          "@type": "BreadcrumbList",
          "@id": `${site.url}${path}#breadcrumb`,
          itemListElement: trail.map((t, i) => ({ "@type": "ListItem", position: i + 1, name: t.name, item: pageUrl(t.path) })),
        };
  const page = {
    "@type": type,
    "@id": `${site.url}${path}#webpage`,
    url,
    name,
    inLanguage: "en",
    isPartOf: { "@id": websiteId },
    ...(breadcrumb ? { breadcrumb: { "@id": breadcrumb["@id"] } } : {}),
    ...(mainEntity ? { mainEntity } : {}),
  };
  return { "@context": context, "@graph": [page, breadcrumb, ...items].filter(Boolean) };
}

/* Events */

/** Events whose place is known: on Luma (an event page to point to) and held at EPFL. */
const onLumaAtEpfl = (e: SailEvent) => e.url.startsWith("https://luma.com/") && !!e.location?.includes("EPFL");
const hasEnded = (e: SailEvent, builtAt: string) => (e.endAt ?? e.startAt) < builtAt;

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
 * An event, from the facts Luma gives us, under the "@id" its Luma page uses for it. SAIL is its
 * organiser (each event from Luma is on SAIL's calendar or co-hosted by SAIL; the ones added by hand
 * are not). Luma does not name the speakers, so there is no performer. Once it has ended, an event
 * keeps its status (it took place as planned) but not its registration or description, which the
 * page no longer shows.
 */
function eventJsonLd(e: SailEvent, builtAt: string) {
  const ended = hasEnded(e, builtAt);
  const description = ended ? null : firstParagraph(e.description);
  const offer = ended ? null : offerJsonLd(e);
  const series = activities.find((a) => nameMatches(e.name, a.match));
  return {
    "@type": "Event",
    "@id": e.url,
    name: e.name,
    startDate: localTime(e.startAt, e.timezone),
    ...(e.endAt ? { endDate: localTime(e.endAt, e.timezone) } : {}),
    eventStatus: "https://schema.org/EventScheduled",
    eventAttendanceMode: offline,
    url: e.url,
    // The room, as the event cards show it ("EPFL, CM09"), at EPFL's address
    location: { "@type": "Place", name: shortPlace(e.location) || home.name, address: epflAddress },
    ...(e.coverUrl ? { image: e.coverUrl } : {}),
    ...(description ? { description } : {}),
    ...(e.tickets?.free ? { isAccessibleForFree: true } : {}),
    ...(offer ? { offers: offer } : {}),
    ...(e.calendarId ? { organizer: sail } : {}),
    ...(series ? { superEvent: { "@id": seriesId(series) } } : {}),
  };
}

/**
 * The events a page lists, as its event lists show them from the build (src/components/events.tsx):
 * the next `upcoming` not ended when the site was built and the latest `past` ones, only those whose
 * name contains `match` if given. Of these, the ones whose place is known.
 */
export function eventsJsonLd(
  events: SailEvent[],
  builtAt: string,
  { match, upcoming = 0, past = 0 }: { match?: EventMatch; upcoming?: number; past?: number },
) {
  const named = events.filter((e) => nameMatches(e.name, match));
  const next = named.filter((e) => !hasEnded(e, builtAt)).slice(0, upcoming);
  const last = named.filter((e) => hasEnded(e, builtAt)).reverse().slice(0, past);
  return [...next, ...last].filter(onLumaAtEpfl).map((e) => eventJsonLd(e, builtAt));
}

/**
 * An activity (reading group, AI Safety Series, meetups) as a series of events: its name and summary,
 * held at EPFL, free (as every SAIL event), since its first event on Luma. None before that event.
 */
function seriesJsonLd(a: Activity, events: SailEvent[]) {
  const first = events.find((e) => nameMatches(e.name, a.match) && onLumaAtEpfl(e));
  if (!first) return null;
  return {
    "@type": "EventSeries",
    "@id": seriesId(a),
    name: a.name,
    description: a.summary,
    url: pageUrl(a.href),
    startDate: localTime(first.startAt, first.timezone),
    eventAttendanceMode: offline,
    location: epfl,
    isAccessibleForFree: true,
    organizer: sail,
  };
}

/* Pages */

/**
 * Home page: who SAIL is (Organization), the website (WebSite, which gives search engines the site's
 * name), and the events the page shows: the next three, or the last three when none is coming.
 */
export function homeJsonLd(events: SailEvent[], builtAt: string) {
  const coming = events.some((e) => !hasEnded(e, builtAt));
  return pageJsonLd({
    name: site.name,
    path: "/",
    mainEntity: { "@id": organizationId },
    items: [organizationJsonLd(), website, ...eventsJsonLd(events, builtAt, coming ? { upcoming: 3 } : { past: 3 })],
  });
}

/** About page: SAIL in full, with its team. */
export function aboutJsonLd(path: string) {
  return pageJsonLd({
    name: "About",
    path,
    type: "AboutPage",
    mainEntity: { "@id": organizationId },
    items: [organizationJsonLd({ withTeam: true })],
  });
}

/** An activity's page: the activity as a series of events, and those of its events the page lists. */
export function activityJsonLd(
  a: Activity,
  events: SailEvent[],
  builtAt: string,
  shown: { upcoming?: number; past?: number },
) {
  const series = seriesJsonLd(a, events);
  return pageJsonLd({
    name: a.name,
    path: a.href,
    parent: { name: "Activities", path: "/activities" },
    ...(series ? { mainEntity: { "@id": series["@id"] } } : {}),
    items: [series, ...eventsJsonLd(events, builtAt, { ...shown, match: a.match })],
  });
}

/** The papers on the publications page: title, authors, link and year, as listed in src/content/projects.ts. */
export function publicationsJsonLd(name: string, papers: Project[]) {
  return {
    "@type": "ItemList",
    name,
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

/**
 * The questions and answers shown on the page, word for word. Google stopped showing FAQ rich results
 * in May 2026 but still reads the markup to understand the page.
 */
export function faqJsonLd(items: Faq[]) {
  return items.map((f) => ({
    "@type": "Question",
    name: f.q,
    acceptedAnswer: { "@type": "Answer", text: f.a },
  }));
}

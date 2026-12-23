// Site-wide settings and links. Edit here, not in the components.

export const site = {
  name: "Safe AI Lausanne",
  shortName: "SAIL",
  // www.sailausanne.ch: set in next.config.ts
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.sailausanne.ch",
  // Used for search results, link previews and the web app manifest (not shown on the pages).
  description:
    "Safe AI Lausanne (SAIL) is an AI safety community in Lausanne that meets at EPFL: a reading group, expert talks and meetups, free and open to everyone.",
  // Google Search Console: the code from its "HTML tag" verification (the content="..." part). Empty: none.
  googleVerification: "",
  // Delivered by a SAIL Mail routing rule (Settings → Domain routing) to the inbox it names
  email: "contact@sailausanne.ch",
  city: "Lausanne, Switzerland",
  links: {
    // The Telegram group. Every Telegram link on the site opens the Join page first: the community norms
    // (joining means agreeing to them), then the short form below.
    telegram: "/join",
    // The short form where people ask for the invite (keeps spam out of the group), linked from the Join page
    telegramForm: "https://forms.sailausanne.ch/telegram",
    linkedin: "https://www.linkedin.com/company/safe-ai-lausanne/",
    // Public Luma calendar (events on the site are pulled from it, see src/lib/luma.ts)
    luma: "https://luma.com/sailausanne",
    // Every past event, on that calendar
    lumaPast: "https://luma.com/sailausanne?period=past",
    // Live list of upcoming events, embedded on the Events page (updates as soon as you publish on Luma)
    lumaEmbed: "https://luma.com/embed/calendar/cal-UkfZ6ju1mKE7Qic/events?lt=light",
    // "Subscribe" links: add the SAIL calendar to Apple/Outlook (webcal) or Google Calendar
    lumaSubscribe: "webcal://api.luma.com/ics/get?entity=calendar&id=cal-UkfZ6ju1mKE7Qic",
    googleCalendar:
      "https://calendar.google.com/calendar/render?cid=" +
      encodeURIComponent("webcal://api.luma.com/ics/get?entity=calendar&id=cal-UkfZ6ju1mKE7Qic"),
    eaLausanne: "https://www.effectivealtruism.ch/lausanne",
    // SAIL Forms (run on SAIL Mail): the AI Safety Series speaker sign-up
    speakerForm: "https://forms.sailausanne.ch/ai-safety-series",
  },
};

/**
 * The one wording for the Telegram links: they open the Join page (the norms, then a short form for the
 * invite). "Join", like the form's own title: "Get the link" promised the link straight away.
 */
export const telegramCta = "Join the Telegram group";
export const telegramHint = "Read our community norms and ask for the link with a short form. We reply within 5 working days.";

/**
 * Shown when Luma has no coming event (Events page, home page, each activity's "next date").
 * Set it to null when there is nothing to say.
 */
export const nextSeason: string | null = "We’re back in February 2027 with a kickoff event. Its date will be on Luma soon.";

// Where SAIL is based, and who funds it. Shown in the footer and on the About page.
export const home = { name: "EPFL", url: "https://www.epfl.ch" };

export const funders: { name: string; note?: string; url: string; about: string }[] = [
  {
    name: "Pathfinder",
    note: "Kairos",
    url: "https://pathfinder.kairos-project.org",
    about: "Kairos’s programme that funds and mentors AI safety groups at universities.",
  },
  {
    name: "BlueDot Impact",
    url: "https://bluedot.org",
    about: "Runs courses on AI safety and funds people working in the field.",
  },
];

// Call for volunteers on the home page and the Get involved page. Set to null to hide it.
export const volunteerCall: { title: string; text: string; formUrl: string } | null = {
  title: "We’re looking for volunteers for next semester",
  text: "Help us organise events, run the reading group or reach more people in Lausanne. No experience needed.",
  // SAIL Forms (run on SAIL Mail)
  formUrl: "https://forms.sailausanne.ch/sail-volunteer",
};

export type NavItem = { href: string; label: string };

// The main menu (the logo leads home). "Activities" opens a menu of the activities (src/content/activities.ts).
export const nav: NavItem[] = [
  { href: "/activities", label: "Activities" },
  { href: "/events", label: "Events" },
  { href: "/projects", label: "Research" },
  { href: "/resources", label: "Resources" },
  { href: "/about", label: "About" },
];

// The solid button at the end of the nav.
export const navCta: NavItem = { href: "/contact", label: "Get involved" };

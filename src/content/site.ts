// Site-wide settings and links. Edit here, not in the components.

export const site = {
  name: "Safe AI Lausanne",
  shortName: "SAIL",
  // lausanne.aisafety.ch, or www.sailausanne.ch for the copy on Vercel: set in next.config.ts
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "https://lausanne.aisafety.ch",
  // Used for search results, link previews and the web app manifest (not shown on the pages).
  description:
    "Safe AI Lausanne (SAIL) is an AI safety community in Lausanne: a reading group, expert talks and meetups, a weekly lunch, and help to start research projects.",
  // Google Search Console: the code from its "HTML tag" verification (the content="..." part). Empty: none.
  googleVerification: "",
  // Delivered by a SAIL Mail routing rule (Settings → Domain routing) to the inbox it names
  email: "contact@sailausanne.ch",
  city: "Lausanne, Switzerland",
  links: {
    // The Telegram group: people ask for the invite with this short form (keeps spam out of the group)
    telegram: "https://forms.sailausanne.ch/telegram",
    linkedin: "https://www.linkedin.com/company/safe-ai-lausanne/",
    // Public Luma calendar (events on the site are pulled from it, see src/lib/luma.ts)
    luma: "https://luma.com/safe-ai-lausanne",
    // Every past event, on that calendar
    lumaPast: "https://luma.com/safe-ai-lausanne?period=past",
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
  text: "Help us organise events, run the reading group or reach more students. No experience needed.",
  // SAIL Forms (run on SAIL Mail)
  formUrl: "https://forms.sailausanne.ch/sail-volunteer",
};

export type NavItem = { href: string; label: string };

// The main menu. "Activities" opens a menu of the activities (src/content/activities.ts) and the events.
export const nav: NavItem[] = [
  { href: "/", label: "Home" },
  { href: "/activities", label: "Activities" },
  { href: "/projects", label: "Research" },
  { href: "/resources", label: "Resources" },
  { href: "/about", label: "About" },
];

// The solid button at the end of the nav.
export const navCta: NavItem = { href: "/contact", label: "Get involved" };

// Site-wide settings and links. Edit here, not in the components.

export const site = {
  name: "Safe AI Lausanne",
  shortName: "SAIL",
  // lausanne.aisafety.ch, or www.sailausanne.ch for the copy on Vercel: set in next.config.ts
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "https://lausanne.aisafety.ch",
  // Used for search results, link previews and the web app manifest (not shown on the pages).
  description:
    "SAIL (Safe AI Lausanne) is an AI safety community in Lausanne: a reading group, expert talks, informal meetups, and help to start research projects.",
  // Google Search Console: the code from its "HTML tag" verification (the content="..." part). Empty: none.
  googleVerification: "",
  email: "lausanne@aisafety.ch",
  city: "Lausanne, Switzerland",
  links: {
    telegram: "https://t.me/+5KQ7sfHT51I4Mzhk",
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

// Weekly drop-in meetup. Set to null while there is none (it is hidden everywhere then).
// Example: { day: "Fridays", time: "12:00–13:00", place: "EPFL" }
export const meetup: { day: string; time: string; place: string } | null = null;

// Call for volunteers on the home page and the Get involved page. Set to null to hide it.
export const volunteerCall: { title: string; text: string; formUrl: string } | null = {
  title: "We’re looking for volunteers for next semester",
  text: "Help us organise events, run the reading group or reach more students. No experience needed.",
  formUrl: "https://forms.gle/7ECbg9gP62Bfe1zt9",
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

// Team and partner lists.

export type Person = {
  name: string;
  role: string;
  /** What they look after, as a short sentence (shown on their card on the About page) */
  focus?: string;
  /** Pages about what they look after, e.g. { label: "Reading group", href: "/reading-group" } */
  links?: { label: string; href: string }[];
  /** What they study or work on, e.g. "MSc Computer Science, EPFL" (shown only when filled in) */
  studies?: string;
  bio?: string; // a one-line bio (used by PersonCard)
  photo?: string; // square, in public/team/: write "/team/name.jpg"
  linkedin?: string; // full URL of their LinkedIn profile
};

const community = [
  { label: "Reading group", href: "/reading-group" },
  { label: "Meetups", href: "/meetups" },
];

// The team, in the order shown on the About page (which shows a Team section only when this list is not empty).
// Photos: square, in public/team/ ("/team/name.jpg"), shown in black and white. Without one, a placeholder is shown.
// People who share a link (e.g. the reading group) are highlighted together when a visitor points at it.
export const team: Person[] = [
  {
    name: "Chengheng Li Chen",
    role: "President",
    focus: "Leads SAIL and its team.",
    links: [{ label: "Contact", href: "/contact" }],
  },
  {
    name: "Yao-an Yang",
    role: "Events & Communications Lead",
    focus: "Looks after the AI Safety Series talks, and SAIL on Luma, Telegram and LinkedIn.",
    links: [{ label: "AI Safety Series", href: "/ai-safety-series" }],
  },
  {
    name: "Ning Yang",
    role: "Partnerships Lead",
    focus: "Looks after partnerships with other groups and organisations.",
    links: [{ label: "For organisations", href: "/contact#organisations" }],
  },
  {
    name: "Ghita Mikou",
    role: "Community Lead",
    focus: "Looks after the reading group and meetups.",
    links: community,
  },
  {
    name: "Maciej Jalocha",
    role: "Community Organiser",
    focus: "Looks after the reading group and meetups, with Ghita.",
    links: community,
  },
  {
    name: "Hampus Serneke",
    role: "Community Organiser",
    focus: "Looks after the reading group and meetups, with Ghita.",
    links: community,
  },
];

// Funders, partners and collaborators, shown in the sliding logo band on the home and About pages.
// Logos live in public/partners/ (taken from each organisation's own website).
// Give either a full `logo` (with its height in px), or a small `mark` that is shown next to the name.
export type Partner = {
  name: string;
  url: string;
  logo?: string;
  logoHeight?: number;
  mark?: string;
  /** Text next to the mark (defaults to the name); `labelLight` follows it in a lighter weight */
  label?: string;
  labelLight?: string;
  serif?: boolean;
  /** Width ÷ height of the logo or mark file, so its space is kept while it loads (e.g. 1 for a square) */
  ratio?: number;
};

export const partners: Partner[] = [
  {
    name: "Pathfinder",
    url: "https://pathfinder.kairos-project.org",
    mark: "/partners/pathfinder-mark.svg",
    serif: true,
    ratio: 0.924,
  },
  {
    name: "BlueDot Impact",
    url: "https://bluedot.org",
    logo: "/partners/bluedot-impact.svg",
    logoHeight: 22,
    ratio: 7.541,
  },
  {
    name: "EPFL AI Center",
    url: "https://ai.epfl.ch",
    logo: "/partners/epfl-ai-center.svg",
    logoHeight: 36,
    ratio: 3.25,
  },
  { name: "Apart Research", url: "https://apartresearch.com", mark: "/partners/apart-research-mark.svg", ratio: 1 },
  {
    name: "EA Lausanne",
    url: "https://www.effectivealtruism.ch/lausanne",
    mark: "/partners/ea-lausanne-mark.jpg",
    label: "Effective Altruism",
    labelLight: "Lausanne",
    ratio: 0.651,
  },
  {
    name: "Zurich AI Safety",
    url: "https://zurich.aisafety.ch",
    mark: "/partners/zurich-ai-safety-mark.svg",
    ratio: 1,
  },
  { name: "MATS", url: "https://www.matsprogram.org", logo: "/partners/mats.svg", logoHeight: 30, ratio: 3.871 },
];

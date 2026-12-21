// Team and partner lists.

export type Person = {
  name: string;
  role: string;
  /** What they look after, in one sentence of about the same length for everyone (shown on hover) */
  focus?: string;
  /** A few things they are interested in, e.g. ["Interpretability", "AI governance"] (shown on hover) */
  interests?: string[];
  /** What they study or work on, e.g. "MSc Computer Science, EPFL" (shown only when filled in) */
  studies?: string;
  bio?: string; // a one-line bio (used by PersonCard)
  photo?: string; // square, in public/team/: write "/team/name.jpg"
  /** Full addresses of their profiles; each one filled in shows as a button on their card */
  social?: { linkedin?: string; github?: string; x?: string; scholar?: string; website?: string };
};

// The team, in the order shown on the About page (which shows a Team section only when this list is not empty).
// Photos: square, in public/team/ ("/team/name.jpg"), shown in black and white. Without one, a placeholder is shown.
export const team: Person[] = [
  {
    name: "Chengheng Li Chen",
    role: "President",
    focus: "Leads SAIL, sets its direction and keeps the whole team working together.",
    social: { linkedin: "https://www.linkedin.com/in/chengheng-li" },
  },
  {
    name: "Yao-an Yang",
    role: "Events & Communications Lead",
    focus: "Runs the AI Safety Series talks and SAIL's Luma, Telegram and LinkedIn.",
    social: { linkedin: "https://www.linkedin.com/in/yao-an-yang-b52067218/" },
  },
  {
    name: "Ning Yang",
    role: "Partnerships Lead",
    focus: "Builds SAIL's partnerships with other groups and organisations in AI safety.",
    social: { linkedin: "https://www.linkedin.com/in/ning-yang/" },
  },
  {
    name: "Ghita Mikou",
    role: "Community Lead",
    focus: "Leads the community team that runs the reading group and the meetups.",
    social: { linkedin: "https://www.linkedin.com/in/ghita-mikou-006746380/" },
  },
  {
    name: "Maciej Jalocha",
    role: "Community Organiser",
    focus: "Organises reading group sessions and meetups with the community team.",
    social: { linkedin: "https://www.linkedin.com/in/maciejjalocha/" },
  },
  {
    name: "Hampus Serneke",
    role: "Community Organiser",
    focus: "Organises reading group sessions and meetups with the community team.",
    social: { linkedin: "https://www.linkedin.com/in/hampus-serneke/" },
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

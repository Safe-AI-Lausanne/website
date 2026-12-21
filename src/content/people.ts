// Team and partner lists.

export type Person = {
  name: string;
  role: string;
  focus?: string; // what they look after, in a few words
  bio?: string; // a one-line bio (used by PersonCard)
  photo?: string; // square, in public/team/: write "/team/name.jpg"
  linkedin?: string;
  team?: Person[]; // the people on their team, shown under them
};

// Who runs SAIL, shown as a tree on the About page (which shows its Team section only when teamHead is set):
// the head at the top, the leads under them, and each lead's team under that lead.
// Photos: square, in public/team/ ("/team/name.jpg"), shown in black and white. Without one, a placeholder is shown.
export const teamHead: Person | null = {
  name: "Chengheng Li Chen",
  role: "President",
  focus: "Leads SAIL and its team.",
};

export const teamLeads: Person[] = [
  {
    name: "Yao-an Yang",
    role: "Events & Communications Lead",
    focus: "The AI Safety Series and SAIL's channels.",
  },
  {
    name: "Ning Yang",
    role: "Partnerships Lead",
    focus: "Partnerships with other groups and organisations.",
  },
  {
    name: "Ghita Mikou",
    role: "Community Lead",
    focus: "The reading group and meetups.",
    team: [
      { name: "Maciej Jalocha", role: "Community Organiser" },
      { name: "Hampus Serneke", role: "Community Organiser" },
    ],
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

// Team and partner lists.

export type Person = {
  name: string;
  role: string;
  bio?: string;
  photo?: string; // put the image in public/team/ and write "/team/name.jpg"
  linkedin?: string;
};

// The team, in the order shown on the About page (which shows a Team section only when this list is not empty).
// For each person: name and role; a LinkedIn link, a photo and a one-line bio if you like.
// Photos: put the image in public/team/ and write "/team/name.jpg" (portrait, 4:5, shown in black and white).
// Example:
// { name: "Jane Doe", role: "President", linkedin: "https://www.linkedin.com/in/...", photo: "/team/jane.jpg" },
// Without a photo, the card shows the person's initials in its place.
export const team: Person[] = [
  { name: "Chengheng Li Chen", role: "President" },
  { name: "Yao-an Yang", role: "Events & Communications Lead" },
  { name: "Ning Yang", role: "Partnerships Lead" },
  { name: "Ghita Mikou", role: "Community Lead" },
  { name: "Maciej Jalocha", role: "Community Organiser" },
  { name: "Hampus Serneke", role: "Community Organiser" },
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

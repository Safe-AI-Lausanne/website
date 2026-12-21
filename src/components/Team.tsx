import type { CSSProperties } from "react";
import { Checker } from "@/components/blocks";
import TeamBoardFx from "@/components/TeamBoardFx";
import type { Person } from "@/content/people";

const pad = (n: number) => String(n).padStart(2, "0");

/* ---------- The photo placeholder: a halftone portrait ---------- */

/*
 * A head and shoulders printed as a newspaper halftone: dots on a 45° screen, larger where the
 * figure is darker (lit from the upper left), and a faint screen of small dots around it.
 * Worked out once when the page is built and drawn by every card through <use>.
 */
const SCREEN = 3; // dot spacing along a row, in a 48 × 48 box (rows are half as far apart, offset by half a dot)

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

// The head (an oval) on a short neck, and shoulders that slope from the neck and round off at the sides
const head = (x: number, y: number) =>
  [(x - 24) / 8.8, (y - 19) / 10.2] as const;

/** Where the shoulders begin, at a distance `a` from the middle: a gentle slope, then a round edge. */
function shoulderTop(a: number) {
  const slope = (b: number) => 34.5 + 0.28 * Math.max(0, b - 4.5);
  if (a <= 16) return slope(a);
  if (a <= 22.5) return slope(16) + 6.5 - Math.sqrt(6.5 ** 2 - (a - 16) ** 2);
  return Infinity;
}

function inFigure(x: number, y: number) {
  const [hx, hy] = head(x, y);
  if (hx * hx + hy * hy <= 1) return true;
  if (Math.abs(x - 24) <= 4.4 && y >= 25 && y <= 36) return true;
  return y >= shoulderTop(Math.abs(x - 24));
}

/** How dark the figure is at a point (0 white, 1 black): lit from the upper left, darker at the rims. */
function figureTone(x: number, y: number) {
  const [hx, hy] = head(x, y);
  const d = Math.hypot(hx, hy);
  if (d <= 1.06) {
    if (hy < -0.5 + 0.3 * hx * hx) return 0.66 + 0.16 * hx; // hair
    return 0.26 + 0.42 * (0.62 * hx + 0.42 * hy) + 0.3 * d ** 5; // face
  }
  const a = Math.abs(x - 24);
  if (y < shoulderTop(a) + 0.5) return 0.78; // the neck, in the shadow of the chin
  const collar = a < 7.5 && y < 39 ? 0.14 * (1 - (y - 35) / 4) : 0;
  return (
    0.4 +
    0.28 * ((x - 24) / 22) +
    0.006 * (y - 34) +
    0.2 * (a / 22) ** 5 +
    collar
  );
}

/** A faint screen around the figure, lightest behind the head and darker towards the corners. */
const groundTone = (x: number, y: number) =>
  0.015 + 0.09 * clamp(Math.hypot(x - 20, y - 14) / 38) ** 1.8;

function halftone() {
  const figure: string[] = [];
  const ground: string[] = [];
  const half = SCREEN / 2;
  const rMax = (SCREEN / Math.SQRT2 / 2) * 1.14; // the darkest dots just touch their neighbours
  const n = (v: number) => +v.toFixed(1);
  for (let row = 0; row * half <= 48 + half; row++) {
    const y = row * half;
    for (let x = row % 2 ? half : 0; x <= 48 + half; x += SCREEN) {
      // How much of this dot's cell lies inside the figure (sampled on a 4 × 4 grid)
      let inside = 0;
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 4; j++)
          if (
            inFigure(
              x - half / 2 + (i + 0.5) * (half / 4),
              y - half / 2 + (j + 0.5) * (half / 4),
            )
          )
            inside++;
      const cover = inside / 16;
      const tone = clamp(
        cover * figureTone(x, y) + (1 - cover) * groundTone(x, y),
        0,
        0.97,
      );
      const r = n(rMax * Math.sqrt(tone));
      if (r < 0.22) continue;
      (cover >= 0.5 ? figure : ground).push(
        `M${n(x - r)} ${y}a${r} ${r} 0 1 0 ${n(2 * r)} 0a${r} ${r} 0 1 0 ${n(-2 * r)} 0`,
      );
    }
  }
  return { figure: figure.join(""), ground: ground.join("") };
}

const dots = halftone();

/** Defines the halftone portrait once, for every placeholder on the board. */
function HalftoneSymbol() {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width="0"
      height="0"
      className="absolute"
    >
      <symbol id="team-halftone" viewBox="0 0 48 48">
        <path d={dots.ground} style={{ fill: "var(--tb-ground)" }} />
        <path d={dots.figure} style={{ fill: "var(--tb-figure)" }} />
      </symbol>
    </svg>
  );
}

/** A square photo in black and white (colour on hover), or until there is one the halftone placeholder. */
function Portrait({ person }: { person: Person }) {
  if (person.photo) {
    return (
      <span className="tb-portrait">
        {/* eslint-disable-next-line @next/next/no-img-element -- static export */}
        <img
          src={person.photo}
          alt=""
          loading="lazy"
          decoding="async"
          className="tb-photo"
        />
      </span>
    );
  }
  return (
    <span aria-hidden="true" className="tb-portrait tb-ph">
      <svg viewBox="0 0 48 48" className="tb-dots">
        <use href="#team-halftone" />
      </svg>
    </span>
  );
}

/* ---------- Social profiles ---------- */

type Network = keyof NonNullable<Person["social"]>;

const networks: { key: Network; label: string; icon: React.ReactNode }[] = [
  {
    key: "linkedin",
    label: "LinkedIn",
    icon: (
      <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
    ),
  },
  {
    key: "github",
    label: "GitHub",
    icon: (
      <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61-.546-1.385-1.335-1.755-1.335-1.755-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
    ),
  },
  {
    key: "x",
    label: "X",
    icon: (
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    ),
  },
  {
    key: "scholar",
    label: "Google Scholar",
    icon: (
      <path d="M5.242 13.769 0 9.5 12 0l12 9.5-5.242 4.269C17.548 11.249 14.978 9.5 12 9.5c-2.977 0-5.548 1.748-6.758 4.269zM12 10a7 7 0 1 0 0 14 7 7 0 0 0 0-14z" />
    ),
  },
  {
    key: "website",
    label: "Website",
    icon: (
      <path d="M12 0a12 12 0 1 0 0 24 12 12 0 0 0 0-24zm7.93 7h-3.3a18.7 18.7 0 0 0-1.5-4.6A10 10 0 0 1 19.93 7zM12 2.04c.9 1.3 1.66 2.98 2.13 4.96H9.87C10.34 5.02 11.1 3.34 12 2.04zM2.26 14a10.1 10.1 0 0 1 0-4h3.6a20.6 20.6 0 0 0 0 4h-3.6zm.81 3h3.3c.36 1.65.87 3.2 1.5 4.6A10 10 0 0 1 3.07 17zm3.3-10h-3.3a10 10 0 0 1 4.8-4.6c-.63 1.4-1.14 2.95-1.5 4.6zM12 21.96c-.9-1.3-1.66-2.98-2.13-4.96h4.26c-.47 1.98-1.23 3.66-2.13 4.96zM14.5 14h-5a18.3 18.3 0 0 1 0-4h5a18.3 18.3 0 0 1 0 4zm.63 7.6c.63-1.4 1.14-2.95 1.5-4.6h3.3a10 10 0 0 1-4.8 4.6zM18.14 14a20.6 20.6 0 0 0 0-4h3.6a10.1 10.1 0 0 1 0 4h-3.6z" />
    ),
  },
];

/** The person's profiles, as small buttons with the network's mark and name. */
function SocialLinks({ person }: { person: Person }) {
  const links = networks.filter((n) => person.social?.[n.key]);
  if (!links.length) return null;
  return (
    <ul className="tb-links">
      {links.map((n) => (
        <li key={n.key}>
          <a
            href={person.social![n.key]}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${person.name} on ${n.label}`}
            className="tb-chip"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="size-[14px] shrink-0"
              fill="currentColor"
            >
              {n.icon}
            </svg>
            {n.label}
          </a>
        </li>
      ))}
    </ul>
  );
}

/* ---------- The board ---------- */

/**
 * The team as a board of equal cards. Each card has a small portrait, the role and name, what the
 * person looks after and links to it. The top edge of each card is a small crossbar (the checkered
 * mark and a red lead) that runs across the card on hover or focus. On computers a soft light
 * follows the pointer across the board and lights the hairlines near it, and pointing at a link
 * (e.g. Reading group) highlights everyone who looks after it (TeamBoardFx). On phones everything
 * is simply shown.
 */
export function TeamBoard({ people }: { people: Person[] }) {
  return (
    <>
      <HalftoneSymbol />
      <TeamBoardFx className="tb-board">
        {people.map((person, i) => (
          <li
            key={person.name}
            className="tb-card"
            data-reveal
            tabIndex={person.focus || person.interests?.length ? 0 : undefined}
            style={{ "--d": i } as CSSProperties}
          >
            <span aria-hidden="true" className="tb-edge">
              <span className="tb-lead" />
              <Checker className="pop absolute -top-[5px] -left-[5px]" />
            </span>

            {/* Role and number on the top line, then the portrait with the name (the heading, so first here) */}
            <div className="tb-head">
              <div className="tb-who">
                <h3 className="tb-name">{person.name}</h3>
                {person.studies && (
                  <p className="mt-1 text-[14px] leading-snug text-ink-2">
                    {person.studies}
                  </p>
                )}
              </div>
              <p className="tb-role label text-sail-ink">{person.role}</p>
              <span aria-hidden="true" className="tb-num">
                {pad(i + 1)}
              </span>
              <Portrait person={person} />
              {(person.focus || person.interests?.length) && (
                <div className="tb-about">
                  {person.focus && <p>{person.focus}</p>}
                  {!!person.interests?.length && (
                    <ul className="tb-interests" aria-label="Interests">
                      {person.interests.map((t) => (
                        <li key={t}>{t}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            <SocialLinks person={person} />
          </li>
        ))}
      </TeamBoardFx>
    </>
  );
}

import type { CSSProperties } from "react";
import { Checker } from "@/components/blocks";
import type { Person } from "@/content/people";

/** A small square photo, or until there is one a placeholder: a head-and-shoulders outline on a soft tile. */
function Avatar({ person }: { person: Person }) {
  if (person.photo) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- static export
      <img
        src={person.photo}
        alt=""
        loading="lazy"
        decoding="async"
        className="team-av team-photo object-cover"
      />
    );
  }
  return (
    <span aria-hidden="true" className="team-av team-ph">
      <svg
        viewBox="0 0 48 48"
        fill="currentColor"
        className="absolute inset-0 size-full"
      >
        <circle cx="24" cy="19.5" r="8.5" />
        <path d="M6.5 50c0-11 7.8-18.5 17.5-18.5S41.5 39 41.5 50z" />
      </svg>
      <Checker className="absolute top-[7%] left-[7%] origin-top-left scale-[0.6]" />
      <span className="team-ph-bar" />
    </span>
  );
}

/**
 * The team as a board: everyone the same size, a small photo with their role and name, in rows
 * under a rule that turns red on hover. Each person fades in one after the other.
 */
export function TeamBoard({ people }: { people: Person[] }) {
  return (
    <ul className="grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
      {people.map((person, i) => (
        <li
          key={person.name}
          className="team-node"
          data-reveal
          style={{ "--d": i } as CSSProperties}
        >
          <Avatar person={person} />
          <div className="min-w-0">
            <p className="label text-sail-ink">{person.role}</p>
            <h3 className="mt-1.5 flex items-center gap-2 text-[19px] leading-snug">
              <span>{person.name}</span>
              {person.linkedin && (
                <a
                  href={person.linkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${person.name} on LinkedIn`}
                  className="shrink-0 text-ink-2 transition-colors duration-300 hover:text-sail-ink"
                >
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    className="size-[15px]"
                    fill="currentColor"
                  >
                    <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
                  </svg>
                </a>
              )}
            </h3>
          </div>
        </li>
      ))}
    </ul>
  );
}

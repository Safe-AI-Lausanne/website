import type { EventsFile, SailEvent } from "./luma";
import snapshot from "@/data/events.json";
import { extraEvents } from "@/content/extra-events";

// Luma events (fetched at build time by scripts/fetch-events.ts) plus hand-added extras.
const file = snapshot as EventsFile;

export const builtAt: string = file.fetchedAt;

export const allEvents: SailEvent[] = [...file.events, ...extraEvents].sort((a, b) =>
  a.startAt.localeCompare(b.startAt),
);

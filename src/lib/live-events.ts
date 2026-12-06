// The latest events, loaded in the browser: an event published on Luma after the site was built
// shows up without rebuilding the site. The pages first show the copy from the build (which search
// engines read); once the latest list has loaded, every events section on the page switches to it.
// If it cannot be loaded, the copy from the build stays.

import { useMemo, useSyncExternalStore } from "react";
import type { EventsFile, SailEvent } from "./luma";
import { extraEvents } from "@/content/extra-events";

/** /api/events on Vercel; the copy on GitHub Pages asks Vercel's (see next.config.ts) */
const url = process.env.NEXT_PUBLIC_EVENTS_URL;

let latest: SailEvent[] | null = null;
let requested = false;
const listeners = new Set<() => void>();

// Once per page load; moving between pages keeps the list
function load() {
  if (requested || !url) return;
  requested = true;
  fetch(url)
    .then((res) => (res.ok ? (res.json() as Promise<EventsFile>) : null))
    .then((file) => {
      if (!Array.isArray(file?.events)) return;
      latest = file.events;
      listeners.forEach((notify) => notify());
    })
    .catch(() => {});
}

function subscribe(notify: () => void) {
  listeners.add(notify);
  load();
  return () => listeners.delete(notify);
}

const extraIds = new Set(extraEvents.map((e) => e.id));

/**
 * The events to show: `built` (the copy from the build) until the latest list from Luma has
 * loaded, then that list, plus the events added by hand (src/content/extra-events.ts).
 * Descriptions the latest list leaves out (it has them only for coming events) come from the build.
 */
export function useLiveEvents<T extends Pick<SailEvent, "id" | "startAt">>(built: T[]): (T | SailEvent)[] {
  const fresh = useSyncExternalStore(
    subscribe,
    () => latest,
    () => null,
  );
  return useMemo(() => {
    if (!fresh) return built;
    const before = new Map<string, Partial<SailEvent>>(built.map((e) => [e.id, e]));
    const fromLuma = fresh.map((e) => ({
      ...e,
      description: e.description ?? before.get(e.id)?.description ?? null,
      coverUrl: e.coverUrl ?? before.get(e.id)?.coverUrl ?? null,
    }));
    const onLuma = new Set(fresh.map((e) => e.id));
    const byHand = built.filter((e) => extraIds.has(e.id) && !onLuma.has(e.id));
    return [...fromLuma, ...byHand].sort((a, b) => a.startAt.localeCompare(b.startAt));
  }, [built, fresh]);
}

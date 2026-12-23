/* eslint-disable @typescript-eslint/no-explicit-any -- Luma responses are untyped JSON */
// Fetch Safe AI Lausanne events from Luma at build time. Zero dependencies.
// Runs as-is on Node >= 22.18 (native fetch + TypeScript type stripping).
//
// Sources, in order:
//   1. api.luma.com JSON (undocumented endpoints used by luma.com itself): rich data
//      (cover image, geo, slug). Also merges events the SAIL account co-hosts on
//      other calendars (e.g. EA Lausanne).
//   2. iCal feed (the "Subscribe" link Luma shows on the calendar page): standard
//      RFC 5545, fewer fields (no cover image), used if (1) fails or changes shape.

export const SAIL_CALENDAR_ID = "cal-UkfZ6ju1mKE7Qic"; // luma.com/sailausanne
export const SAIL_HOST_USER_ID = "usr-Caxtg5becqS1UJh"; // luma.com/user/safeai_lausanne
export const SAIL_CALENDAR_URL = "https://luma.com/sailausanne";

const API = "https://api.luma.com";
const UA = `SAIL-website-build (+${process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.sailausanne.ch"})`;

export type SailEvent = {
  id: string; // evt-...
  name: string;
  startAt: string; // ISO 8601, UTC
  endAt: string | null;
  timezone: string; // IANA, e.g. Europe/Zurich
  url: string; // https://luma.com/<slug>
  coverUrl: string | null;
  location: string | null;
  description: string | null; // plain text
  calendarId: string | null; // owning calendar (SAIL or e.g. EA Lausanne)
  /** Registration on Luma: free or its price, and whether it is full. Unknown: left out. */
  tickets?: Tickets | null;
};

export type Tickets = { free: boolean; soldOut: boolean; price?: number; currency?: string };

/** Luma's ticket_info: { is_free, is_sold_out, price: { cents, currency } | null } */
function ticketsOf(info: any): Tickets | null {
  if (!info || typeof info.is_free !== "boolean") return null;
  const { cents, currency } = info.price ?? {};
  return {
    free: info.is_free,
    soldOut: !!info.is_sold_out,
    ...(typeof cents === "number" && currency ? { price: cents / 100, currency: String(currency).toUpperCase() } : {}),
  };
}

export type EventsFile = {
  source: "luma-json" | "luma-ics";
  fetchedAt: string;
  events: SailEvent[]; // sorted by startAt ascending
};

async function getJson(path: string, params: Record<string, string>): Promise<any> {
  const url = new URL(path, API);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const res = await fetch(url, { headers: { "user-agent": UA, accept: "application/json" } });
  if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`);
  return res.json();
}

// Luma filters out private (unlisted) events after paging, so a page can be short
// while has_more is still true. Always follow next_cursor until has_more is false.
async function getAllPages(path: string, params: Record<string, string>): Promise<any[]> {
  const out: any[] = [];
  let cursor: string | undefined;
  for (let i = 0; i < 50; i++) {
    const page = await getJson(path, {
      ...params,
      pagination_limit: "50",
      ...(cursor ? { pagination_cursor: cursor } : {}),
    });
    if (!Array.isArray(page?.entries)) throw new Error(`Unexpected response shape from ${path}`);
    out.push(...page.entries);
    if (!page.has_more || !page.next_cursor) break;
    cursor = page.next_cursor;
  }
  return out;
}

function proseMirrorToText(node: any): string {
  if (!node) return "";
  if (node.type === "text") return node.text ?? "";
  if (node.type === "hard_break") return "\n";
  const inner = (node.content ?? []).map(proseMirrorToText).join("");
  if (node.type === "list_item") return `- ${inner.trim()}\n`;
  if (["paragraph", "heading", "bullet_list", "ordered_list", "blockquote"].includes(node.type)) {
    return `${inner.trim()}\n\n`;
  }
  return inner;
}

function formatGeo(geo: any): string | null {
  if (!geo) return null;
  const parts = [geo.address, geo.description].filter(Boolean);
  return parts.length ? parts.join(", ") : (geo.full_address ?? null);
}

function fromJsonEntry(entry: any): SailEvent | null {
  const e = entry?.event;
  if (!e?.api_id || !e?.name || !e?.start_at || !e?.url) return null;
  if (e.visibility && e.visibility !== "public") return null;
  return {
    id: e.api_id,
    name: e.name,
    startAt: e.start_at,
    endAt: e.end_at ?? null,
    timezone: e.timezone ?? "Europe/Zurich",
    url: `https://luma.com/${e.url}`,
    coverUrl: e.cover_url ?? null,
    location: formatGeo(e.geo_address_info),
    description: null,
    calendarId: e.calendar_api_id ?? null,
    tickets: ticketsOf(entry.ticket_info),
  };
}

/** descriptions: true for every event, "upcoming" for events that have not ended (fewer requests) */
type FetchOptions = { descriptions?: boolean | "upcoming" };

export async function fetchFromJson(opts: FetchOptions = {}): Promise<SailEvent[]> {
  const lists = await Promise.all([
    getAllPages("/calendar/get-items", { calendar_api_id: SAIL_CALENDAR_ID, period: "future" }),
    getAllPages("/calendar/get-items", { calendar_api_id: SAIL_CALENDAR_ID, period: "past" }),
    // Events where the SAIL account is a (co-)host, even on another calendar.
    getAllPages("/user/profile/events-hosting", { user_api_id: SAIL_HOST_USER_ID, period: "future" }),
    getAllPages("/user/profile/events-hosting", { user_api_id: SAIL_HOST_USER_ID, period: "past" }),
  ]);
  const byId = new Map<string, SailEvent>();
  for (const entry of lists.flat()) {
    const ev = fromJsonEntry(entry);
    if (ev && !byId.has(ev.id)) byId.set(ev.id, ev);
  }
  if (opts.descriptions) {
    // One request per event; fine for a few dozen events.
    const now = new Date().toISOString();
    for (const ev of byId.values()) {
      if (opts.descriptions === "upcoming" && (ev.endAt ?? ev.startAt) < now) continue;
      try {
        const full = await getJson("/event/get", { event_api_id: ev.id });
        const text = proseMirrorToText(full?.description_mirror).trim();
        ev.description = text || null;
      } catch {
        /* keep description null */
      }
    }
  }
  return [...byId.values()];
}

// ---------- iCal fallback ----------

function icsUnescape(v: string): string {
  return v.replace(/\\n/gi, "\n").replace(/\\([,;\\])/g, "$1");
}

function icsDate(v: string): string {
  // 20250702T163000Z -> 2025-07-02T16:30:00.000Z (Luma emits UTC)
  const m = v.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/);
  if (!m) return new Date(v).toISOString();
  const [, y, mo, d, h = "00", mi = "00", s = "00"] = m;
  return new Date(`${y}-${mo}-${d}T${h}:${mi}:${s}Z`).toISOString();
}

export function parseIcs(text: string): SailEvent[] {
  const lines = text
    .replace(/\r\n[ \t]/g, "")
    .replace(/\n[ \t]/g, "")
    .split(/\r?\n/);
  const events: SailEvent[] = [];
  let cur: Record<string, string> | null = null;
  for (const line of lines) {
    if (line === "BEGIN:VEVENT") {
      cur = {};
      continue;
    }
    if (line === "END:VEVENT" && cur) {
      const desc = icsUnescape(cur.DESCRIPTION ?? "");
      const url = desc.match(/https:\/\/(?:luma\.com|lu\.ma)\/[A-Za-z0-9_-]+/)?.[0];
      const id = (cur.UID ?? "").split("@")[0];
      if (id && cur.SUMMARY && cur.DTSTART && url) {
        events.push({
          id,
          name: icsUnescape(cur.SUMMARY),
          startAt: icsDate(cur.DTSTART),
          endAt: cur.DTEND ? icsDate(cur.DTEND) : null,
          timezone: "Europe/Zurich",
          url: url.replace("https://lu.ma/", "https://luma.com/"),
          coverUrl: null,
          location: cur.LOCATION ? icsUnescape(cur.LOCATION) : null,
          description: null,
          calendarId: SAIL_CALENDAR_ID,
        });
      }
      cur = null;
      continue;
    }
    if (!cur) continue;
    const idx = line.indexOf(":");
    if (idx < 0) continue;
    const name = line.slice(0, idx).split(";")[0].toUpperCase();
    cur[name] = line.slice(idx + 1);
  }
  return events;
}

export async function fetchFromIcs(): Promise<SailEvent[]> {
  const url = `${API}/ics/get?entity=calendar&id=${SAIL_CALENDAR_ID}`;
  const res = await fetch(url, { headers: { "user-agent": UA } });
  if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`);
  const text = await res.text();
  if (!text.startsWith("BEGIN:VCALENDAR")) throw new Error("ICS feed did not return a calendar");
  return parseIcs(text);
}

// ---------- public API ----------

export async function fetchSailEvents(
  opts: FetchOptions & { force?: "json" | "ics" } = {},
): Promise<EventsFile> {
  const sort = (a: SailEvent, b: SailEvent) => a.startAt.localeCompare(b.startAt);
  if (opts.force !== "ics") {
    try {
      const events = await fetchFromJson(opts);
      return { source: "luma-json", fetchedAt: new Date().toISOString(), events: events.sort(sort) };
    } catch (err) {
      if (opts.force === "json") throw err;
      console.warn(`[luma] JSON endpoints failed, falling back to iCal: ${(err as Error).message}`);
    }
  }
  const events = await fetchFromIcs();
  return { source: "luma-ics", fetchedAt: new Date().toISOString(), events: events.sort(sort) };
}

/** Split at render/build time; an event counts as upcoming until it has ended. */
/** Text an event's name must contain to be picked (case-insensitive); with a list, any one of them */
export type EventMatch = string | string[];

export function nameMatches(name: string, match?: EventMatch) {
  if (!match) return true;
  const n = name.toLowerCase();
  return (Array.isArray(match) ? match : [match]).some((m) => n.includes(m.toLowerCase()));
}

export function splitEvents(events: SailEvent[], now = new Date()) {
  const t = now.getTime();
  const ends = (e: SailEvent) => new Date(e.endAt ?? e.startAt).getTime();
  return {
    upcoming: events.filter((e) => ends(e) >= t),
    past: events.filter((e) => ends(e) < t).reverse(), // newest first
  };
}

/** Always format in the event's timezone: CI runners are in UTC. */
export function formatWhen(e: SailEvent, locale = "en-GB"): string {
  return new Intl.DateTimeFormat(locale, {
    timeZone: e.timezone,
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(e.startAt));
}

/**
 * A short place for an event card and the structured data: the first sentence of the location on
 * Luma, with "EPFL - Swiss Federal Institute…" as "EPFL" and no part twice. "EPFL - Swiss Federal
 * Technology Institute of Lausanne, CO building, EPFL. The talk is in CO1…" gives "EPFL, CO building".
 */
export function shortPlace(location: string | null) {
  if (!location) return null;
  const first = location.split(/(?<=\.)\s|;/)[0].replace(/\.$/, "");
  const parts = first
    .split(",")
    .map((p) => p.trim().replace(/^(\S+) [-–] .+$/, "$1"))
    .filter(Boolean);
  const seen = new Set<string>();
  return parts.filter((p) => !seen.has(p.toLowerCase()) && seen.add(p.toLowerCase())).join(", ");
}

/** Resized cover via Luma's image CDN (Cloudflare image resizing). */
export function coverAt(url: string | null, width: number): string | null {
  if (!url?.startsWith("https://images.lumacdn.com/")) return url;
  const path = url.replace("https://images.lumacdn.com/", "");
  return `https://images.lumacdn.com/cdn-cgi/image/format=auto,fit=cover,quality=75,width=${width}/${path}`;
}

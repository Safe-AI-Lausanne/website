// Link-preview images (WhatsApp, LinkedIn, Telegram, Slack…): one per page, 1200×630 JPEG,
// saved to public/og/<address>/<name>.jpg. pageMetadata() in src/lib/seo.ts points each page to its image.
//
// Run after changing a page's headline or how often an activity happens:
//   npm run build && node scripts/og/render.mjs
// Needs Google Chrome. The fonts come from the build (out/). home-scene.jpg is a picture of the
// home page's 3D scene; the other pictures are the site's own photos.
//
// Keep these small: WhatsApp shows no picture for images over about 300 KB.

import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..");
const { papersRead } = await import(pathToFileURL(join(root, "src/content/reading-group.ts")).href);

const photo = (name, position) => ({ type: "photo", src: `../../public/ai-safety-series/${name}-1600.jpg`, position });
const mark = { type: "mark" };

/** name: the image's file name (the page's address, "home" for /). The texts are the page's own. */
const pages = [
  { name: "home", kind: "home", title: "Safe AI Lausanne", text: "An AI safety community in Lausanne" },
  {
    name: "activities",
    path: "/activities",
    eyebrow: "Activities",
    title: "Read, listen, meet.",
    cadence: "Three ways to take part",
    detail: "open to everyone",
    visual: photo("talk-room", "38% 50%"),
  },
  {
    name: "reading-group",
    path: "/reading-group",
    eyebrow: "Reading group",
    title: "One paper,\none evening,\na good discussion.",
    cadence: "Every two weeks",
    detail: "Day announced in advance",
    visual: { type: "papers", papers: papersRead },
  },
  {
    name: "ai-safety-series",
    path: "/ai-safety-series",
    eyebrow: "AI Safety Series",
    title: "Experts on the problems they work on.",
    cadence: "Every month",
    detail: "talk and discussion",
    visual: photo("talk-speaker", "64% 50%"),
  },
  {
    name: "meetups",
    path: "/meetups",
    eyebrow: "Meetups",
    title: "Meet the people working on AI safety in Lausanne.",
    cadence: "Every month",
    detail: "informal, no agenda",
    visual: { type: "rhythm", turns: ["Meetup"] },
  },
  {
    name: "events",
    path: "/events",
    eyebrow: "Events",
    title: "Reading groups, talks and meetups in Lausanne.",
    cadence: "Something every month",
    detail: "all dates on Luma",
    visual: photo("talk-room", "62% 50%"),
  },
  {
    name: "projects",
    path: "/projects",
    eyebrow: "Research",
    title: "Selected publications.",
    cadence: "AI safety research",
    detail: "by SAIL members",
    visual: mark,
  },
  {
    name: "resources",
    path: "/resources",
    eyebrow: "Resources",
    title: "Where to start with AI safety.",
    cadence: "Reading, courses, programmes",
    visual: mark,
  },
  {
    name: "about",
    path: "/about",
    eyebrow: "About",
    title: "A community in Lausanne working to make AI go well.",
    visual: photo("talk-room", "20% 50%"),
  },
  {
    name: "contact",
    path: "/contact",
    eyebrow: "Get involved",
    title: "There’s a place for you, whatever your background.",
    cadence: "No background needed",
    visual: mark,
  },
  {
    name: "join",
    path: "/join",
    eyebrow: "Join",
    title: "Join the community.",
    cadence: "Telegram group",
    detail: "read the norms, then ask for the link",
    visual: mark,
  },
  { name: "legal", path: "/legal", eyebrow: "Legal notice", title: "Legal notice and privacy.", visual: mark },
];

// The site's fonts, from the build
const css = join(root, "out/_next/static/chunks");
const sheets = readdirSync(css).filter((f) => f.endsWith(".css"));
if (!sheets.length) throw new Error("No build found: run `npm run build` first.");

// The site's address (see next.config.ts), which is written on the images: they show the address
// people type (sailausanne.ch leads to www.sailausanne.ch).
const hosts = [{ dir: "www.sailausanne.ch", shown: "sailausanne.ch" }];

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const PORT = 9300 + Math.floor(Math.random() * 600);
const profile = mkdtempSync(join(tmpdir(), "og-chrome-"));
const chrome = spawn(
  CHROME,
  ["--headless=new", "--hide-scrollbars", "--allow-file-access-from-files", `--user-data-dir=${profile}`, `--remote-debugging-port=${PORT}`, "about:blank"],
  { stdio: "ignore" },
);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let targets;
for (let i = 0; i < 60 && !targets?.length; i++) {
  try {
    targets = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
  } catch {}
  await sleep(200);
}
const ws = new WebSocket(targets.find((t) => t.type === "page").webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener("open", r));
let id = 0;
const pending = new Map();
ws.addEventListener("message", (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) (pending.get(m.id)(m), pending.delete(m.id));
});
const send = (method, params = {}) =>
  new Promise((r) => {
    const i = ++id;
    pending.set(i, r);
    ws.send(JSON.stringify({ id: i, method, params }));
  });
const evaluate = async (expression) =>
  (await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true })).result?.result?.value;

await send("Page.enable");
await send("Emulation.setDeviceMetricsOverride", { width: 1200, height: 630, deviceScaleFactor: 1, mobile: false });
const template = pathToFileURL(join(here, "template.html")).href;
const links = sheets.map((f) => pathToFileURL(join(css, f)).href);

for (const { dir, shown } of hosts) for (const page of pages) {
  const outDir = join(root, "public/og", dir);
  mkdirSync(outDir, { recursive: true });
  await send("Page.navigate", { url: "about:blank" });
  await sleep(100);
  await send("Page.navigate", { url: `${template}#${encodeURIComponent(JSON.stringify({ ...page, host: shown }))}` });
  await sleep(300);
  await evaluate(`(async () => {
    for (const href of ${JSON.stringify(links)}) {
      const l = document.createElement("link"); l.rel = "stylesheet"; l.href = href;
      const done = new Promise((r) => (l.onload = l.onerror = r)); document.head.prepend(l); await done;
    }
    await Promise.all([...document.images].map((i) => i.complete ? 0 : new Promise((r) => (i.onload = i.onerror = r))));
    await document.fonts.ready;
  })()`);
  await sleep(250);
  const shot = await send("Page.captureScreenshot", { format: "jpeg", quality: 86, clip: { x: 0, y: 0, width: 1200, height: 630, scale: 1 } });
  const file = join(outDir, `${page.name}.jpg`);
  writeFileSync(file, Buffer.from(shot.result.data, "base64"));
  console.log(`${dir}/${page.name}.jpg`, `${Math.round(statSync(file).size / 1024)} KB`);
}

ws.close();
chrome.kill();
await sleep(300);
rmSync(profile, { recursive: true, force: true });
process.exit(0);

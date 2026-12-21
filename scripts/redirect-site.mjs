// The old address, lausanne.aisafety.ch, only forwards visitors to www.sailausanne.ch.
// Its DNS (the aisafety.ch zone) is not SAIL's, so it stays on GitHub Pages, which cannot send real
// redirects: this writes one small page per page of the site, at the same path, that sends the
// visitor to the same page on www.sailausanne.ch (with the same ?query and #anchor). Any other path
// lands on 404.html, which does the same. Search engines treat these instant redirects as moves.
//
//   npm run build && node scripts/redirect-site.mjs out redirect-out
//
// then publish redirect-out/ to the gh-pages branch (it has the CNAME for lausanne.aisafety.ch).

import { copyFileSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";

const [from = "out", to = "redirect-out"] = process.argv.slice(2);
const target = "https://www.sailausanne.ch";
const oldHost = "lausanne.aisafety.ch";

const escape = (s) => s.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");

/** A page that sends the visitor to `url`, keeping the query and anchor (`keepPath`: the path too). */
function page(url, keepPath = false) {
  const script = keepPath
    ? `location.replace(${JSON.stringify(target)} + location.pathname.replace(/\\.html$/, "").replace(/\\/index$/, "/") + location.search + location.hash)`
    : `location.replace(${JSON.stringify(url)} + location.search + location.hash)`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Safe AI Lausanne is now at sailausanne.ch</title>
<link rel="canonical" href="${escape(url)}">
<script>${script}</script>
<meta http-equiv="refresh" content="0; url=${escape(url)}">
<style>body{font:16px/1.5 system-ui,sans-serif;max-width:32rem;margin:20vh auto;padding:0 1.5rem;color:#212121}a{color:#d7141b}</style>
</head>
<body>
<p>Safe AI Lausanne has moved to <a href="${escape(url)}">sailausanne.ch</a>.</p>
</body>
</html>
`;
}

function* htmlFiles(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* htmlFiles(path);
    else if (entry.name.endsWith(".html")) yield path;
  }
}

rmSync(to, { recursive: true, force: true });
mkdirSync(to, { recursive: true });
let count = 0;
for (const file of htmlFiles(from)) {
  const rel = relative(from, file).split(sep).join("/");
  const out = join(to, rel);
  mkdirSync(dirname(out), { recursive: true });
  // Search Console's ownership file for the old address stays as it is
  if (/^google[0-9a-f]+\.html$/.test(rel)) {
    copyFileSync(file, out);
    continue;
  }
  if (rel === "404.html" || rel === "_not-found.html") {
    writeFileSync(out, page(`${target}/`, true));
    continue;
  }
  const path = rel === "index.html" ? "/" : `/${rel.replace(/(\/index)?\.html$/, "")}`;
  writeFileSync(out, page(`${target}${path}`));
  count += 1;
}
writeFileSync(join(to, "CNAME"), `${oldHost}\n`);
writeFileSync(join(to, "robots.txt"), "User-agent: *\nAllow: /\n");
console.log(`${count} redirect pages in ${to}/, for ${oldHost} → ${target}`);

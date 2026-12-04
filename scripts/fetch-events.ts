// Prebuild step: writes src/data/events.json for the site to import.
// Usage: node scripts/fetch-events.ts            (JSON, falls back to iCal)
//        LUMA_SOURCE=ics node scripts/fetch-events.ts
// If Luma is unreachable, keeps the committed src/data/events.json snapshot so the build still succeeds.
import { mkdir, writeFile, access } from 'node:fs/promises';
import { fetchSailEvents, splitEvents, formatWhen } from '../src/lib/luma.ts';

const OUT = new URL('../src/data/events.json', import.meta.url);
const force = process.env.LUMA_SOURCE === 'ics' ? 'ics' : process.env.LUMA_SOURCE === 'json' ? 'json' : undefined;

try {
  const file = await fetchSailEvents({ descriptions: true, force });
  await mkdir(new URL('../src/data/', import.meta.url), { recursive: true });
  await writeFile(OUT, JSON.stringify(file, null, 2) + '\n');
  const { upcoming, past } = splitEvents(file.events);
  console.log(`[luma] source=${file.source} total=${file.events.length} upcoming=${upcoming.length} past=${past.length}`);
  for (const [label, list] of [['UPCOMING', upcoming], ['PAST', past]] as const) {
    console.log(`\n${label}`);
    for (const e of list) console.log(`  ${formatWhen(e)}  ${e.name}  ${e.url}${e.location ? `  @ ${e.location}` : ''}`);
  }
} catch (err) {
  const exists = await access(OUT).then(() => true, () => false);
  if (!exists) throw err;
  console.log(`::warning::Luma fetch failed (${(err as Error).message}); keeping existing src/data/events.json`);
}

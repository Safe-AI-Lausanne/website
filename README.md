# Safe AI Lausanne website

The site at [www.sailausanne.ch](https://www.sailausanne.ch), built with Next.js and Tailwind CSS and served by Vercel. The old address, lausanne.aisafety.ch, forwards there (see Deploy).

## Run it locally

You need Node.js 22.18 or newer.

```sh
npm install
npm run dev        # http://localhost:3000, reloads as you edit
npm run build      # fetches Luma events, then builds the site into out/
npm run lint
```

## Change the content

Most edits are text in `src/content/`. You don't need to touch the page layouts.

| File | What it holds |
| --- | --- |
| `site.ts` | Name, email, social links, Luma links, "Based at EPFL" and "Funded by" (`home`, `funders`), the call for volunteers (`volunteerCall`, set to `null` to hide it), a weekly meetup (`meetup`, currently `null` so it is hidden), the menu |
| `projects.ts` | Papers and projects on the Research page and the home page, grouped by year. List every author; names in `sailMembers` are shown in bold |
| `reading-group.ts` | Reading group schedule and the papers read so far |
| `resources.ts` | The reading list on the Resources page |
| `faq.ts` | Questions on the Get involved page |
| `people.ts` | Team (the About page shows a team section once this list has people) and funders and partners (the sliding logo band on the home and About pages; logos are in `public/partners/`) |
| `legal.ts` | Details for the Legal notice and Privacy page (`/legal`): EA Lausanne's legal form, address and committee. A value left as `null` shows up highlighted as "To confirm" |
| `extra-events.ts` | Events that are not on SAIL's Luma calendar |

Page layouts live in `src/app/<page>/page.tsx`. The logo, favicon and other static files are in `public/`.

## Events come from Luma

Every **public** event on the [SAIL Luma calendar](https://luma.com/safe-ai-lausanne) shows up on the site. Nothing to edit here.

- **Events page, "Coming up":** a live embed of the Luma calendar. A new event appears there as soon as you publish it on Luma, and people can register without leaving the site.
- **Home page and past events:** fetched when the site is built (`scripts/fetch-events.ts`) and saved to `src/data/events.json`. The site rebuilds every morning (04:17 UTC) and on every push to `main`. To update straight away, run the workflow by hand: **Actions → Deploy site to GitHub Pages → Run workflow**.
- **Subscribe buttons:** "Subscribe on Luma" (email updates from Luma), "Add to Google Calendar" and "Apple / Outlook calendar" (the SAIL calendar shows up in people's own calendar app and stays in sync).
- Private or unlisted Luma events are not shown.
- An event hosted elsewhere (another group's hackathon, say) goes in `src/content/extra-events.ts`.
- If Luma is unreachable during a build, the site keeps the last saved `events.json`.
- **Event pop-up:** when an event is coming up, a small card slides in at the bottom right of every page with a link to register. Visitors can close it (remembered in their browser for that event). With nothing scheduled, it doesn't appear.

## Templates

Visit `/kit` (for example http://localhost:3000/kit) to see every building block with sample content and the name of the component to use. The page is hidden from search engines.

To add a page, create `src/app/<name>/page.tsx`, build it from the blocks in `src/components/blocks.tsx`, and add it to `nav` in `src/content/site.ts` if it should be in the menu.

## Design

"Crossbar": a clean Swiss layout (white paper, black type, thin rules, square corners), signed with details from the SAIL logo.

- **Colours:** white, ink `#212121`, hairlines `#d5d5d5`, and SAIL red (`#ed1d24`, the logo red, for the logo, rules and marks; `#d7141b` for buttons and red text). Defined in `src/app/globals.css`. EPFL's own red is deliberately not used, so the site is not mistaken for an official EPFL page; the EPFL logo appears only inside the EPFL AI Center's logo in the partner band.
- **Type:** Inter Tight for headings, Inter for text.
- **Signature details:** the checkered squares from the logo's A mark where rules meet (`Checker`); a short red rule leads into every section, like the A's crossbar; the red button has one cut corner, like the S.
- **Home hero:** an architect's sketch of the Rolex Learning Center at EPFL that draws itself on a Swiss grid, with SAIL red as the ground line (`src/components/HeroSketch.tsx`; the drawing's lines are in `rlc-drawing.ts`). "Redraw" plays it again.
- **Sections:** a rule that draws in, a numbered label ("01 Events"), a heading, then the content. Blocks sit in a ruled grid.
- **Motion:** headlines rise in word by word, rules draw across, content fades up as it scrolls into view (`src/components/Motion.tsx`, `data-reveal`), and each new page fades in and opens at the top. Everything stays still for visitors who ask their system for reduced motion.

## Deploy

Vercel serves www.sailausanne.ch (and sailausanne.ch, which leads there): `npx vercel --prod` from this folder.

The old address, lausanne.aisafety.ch, is on GitHub Pages (the `gh-pages` branch; its DNS, in the aisafety.ch zone, is not SAIL's). It only forwards visitors to the same page on www.sailausanne.ch: `npm run build && node scripts/redirect-site.mjs out redirect-out` writes those pages, then publish `redirect-out/` to the `gh-pages` branch. Run it again after adding a page, so the new page's old address forwards too (other addresses forward to the home page).

`.github/workflows/deploy.yml` (on `main`) is from when GitHub Pages served the whole site.

Old addresses such as `/events.html` still work.

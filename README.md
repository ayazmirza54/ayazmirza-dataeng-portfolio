# ayazmirza.dev: data engineer portfolio

Static site: no build step, no framework. Deployed on Vercel (project `ayazmirza-dataeng-portfolio`).

```
index.html            page markup, all content and section styles
assets/site.css       typography, navigation, hero and responsive layout
assets/pipeline.svg   ETL illustration with reduced-motion support
assets/app.js         all behaviour (labs, stepper, diagrams, link previews); email and résumé config at the top
assets/fonts/         self-hosted fonts: Instrument Serif for headings, OpenMono Kinky for body text and labels (subset, OFL)
assets/previews/      project screenshots, in the cards and when hovering a link (webp: 1280x800 in the cards, 640x400 for hover-only previews)
vercel.json           security headers (CSP), caching, redirects
404.html, robots.txt, sitemap.xml, llms.txt, og.png, favicon.svg, apple-touch-icon.png
build/                source for og.png (device frames: devices.css, MIT) and the touch icon; python3 build/render.py regenerates both
tests/smoke.py        end-to-end check, run with the real headers; GitHub Actions runs it on every pull request
```

## Change things

Keep the email, résumé and annual total in index.html in sync with assets/app.js for visitors without JavaScript. The annual estimate is recalculated from the impact cards when scripts run, the years at Wipro from the start date, and a credential's status from its `data-until` date.

- **Add a project link with a preview:** put a 640x400 screenshot in `assets/previews/<name>.webp`, then add `data-peek="<name>"` to the link in `index.html`, or `"<name>"` as the last item in `L` (live experiments) in `assets/app.js`.
- **Projects** are the `.study` cards in `index.html`. Each card's diagram is drawn from the entry in `D` (`assets/app.js`) named by its `data-plate`.
- **Sounds** are synthesized in `assets/app.js` (search `sfx`): each one is a few lines of tones and noise, so tweak pitch (`f`), length (`d`) and volume (`g`) there. Off by default; the speaker button turns them on and the choice is remembered.
- **Lofi music** is generated live in `assets/app.js` (search `lofi`): chord progressions are MIDI numbers in `PROGS`, tempo is `BPM`, overall level is the `1.4` fade-in target in `start()`. Separate from the sound effects, off by default, pauses with the tab, choice remembered.
- **Diagrams** are boxes `[x, y, width, label, icon, kind]` and edges `[from, to]` in `assets/app.js`, drawn as plain SVG by `plate()`. Kind is empty, `hl` (highlight) or `x` (failure). To use a new icon, paste its inner SVG from [Lucide](https://lucide.dev) into `ICON`.
- **The inline `<script>` in `<head>`** has its hash in the CSP in `vercel.json`. If you edit that script, update the hash, or the browser will block it. Everything else lives in `assets/app.js`, which the CSP allows as-is.

## Test and deploy

```
pip install playwright && playwright install chromium
python3 tests/smoke.py                 # or one part: desktop, mobile, static
npx vercel link --yes --project ayazmirza-dataeng-portfolio   # first time only
npx vercel --prod
```

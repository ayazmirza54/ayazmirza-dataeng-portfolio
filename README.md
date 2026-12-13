# ayazmirza.dev: data engineer portfolio

Static site: no build step, no framework. Deployed on Vercel (project `ayaz-dataport`).

```
index.html            page markup, fallback content and section styles
assets/site.css       typography, navigation, hero and responsive layout
assets/pipeline.svg   ETL illustration with reduced-motion support
assets/app.js         all behaviour (labs, stepper, link previews); email and résumé config at the top
assets/fonts/         self-hosted fonts: Instrument Serif for headings, OpenMono Kinky for body text and labels (subset, OFL)
assets/previews/      screenshots shown when hovering project links (640x400 .webp)
vercel.json           security headers (CSP), caching, redirects
404.html, robots.txt, sitemap.xml, llms.txt, og.png, favicon.svg, apple-touch-icon.png
assets/flow.js        draws the diagrams with React Flow (built from build/flow.src.js by build/icons.py, which inlines Lucide icons)
assets/vendor/        React 18, React Flow 11 and its base CSS, unmodified (licenses in LICENSES.txt)
build/                source for og.png (device frames: devices.css, MIT), the touch icon and flow.js; python3 build/render.py regenerates the images
tests/smoke.py        end-to-end check, run with the real headers
```

## Change things

Keep the fallback project links, email, résumé and annual total in index.html in sync with assets/app.js for visitors without JavaScript. The annual estimate is recalculated from the impact cards when scripts run.

- **Add a project link with a preview:** put a 640x400 screenshot in `assets/previews/<name>.webp`, then add `"<name>"` as the last item of the link in `W` (selected work) or `L` (live experiments) in `assets/app.js`.
- **Sounds** are synthesized in `assets/app.js` (search `sfx`): each one is a few lines of tones and noise, so tweak pitch (`f`), length (`d`) and volume (`g`) there. Off by default; the speaker button turns them on and the choice is remembered.
- **Lofi music** is generated live in `assets/app.js` (search `lofi`): chord progressions are MIDI numbers in `PROGS`, tempo is `BPM`, overall level is the `1.4` fade-in target in `start()`. Separate from the sound effects, off by default, pauses with the tab, choice remembered.
- **Diagrams** are defined as boxes and edges in `assets/app.js` (the `d:{...}` blocks). The page draws them as plain SVG first, then upgrades them to React Flow near the viewport unless data saver is on. Node icons are picked from each label by the `RULES` list in `build/flow.src.js`; after changing that file, rebuild with `python3 build/icons.py <lucide-static>/icons`.
- **The inline `<script>` in `<head>`** has its hash in the CSP in `vercel.json`. If you edit that script, update the hash, or the browser will block it. Everything else lives in `assets/app.js`, which the CSP allows as-is.

## Test and deploy

```
pip install playwright && playwright install chromium
python3 tests/smoke.py
npx vercel link --yes --project ayaz-dataport   # first time only
npx vercel --prod
```

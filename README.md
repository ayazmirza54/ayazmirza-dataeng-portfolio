# ayazmirza.dev: data engineer portfolio

Static site: no build step, no framework. Deployed on Vercel (project `ayaz-dataport`).

```
index.html            page markup and styles
assets/app.js         all behaviour (labs, stepper, link previews); email and résumé config at the top
assets/fonts/         self-hosted fonts: Instrument Serif, Inter, OpenMono Kinky (subset, OFL)
assets/previews/      screenshots shown when hovering project links (640x400 .webp)
vercel.json           security headers (CSP), caching, redirects
404.html, robots.txt, sitemap.xml, llms.txt, og.png, favicon.svg, apple-touch-icon.png
build/                source for og.png and the touch icon (python3 build/render.py)
tests/smoke.py        end-to-end check, run with the real headers
```

## Change things

- **Add a project link with a preview:** put a 640x400 screenshot in `assets/previews/<name>.webp`, then add `"<name>"` as the last item of the link in `W` (selected work) or `L` (live experiments) in `assets/app.js`.
- **Sounds** are synthesized in `assets/app.js` (search `sfx`): each one is a few lines of tones and noise, so tweak pitch (`f`), length (`d`) and volume (`g`) there. Off by default; the speaker button turns them on and the choice is remembered.
- **The inline `<script>` in `<head>`** has its hash in the CSP in `vercel.json`. If you edit that script, update the hash, or the browser will block it. Everything else lives in `assets/app.js`, which the CSP allows as-is.

## Test and deploy

```
pip install playwright && playwright install chromium
python3 tests/smoke.py
npx vercel link --yes --project ayaz-dataport   # first time only
npx vercel --prod
```

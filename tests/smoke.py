# Smoke test: python3 tests/smoke.py [desktop|mobile|static] [chrome path]   (needs: pip install playwright && playwright install chromium)
# With no part named it runs all three; they are independent, so they can also run side by side.
# Serves the site with vercel.json's headers (so the CSP is enforced) and checks desktop + mobile.
import json, pathlib, sys, threading, functools
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright

root = pathlib.Path(__file__).resolve().parent.parent
conf = json.loads((root / "vercel.json").read_text(encoding="utf8"))
HEADERS = {h["key"]: h["value"] for h in conf["headers"][0]["headers"] if h["key"] != "Strict-Transport-Security"}
HEADERS["Content-Security-Policy"] = HEADERS["Content-Security-Policy"].replace("; upgrade-insecure-requests", "")  # local http

class H(SimpleHTTPRequestHandler):
    def end_headers(self):
        for k, v in HEADERS.items(): self.send_header(k, v)
        super().end_headers()
    def log_message(self, *a): pass

ThreadingHTTPServer.request_queue_size = 128  # the default of 5 refuses connections when parts run side by side
srv = ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(H, directory=str(root)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
url = f"http://127.0.0.1:{srv.server_port}/"

def wait(pg, js, timeout=10000):  # wait_for_function uses eval, which the CSP rightly blocks
    for _ in range(timeout // 100):
        if pg.evaluate(js): return
        pg.wait_for_timeout(100)
    raise AssertionError("timed out: " + js)

PARTS = ('desktop', 'mobile', 'static')
args = sys.argv[1:]
parts = [a for a in args if a in PARTS] or PARTS
chrome = [a for a in args if a not in PARTS]

errs = []
with sync_playwright() as p:
    kw = {"executable_path": chrome[0]} if chrome else {}
    b = p.chromium.launch(**kw)
    for w, h, name in [(1280, 820, "desktop"), (375, 812, "mobile")]:
        if name not in parts: continue
        print("Testing",name,flush=True)
        pg = b.new_page(viewport={"width": w, "height": h})
        pg.on("console", lambda m: m.type in ("error", "assert") and errs.append(m.text))
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto(url); pg.wait_for_load_state("networkidle")
        assert pg.evaluate("document.documentElement.scrollWidth") <= w, f"{name}: horizontal overflow"
        assert pg.locator(".study").count() == 4
        assert pg.inner_text(".logo b") == "AM", "logo"
        # the hero graphic moves, and its pause button stops it
        pg.wait_for_selector(".diagram.alive")
        running = "document.querySelector('.stage').getAnimations({subtree: true}).filter(a => a.playState == 'running').length"
        wait(pg, running + " > 30")
        pg.click("#motion"); wait(pg, running + " == 0")
        assert pg.get_attribute("#motion", "aria-label") == "Play animation"
        pg.click("#motion"); wait(pg, running + " > 30")
        # the ASCII background paints, and leaves the text it flows around clear
        pg.wait_for_selector(".ascii.on", state="attached")
        ink = pg.evaluate("""() => { const c = document.querySelector('.ascii'), b = c.getBoundingClientRect(), k = c.width / b.width, g = c.getContext('2d');
            const n = r => { const d = g.getImageData((r.left - b.left) * k, (r.top - b.top) * k, r.width * k, r.height * k).data; let s = 0; for (let i = 3; i < d.length; i += 4) s += d[i] > 0; return s };
            return [n(b), (() => { const t = document.createRange(); t.selectNodeContents(document.querySelector('.lede')); return [...t.getClientRects()].reduce((a, r) => a + n(r), 0) })()] }""")
        assert ink[0] > 500 and ink[1] == 0, f"ascii background {ink}"
        assert pg.evaluate("[...document.querySelectorAll('body, #nav a, .btn, button, select')].every(el => getComputedStyle(el).fontFamily.includes('OpenMono Kinky')) && document.fonts.check('40px \"Instrument Serif\"')"), "fonts"
        assert pg.evaluate("[...document.fonts].some(f => f.family.includes('OpenMono') && f.status == 'loaded')"), "mono font not loaded"
        if name == "desktop":
            # sound on for the rest of the run, so every sound hook executes
            pg.click("#snd"); assert pg.get_attribute("#snd", "aria-pressed") == "true"
            # lofi music plays and pauses on its own, independent of the effects toggle
            pg.click("#lofi"); assert pg.get_attribute("#lofi", "aria-pressed") == "true"
            pg.wait_for_timeout(1500)
            pg.click("#lofi"); assert pg.get_attribute("#lofi", "aria-pressed") == "false"
            assert pg.get_attribute("#snd", "aria-pressed") == "true"
            assert pg.locator("#mailbox").is_visible() and pg.locator("#contact .resume").is_visible(), "email/résumé hidden"
        assert pg.locator("#live li").count() == 4 and pg.locator("#curl").count() == 1
        assert pg.locator("#annual").inner_text() == "≈ 318 hrs"
        assert pg.locator(".pipeline").evaluate("img=>img.complete && img.naturalWidth>0")
        # Check the sample, including keyboard activation and a mid-run mute.
        pg.focus("#demo-run")
        pg.keyboard.press("Enter")
        assert pg.get_attribute("#demo-run","aria-disabled") == "true"
        if name == "desktop":
            pg.click("#snd")
            assert pg.get_attribute("#snd","aria-pressed") == "false"
        wait(pg, "document.getElementById('demo-state').textContent === 'Loaded 5 rows'")
        wait(pg, "!document.getElementById('demo-run').hasAttribute('aria-disabled')")
        assert pg.locator(".pulse-map .lit").count() == 0
        if name == "desktop":
            pg.click("#snd")
        if name == "mobile":
            pg.click("#menu")
            pg.keyboard.press("Tab")
            assert pg.evaluate("document.activeElement.hash") == "#about"
            pg.keyboard.press("Escape")
            assert pg.locator("#nav").is_hidden() and pg.evaluate("document.activeElement.id") == "menu"
            pg.click("#menu")
            pg.click('#nav a[href="#work"]')
            assert pg.locator("#nav").is_hidden()
        # impact: total and per-card hours are worked out from each card's runs × minutes
        pg.locator("#impact").scroll_into_view_if_needed()
        wait(pg, "document.querySelector('#imptotal').textContent == '≈ 318'")
        assert pg.evaluate("[...document.querySelectorAll('#impact .imp[data-runs]')].every(c => c.querySelector('.hv').textContent == '≈ ' + Math.round(c.dataset.runs*c.dataset.min/5))")
        assert pg.locator("#impbar span").count() == 4 and pg.locator("#impkey li").count() == 4
        # achievements: both credentials, each with a Credly verify link
        assert pg.locator("#achievements .cert").count() == 2
        assert pg.locator('#achievements a[href^="https://www.credly.com/badges/"]').count() == 2

        # diagrams: every box and edge drawn, every label inside its box
        assert pg.locator(".study .bn").count() == 19 and pg.locator(".study .ed").count() == 15
        assert pg.locator("#portrait .bn").count() == 7
        pg.locator("#work").evaluate("el=>el.scrollIntoView({behavior:'instant'})")
        fits = "[...document.querySelectorAll('.bn')].filter(g => g.getBoundingClientRect().width).every(g => { const t = g.querySelector('text').getBoundingClientRect(), b = g.querySelector('rect.bx').getBoundingClientRect(); return t.left >= b.left && t.right <= b.right })"
        assert pg.evaluate(fits), "diagram label outside its box"
        # project screenshots load once scrolled to
        for img in pg.locator(".study .shot").all():
            img.scroll_into_view_if_needed(); assert img.evaluate("i => i.decode().then(() => i.naturalWidth)") > 600

        # approach stepper, by keyboard
        pg.focus("#st0")
        pg.keyboard.press("End")
        assert pg.evaluate("document.activeElement.id") == "st5"
        pg.keyboard.press("Home")
        assert pg.evaluate("document.activeElement.id") == "st0"
        pg.focus("#st0"); pg.keyboard.press("ArrowDown")
        assert pg.text_content("#pname") == "Count gate"
        assert pg.locator("#pfig .bn").count() == 5
        for i in range(6):
            pg.click(f"#st{i}"); assert pg.evaluate(fits), f"stage {i}: label outside its box"

        # batch lab: clean run, then each fault and its recovery
        pill = "document.getElementById('pill').textContent"
        pg.click("#brun"); wait(pg, f"{pill}.includes('PASSED')")
        for f in ["late", "count", "region"]:
            pg.click(f'[data-f="{f}"]'); wait(pg, f"{pill}.includes('BLOCKED')")
            assert "None recorded" not in pg.text_content("#ikv")
            pg.focus("#brec"); pg.keyboard.press("Enter")
            pg.evaluate("document.getElementById('brun').click()")  # a second batch must not start during a recovery
            wait(pg, f"{pill}.includes('PASSED')")
            assert pg.evaluate("document.activeElement.id") == "brec", "focus lost after Recover"
            assert "None recorded" in pg.text_content("#ikv"), "last error outlived the recovery"
        assert pg.text_content("#cr") == "005" and pg.text_content("#cq") == "1", "runs or quarantine miscounted"
        wait(pg, "document.getElementById('cl').textContent == '49,920'")  # 4 good loads of 12,480

        # health check runs to the end
        pg.click("#hrun"); wait(pg, "document.querySelector('#hart .msg')")

        if name == "desktop":
            # hover preview: appears with its image, follows the link, hides on leave and on Escape
            a = pg.locator("#live a[data-peek]").first
            a.scroll_into_view_if_needed(); a.hover()
            wait(pg, "document.getElementById('peek').classList.contains('on')")
            wait(pg, "document.querySelector('#peek img').complete && document.querySelector('#peek img').naturalWidth > 0")
            assert "oss.ayazmirza54.in" in pg.text_content("#peekh")
            pg.mouse.move(5, 5); assert pg.locator("#peek").is_hidden()
            pg.locator("#work a[data-peek]").first.focus(); pg.keyboard.press("Shift+Tab"); pg.keyboard.press("Tab")
            pg.wait_for_timeout(700)  # focusing scrolls the link into view; the preview must survive that
            assert pg.locator("#peek").is_visible(), "preview on keyboard focus"
            pg.keyboard.press("Escape"); assert pg.locator("#peek").is_hidden()
            pg.click("#mode"); pg.click("#hstale"); pg.click("#hreset"); pg.click("#hstep")
            pg.reload(); pg.wait_for_load_state("networkidle")
            assert pg.get_attribute("#snd", "aria-pressed") == "true", "sound choice remembered"
            assert pg.evaluate("document.documentElement.dataset.mode") == "light", "theme remembered"
        else:
            assert pg.locator("#peek").is_hidden()  # no hover on touch, so no previews
        pg.close()

    if "static" not in parts: b.close(); srv.shutdown(); assert not errs, errs; print("smoke ok"); sys.exit()

    # Facts that age: years at Wipro and a lapsed credential
    pg = b.new_page(); pg.clock.set_fixed_time("2028-01-05T00:00:00Z"); pg.goto(url)
    assert pg.text_content("#years") == "8 years"
    assert pg.locator("[data-until='2027-02-14']").text_content() == "Expired 14 Feb 2027"
    assert pg.locator("[data-until='2028-12-17']").text_content() == "Valid until 17 Dec 2028"
    pg.close()

    # a script missing: same layout as no JavaScript, with a working menu and no dead labs
    for script in ["app.js", "labs.js"]:
        pg = b.new_page(viewport={"width":375,"height":690}); pg.route("**/" + script, lambda r: r.abort()); pg.goto(url)
        assert pg.locator("#nav").is_visible() and pg.locator("#data").is_hidden() and pg.locator("#menu").is_hidden(), script
        pg.close()

    # print: light colours, no controls
    pg = b.new_page(); pg.goto(url)
    assert pg.locator('#data').is_visible() and pg.locator('#mode').is_visible()
    pg.emulate_media(media='print')
    assert pg.locator('#mode').is_hidden() and pg.locator('#snd').is_hidden() and pg.locator('#data').is_hidden(), 'controls printed'
    assert pg.evaluate("getComputedStyle(document.body).backgroundColor") == 'rgb(255, 255, 255)', 'dark theme printed'
    pg.close()

    # Essential routes work even when JavaScript is unavailable.
    pg = b.new_page(java_script_enabled=False, viewport={"width":320,"height":690})
    pg.goto(url)
    assert pg.locator(".study .links a").count() == 6 and pg.locator(".cap").count() == 7
    assert pg.locator("#data").is_hidden() and pg.locator("#menu").is_hidden()
    assert pg.evaluate("document.documentElement.scrollWidth") <= 320
    assert pg.locator("#mailto").is_visible() and pg.get_attribute("#mailto","href").startswith("mailto:")
    assert pg.locator(".ctas .resume").is_visible()
    assert pg.locator("#nav").is_visible()
    pg.close()
    # 404 page and static files
    pg = b.new_page()
    for path in ["404.html", "robots.txt", "sitemap.xml", "llms.txt", "og.png", "favicon.svg", "apple-touch-icon.png", "AyazMirzaResume.pdf"]:
        assert pg.request.get(url + path).ok, path
    pg.goto(url + "404.html"); assert "Page not found" in pg.text_content("h1")
    # share card: 1200x630, and every image tag points at the copy GitHub serves from main
    pg.goto(url)
    tags = pg.evaluate("[...document.querySelectorAll('meta[property^=\"og:image\"][content^=\"http\"],meta[name=\"twitter:image\"]')].map(m => m.content)")
    assert len(tags) == 3 and all("/ayazmirza-dataeng-portfolio/main/og.png?v=" in t for t in tags), tags
    assert (root / "og.png").read_bytes()[16:24] == (1200).to_bytes(4, "big") + (630).to_bytes(4, "big"), "og.png is not 1200x630"
    b.close()

srv.shutdown()
assert not errs, errs
print("smoke ok")

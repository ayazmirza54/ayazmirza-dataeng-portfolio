# Smoke test: python3 tests/smoke.py   (needs: pip install playwright && playwright install chromium)
# Serves the site with vercel.json's headers (so the CSP is enforced) and checks desktop + mobile.
import json, pathlib, sys, threading, functools
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright

root = pathlib.Path(__file__).resolve().parent.parent
conf = json.loads((root / "vercel.json").read_text())
HEADERS = {h["key"]: h["value"] for h in conf["headers"][0]["headers"] if h["key"] != "Strict-Transport-Security"}
HEADERS["Content-Security-Policy"] = HEADERS["Content-Security-Policy"].replace("; upgrade-insecure-requests", "")  # local http

class H(SimpleHTTPRequestHandler):
    def end_headers(self):
        for k, v in HEADERS.items(): self.send_header(k, v)
        super().end_headers()
    def log_message(self, *a): pass

srv = ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(H, directory=str(root)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
url = f"http://127.0.0.1:{srv.server_port}/"

def wait(pg, js, timeout=10000):  # wait_for_function uses eval, which the CSP rightly blocks
    for _ in range(timeout // 100):
        if pg.evaluate(js): return
        pg.wait_for_timeout(100)
    raise AssertionError("timed out: " + js)

errs = []
with sync_playwright() as p:
    kw = {"executable_path": sys.argv[1]} if len(sys.argv) > 1 else {}
    b = p.chromium.launch(**kw)
    for w, h, name in [(1280, 820, "desktop"), (375, 812, "mobile")]:
        print("Testing",name,flush=True)
        pg = b.new_page(viewport={"width": w, "height": h})
        pg.on("console", lambda m: m.type in ("error", "assert") and errs.append(m.text))
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto(url); pg.wait_for_load_state("networkidle")
        assert pg.evaluate("document.documentElement.scrollWidth") <= w, f"{name}: horizontal overflow"
        assert pg.locator(".study").count() == 4
        assert pg.evaluate("[...document.querySelectorAll('body, p, #nav a, .btn')].every(el => getComputedStyle(el).fontFamily.includes('OpenMono Kinky')) && document.fonts.check('40px \"Instrument Serif\"')"), "fonts"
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
        assert pg.locator("#annual").inner_text() == "≈ 558 hrs"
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
        wait(pg, "document.querySelector('#imptotal').textContent == '≈ 558'")
        assert pg.evaluate("[...document.querySelectorAll('#impact .imp[data-runs]')].every(c => c.querySelector('.hv').textContent == '≈ ' + Math.round(c.dataset.runs*c.dataset.min/5))")
        assert pg.locator("#impbar span").count() == 5 and pg.locator("#impkey li").count() == 5
        # achievements: both credentials, each with a Credly verify link
        assert pg.locator("#achievements .cert").count() == 2
        assert pg.locator('#achievements a[href^="https://www.credly.com/badges/"]').count() == 2

        # diagrams upgrade from SVG to React Flow: every node and edge drawn, no label cut off
        pg.locator("#studies").first.evaluate("el=>el.scrollIntoView({behavior:'instant'})")
        wait(pg, "document.documentElement.classList.contains('flows') && document.querySelectorAll('.study .react-flow__node').length == 20 && document.querySelectorAll('.study .react-flow__edge').length == 18")
        assert pg.locator("#portrait .react-flow__node").count() == 7 and pg.locator(".study .react-flow__edge").count() == 18
        assert pg.evaluate("[...document.querySelectorAll('.fl')].every(e => e.scrollWidth <= e.clientWidth)"), "diagram label truncated"
        assert pg.locator("svg[data-flow]").count() == 0, "a plate was not upgraded"

        # approach stepper, by keyboard
        pg.focus("#st0")
        pg.keyboard.press("End")
        assert pg.evaluate("document.activeElement.id") == "st5"
        pg.keyboard.press("Home")
        assert pg.evaluate("document.activeElement.id") == "st0"
        pg.focus("#st0"); pg.keyboard.press("ArrowDown")
        assert pg.text_content("#pname") == "Count gate"
        wait(pg, "document.querySelectorAll('#pfig .react-flow__node').length == 5")  # redrawn plate upgraded too

        # batch lab: clean run, then each fault and its recovery
        pill = "document.getElementById('pill').textContent"
        pg.click("#brun"); wait(pg, f"{pill}.includes('PASSED')")
        for f in ["late", "count", "region"]:
            pg.click(f'[data-f="{f}"]'); wait(pg, f"{pill}.includes('BLOCKED')")
            pg.click("#brec"); wait(pg, f"{pill}.includes('PASSED')")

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
            assert pg.locator("#peek").is_visible(), "preview on keyboard focus"
            pg.keyboard.press("Escape"); assert pg.locator("#peek").is_hidden()
            pg.click("#mode"); pg.click("#hstale"); pg.click("#hreset"); pg.click("#hstep")
            pg.reload(); pg.wait_for_load_state("networkidle")
            assert pg.get_attribute("#snd", "aria-pressed") == "true", "sound choice remembered"
            assert pg.evaluate("document.documentElement.dataset.mode") == "light", "theme remembered"
        else:
            assert pg.locator("#peek").is_hidden()  # no hover on touch, so no previews
        pg.close()

    # Essential routes work even when JavaScript is unavailable.
    pg = b.new_page(java_script_enabled=False, viewport={"width":320,"height":690})
    pg.goto(url)
    assert pg.locator(".fallback a").count() == 4
    assert pg.locator("#mailto").is_visible() and pg.get_attribute("#mailto","href").startswith("mailto:")
    assert pg.locator(".ctas .resume").is_visible()
    assert pg.locator("#nav").is_visible()
    pg.close()
    # 404 page and static files
    pg = b.new_page()
    for path in ["404.html", "robots.txt", "sitemap.xml", "llms.txt", "og.png", "favicon.svg", "apple-touch-icon.png", "AyazMirzaResume.pdf"]:
        assert pg.request.get(url + path).ok, path
    pg.goto(url + "404.html"); assert "No file" in pg.text_content("h1")
    # share card: 1200x630, and every image tag points at the copy GitHub serves from main
    pg.goto(url)
    tags = pg.evaluate("[...document.querySelectorAll('meta[property^=\"og:image\"][content^=\"http\"],meta[name=\"twitter:image\"]')].map(m => m.content)")
    assert len(tags) == 3 and all(t.endswith("/ayazmirza-dataeng-portfolio/main/og.png") for t in tags), tags
    assert (root / "og.png").read_bytes()[16:24] == (1200).to_bytes(4, "big") + (630).to_bytes(4, "big"), "og.png is not 1200x630"
    b.close()

srv.shutdown()
assert not errs, errs
print("smoke ok")

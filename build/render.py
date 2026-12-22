"""Regenerate the social card using Chromium. Needs: pip install playwright pillow"""
import functools
import http.server
import threading
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
# hero.js fetches the drawing, which file:// pages may not do
server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(http.server.SimpleHTTPRequestHandler, directory=root))
threading.Thread(target=server.serve_forever, daemon=True).start()
with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(viewport={"width":1200,"height":630})
    page.goto(f"http://127.0.0.1:{server.server_port}/build/og.html")
    page.wait_for_selector(".diagram.alive", timeout=10000)
    page.wait_for_selector(".ascii.on", state="attached")
    # Hold the hero at a moment with records in flight, and let the background settle
    page.evaluate("document.querySelector('.stage').getAnimations({subtree: true}).forEach(a => { a.pause(); a.currentTime = 9900; })")
    page.wait_for_timeout(5000)
    page.screenshot(path=root / "og.png")
    browser.close()
# 256 colours are enough for the card and cut its size by more than half
Image.open(root / "og.png").convert("RGB").quantize(256).save(root / "og.png", optimize=True)

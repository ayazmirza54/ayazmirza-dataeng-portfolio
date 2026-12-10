# Renders og.png and apple-touch-icon.png from HTML. Run: python3 build/render.py
import pathlib
from playwright.sync_api import sync_playwright

root = pathlib.Path(__file__).resolve().parent.parent
icon = ('<body style="margin:0;width:180px;height:180px;display:grid;place-items:center;background:#0e5c4a">'
        '<span style="font:96px Georgia,serif;color:#fbfbf8">AM</span></body>')
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome")
    pg = b.new_page(viewport={"width": 1200, "height": 630})
    pg.goto((root / "build/og.html").as_uri()); pg.evaluate("document.fonts.ready")
    pg.screenshot(path=root / "og.png")
    pg = b.new_page(viewport={"width": 180, "height": 180})
    pg.set_content(icon); pg.screenshot(path=root / "apple-touch-icon.png")
    b.close()
print("ok")

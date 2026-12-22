# Renders the share card (og.png) and apple-touch-icon.png. Run: python3 build/render.py [chrome path]   (needs: pip install playwright pillow)
# 1. screenshots the site itself, desktop and phone, light mode, hero loaded -> build/shots/
# 2. drops them into the device frames in build/og.html and screenshots that at 1200x630
import pathlib, sys
from PIL import Image
from playwright.sync_api import sync_playwright

root = pathlib.Path(__file__).resolve().parent.parent
(root / "build/shots").mkdir(exist_ok=True)
font = (root / "assets/fonts/instrument-serif-latin-400-normal.woff2").as_uri()
icon = ('<style>@font-face{font-family:S;src:url(%s)}</style>'
        '<body style="margin:0;width:180px;height:180px;display:grid;place-items:center;background:#0e5c4a">'
        '<span style="font:96px S;color:#fbfbf8">AM</span></body>') % font

with sync_playwright() as p:
    b = p.chromium.launch(**({"executable_path": sys.argv[1]} if len(sys.argv) > 1 else {}))
    site = (root / "index.html").as_uri()
    for name, w, h, scale in [("desktop", 1440, 900, 1), ("mobile", 390, 830, 2)]:
        pg = b.new_page(viewport={"width": w, "height": h}, device_scale_factor=scale)
        pg.add_init_script("localStorage.setItem('mode', 'light')")  # the page reads this before first paint
        pg.goto(site)
        pg.wait_for_function("document.querySelector('.pipeline').naturalWidth > 0", timeout=20000)
        pg.evaluate("document.fonts.ready"); pg.wait_for_timeout(700)
        pg.screenshot(path=root / f"build/shots/{name}.png")
    pg = b.new_page(viewport={"width": 1200, "height": 630})
    pg.goto((root / "build/og.html").as_uri()); pg.evaluate("document.fonts.ready"); pg.wait_for_timeout(400)
    pg.screenshot(path=root / "og.png")
    pg = b.new_page(viewport={"width": 180, "height": 180})
    pg.goto((root / "build/og.html").as_uri()); pg.set_content(icon); pg.evaluate("document.fonts.ready"); pg.wait_for_timeout(300)
    pg.screenshot(path=root / "apple-touch-icon.png")
    b.close()
# 256 colours are enough for the card and cut its size by more than half
Image.open(root / "og.png").convert("RGB").quantize(256, dither=Image.Dither.FLOYDSTEINBERG).save(root / "og.png", optimize=True)
print("ok")

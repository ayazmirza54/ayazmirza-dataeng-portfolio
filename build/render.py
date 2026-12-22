"""Regenerate the social card using Chromium. Needs: pip install playwright pillow"""
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(viewport={"width":1200,"height":630})
    page.goto((root / "build/og.html").as_uri())
    page.evaluate("document.fonts.ready")
    page.screenshot(path=root / "og.png")
    browser.close()
# 256 colours are enough for the card and cut its size by more than half
Image.open(root / "og.png").convert("RGB").quantize(256).save(root / "og.png", optimize=True)

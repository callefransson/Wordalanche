"""Draws the app icons. Needs Chrome and Playwright. Usage: python3 tools/make_icons.py"""
import os
from playwright.sync_api import sync_playwright
out = os.path.join(os.path.dirname(__file__), "..", "public", "icons")

def tile(x, y, size, turn, face, side, ink="", letter=False):
    """A letter block like the ones in the game. The T is drawn with lines, so no font is needed."""
    r = size * .19
    w = f'<path d="M{-size*.22} {-size*.22}H{size*.22}M0 {-size*.22}V{size*.24}" fill="none" stroke="{ink}" stroke-width="{size*.125}" stroke-linecap="round" stroke-linejoin="round"/>' if letter else ""
    h = size / 2
    return (f'<g transform="translate({x} {y}) rotate({turn})"><rect x="{-h}" y="{-h+size*.1}" width="{size}" height="{size}" rx="{r}" fill="{side}"/>'
            f'<rect x="{-h}" y="{-h}" width="{size}" height="{size}" rx="{r}" fill="{face}"/>'
            f'<rect x="{-h+r*.8}" y="{-h+size*.045}" width="{size-r*1.6}" height="{size*.04}" rx="{size*.02}" fill="#fff" opacity=".4"/>{w}</g>')

RED, SUN, BIRCH = ("#d6452f", "#8e2517"), ("#f3b93a", "#b57a12"), ("#f6e8cd", "#c3a577")
def scene(zoom):
    """Tumbling tiles on a plain sky, with no season in it. Zoom below 1 keeps everything inside the circle Android may cut out."""
    pile = tile(70, 452, 124, -5, *BIRCH) + tile(200, 462, 124, 4, *SUN) + tile(328, 458, 124, -3, *BIRCH) + tile(452, 450, 124, 6, *SUN)
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><linearGradient id="s" x2="0" y2="1"><stop stop-color="#17324a"/><stop offset="1" stop-color="#3f7f97"/></linearGradient></defs>
<path d="M0 0h512v512H0z" fill="url(#s)"/>
<g transform="translate(256 256) scale({zoom}) translate(-256 -256)">{tile(92, 92, 78, -24, *SUN)}{tile(432, 120, 66, 28, *BIRCH)}</g>{pile}
<g transform="translate(256 256) scale({zoom}) translate(-256 -256)">{tile(256, 226, 272, -12, *RED, "#fff6e6", True)}</g></svg>'''
favicon = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">{tile(32, 29, 58, 0, *RED, "#fff6e6", True)}</svg>'

open(f"{out}/favicon.svg", "w").write(favicon)
with sync_playwright() as p:
    page = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"]).new_page()
    for name, size, svg in [("icon-180", 180, scene(1)), ("icon-192", 192, scene(1)), ("icon-512", 512, scene(1)), ("maskable-512", 512, scene(.8)), ("favicon-32", 32, favicon)]:
        page.set_viewport_size({"width": size, "height": size})
        page.set_content(f"<style>*{{margin:0}}html,body{{background:transparent}}svg{{display:block;width:{size}px;height:{size}px}}</style>{svg}")
        page.screenshot(path=f"{out}/{name}.png", omit_background=True)

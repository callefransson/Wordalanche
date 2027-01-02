"""Draws the app icons. Needs Chrome and Playwright. Usage: python3 tools/make_icons.py"""
import os
from playwright.sync_api import sync_playwright
out = os.path.join(os.path.dirname(__file__), "..", "public", "icons")

def tile(x, y, size, turn, face, side, ink="", letter=False):
    """A letter block like the ones in the game. The W is drawn with lines, so no font is needed."""
    r = size * .19
    w = f'<path d="M{-size*.27} {-size*.25}L{-size*.14} {size*.2}L0 {-size*.13}L{size*.14} {size*.2}L{size*.27} {-size*.25}" fill="none" stroke="{ink}" stroke-width="{size*.125}" stroke-linecap="round" stroke-linejoin="round"/>' if letter else ""
    h = size / 2
    return (f'<g transform="translate({x} {y}) rotate({turn})"><rect x="{-h}" y="{-h+size*.1}" width="{size}" height="{size}" rx="{r}" fill="{side}"/>'
            f'<rect x="{-h}" y="{-h}" width="{size}" height="{size}" rx="{r}" fill="{face}"/>'
            f'<rect x="{-h+r*.8}" y="{-h+size*.045}" width="{size-r*1.6}" height="{size*.04}" rx="{size*.02}" fill="#fff" opacity=".4"/>{w}</g>')

RED, SUN, BIRCH = ("#d6452f", "#8e2517"), ("#f3b93a", "#b57a12"), ("#f6e8cd", "#c3a577")
def scene(zoom):
    """Full picture. Zoom below 1 keeps everything inside the circle Android may cut out."""
    stars = "".join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="#fff" opacity="{o}"/>' for x, y, r, o in
                    [(60, 92, 5, .8), (150, 44, 4, .6), (236, 78, 5, .7), (330, 40, 4, .6), (470, 196, 5, .7), (40, 236, 4, .6), (456, 300, 4, .5), (92, 318, 4, .5)])
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><linearGradient id="s" x2="0" y2="1"><stop stop-color="#17324a"/><stop offset="1" stop-color="#5b8fa3"/></linearGradient></defs>
<path d="M0 0h512v512H0z" fill="url(#s)"/>{stars}<circle cx="410" cy="100" r="50" fill="#f7e7c0"/>
<path d="M0 350q120-60 260-16t252-30v208H0z" fill="#2f586b"/>
<g transform="translate(256 256) scale({zoom}) translate(-256 -256)">{tile(112, 400, 118, -14, *BIRCH)}{tile(404, 396, 126, 13, *SUN)}{tile(256, 236, 272, -8, *RED, "#fff6e6", True)}</g>
<path d="M0 436q90-34 190-8t180-4 142 4v84H0z" fill="#e4f0f4"/><path d="M0 470q140-22 280 0t232-8v50H0z" fill="#c9dde4"/></svg>'''
favicon = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">{tile(32, 29, 58, 0, *RED, "#fff6e6", True)}</svg>'

open(f"{out}/favicon.svg", "w").write(favicon)
with sync_playwright() as p:
    page = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"]).new_page()
    for name, size, svg in [("icon-180", 180, scene(1)), ("icon-192", 192, scene(1)), ("icon-512", 512, scene(1)), ("maskable-512", 512, scene(.8)), ("favicon-32", 32, favicon)]:
        page.set_viewport_size({"width": size, "height": size})
        page.set_content(f"<style>*{{margin:0}}html,body{{background:transparent}}svg{{display:block;width:{size}px;height:{size}px}}</style>{svg}")
        page.screenshot(path=f"{out}/{name}.png", omit_background=True)

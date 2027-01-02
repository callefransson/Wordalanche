"""Draws the picture shown when the link is shared. Needs Chrome, Playwright and a Baloo 2 font file (npm: @fontsource/baloo-2).
Usage: python3 tools/make_share.py path/to/baloo-2-latin-800-normal.woff2"""
import base64, os, sys
from playwright.sync_api import sync_playwright
font = base64.b64encode(open(sys.argv[1], "rb").read()).decode()
out = os.path.join(os.path.dirname(__file__), "..", "public", "icons", "share.png")
F = {"r": ("#d6452f", "#8e2517", "#fff6e6"), "y": ("#f3b93a", "#b57a12", "#2a1a12"), "": ("#f6e8cd", "#c3a577", "#2a1a12")}
def tile(ch, k, turn=0, up=0, x=None, y=None, size=132):
    f, s, i = F[k]
    at = f"position:absolute;left:{x}px;top:{y}px;" if x is not None else ""
    return f'<b style="{at}width:{size}px;height:{size}px;line-height:{size*1.1}px;font-size:{size*.68}px;border-radius:{size*.2}px;background:{f};color:{i};box-shadow:0 {size*.1}px 0 {s};transform:translateY({up}px) rotate({turn}deg)">{ch}</b>'
top = "".join(tile(*t) for t in [("T","r",-9,-8),("U","",7,8),("M","",-4,-6),("B","y",11,6),("L","",-8,-8),("E","",6,6)])
low = "".join(tile(*t) for t in [("S",""),("P","y"),("E",""),("L",""),("L","r")])
pile = "".join(tile("", k, t, 0, x, y, 120) for k, t, x, y in [("",-4,-30,560),("y",5,100,572),("",3,232,566),("r",-6,362,574),("",4,494,564),("y",-3,626,572),("",6,758,566),("",-5,890,574),("r",4,1020,562),("",-4,1140,570)])
loose = tile("", "y", -22, 0, 62, 92, 62) + tile("", "", 26, 0, 1076, 76, 70) + tile("", "r", 18, 0, 1088, 330, 48) + tile("", "", -16, 0, 50, 350, 54)
html = f'''<style>@font-face{{font-family:B;src:url(data:font/woff2;base64,{font})}}*{{margin:0;box-sizing:border-box}}body{{width:1200px;height:630px;overflow:hidden;position:relative;font-family:B;background:linear-gradient(#17324a,#3f7f97)}}
b{{display:inline-block;text-align:center;font-weight:800}}div{{position:absolute;left:0;right:0;display:flex;justify-content:center;gap:12px}}</style>{loose}<div style="top:112px">{top}</div><div style="top:292px">{low}</div><p></p>{pile}'''
with sync_playwright() as p:
    g = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"]).new_page(viewport={"width": 1200, "height": 630})
    g.set_content(html); g.evaluate("document.fonts.ready"); g.wait_for_timeout(300); g.screenshot(path=out)

"""What a reviewer who only clicks the link gets, measured on the published page.

Opens the share link of the three-drink board on a cold browser at three screen widths, times the
load and the drawn board, prints the A3 sheet, edits the board with the network switched off, and
opens the link the page itself hands out to see the same board come back.
python3 -I walkthrough.py
"""
import json, os, subprocess, tempfile, time
from pathlib import Path
from playwright.sync_api import sync_playwright
import fitz

G = Path(__file__).resolve().parent
REPO = G / "sugar-board" if (G / "sugar-board").is_dir() else G.parent      # the copy inside the repo runs too
OUT = G.parent / "분석" / "결과_k10"
URL = os.environ.get("SUGAR_URL", "https://realcdh.github.io/sugar-board/")   # a local copy while the push is in flight

BOARD = {
    "school": "Delhi Public School Gurgaon",
    "better": "Water, plain milk, fresh fruit",
    "rows": [
        {"name": "Frooti", "sugar": 15.6, "amount": 200, "unit": "ml", "milk": 0, "checked": "photo"},
        {"name": "Pepsi", "sugar": 10.9, "amount": 200, "unit": "ml", "milk": 0, "checked": "photo"},
        {"name": "Sprite", "sugar": 9.8, "amount": 200, "unit": "ml", "milk": 0, "checked": "photo"},
    ],
}
# the link comes out of core.js itself, the file the tests cover
link = subprocess.run(["node", "-e", f'process.stdout.write(require("./core.js").boardLink({json.dumps(BOARD)}))'],
                      cwd=REPO, capture_output=True, text=True, check=True).stdout
assert link.startswith("#b="), link
WANT = ("31.2 g", "21.8 g", "19.6 g")

SCREENS = G / "screens" if (G / "screens").is_dir() else Path(tempfile.mkdtemp())
res = {"url": URL, "link_characters": len(URL + link), "typed_characters": 0, "presses_to_the_board": 0, "widths": {}}
with sync_playwright() as p:
    b = p.chromium.launch()
    for width in (360, 768, 1440):
        errs = []
        c = b.new_context(viewport={"width": width, "height": 900}, permissions=["clipboard-read", "clipboard-write"])
        f = c.new_page()
        f.on("pageerror", lambda e: errs.append(str(e)))
        t0 = time.monotonic()
        f.goto(URL + link, wait_until="load")
        loaded = time.monotonic() - t0
        f.wait_for_function("document.getElementById('board').textContent.includes('31.2 g')")
        drawn = time.monotonic() - t0
        board = f.locator("#board").text_content()
        assert all(x in board for x in WANT), (width, board)
        assert "○ open data, not checked" not in board, board
        assert "Delhi Public School Gurgaon" in board and "17" in board, board
        assert not f.locator("#fromlink").is_hidden(), "the page must say the board came from a link"
        rows = f.locator("#rows li").count()

        pdf = SCREENS / f"walkthrough_{width}.pdf"
        f.pdf(path=str(pdf), prefer_css_page_size=True, print_background=True)
        d = fitz.open(pdf)
        page = [round(v / 72 * 25.4) for v in d[0].rect[2:]]
        assert len(d) == 1 and page == [420, 297], (width, len(d), page)
        sheet = "\n".join(bl[4] for bl in d[0].get_text("blocks"))
        assert all(x in sheet for x in WANT), sheet

        # the network is cut off, and the page still finds a product and redraws the board
        c.set_offline(True)
        f.locator("#q").press_sequentially("Coca-Cola")
        f.locator("#hits button").first.click()
        f.click("#no")
        f.wait_for_function("document.getElementById('board').textContent.includes('26.5 g')")
        offline_rows = f.locator("#rows li").count()
        c.set_offline(False)

        # the link the page hands out brings the same board back in a browser that never saw it
        f.click("#share")
        out = f.input_value("#link")
        g = b.new_context(viewport={"width": width, "height": 900}).new_page()
        g.goto(out, wait_until="load")
        g.wait_for_function("document.getElementById('board').textContent.includes('26.5 g')")
        same = g.locator("#board").get_attribute("aria-label") == f.locator("#board").get_attribute("aria-label")

        assert not errs, errs
        res["widths"][width] = dict(load_seconds=round(loaded, 1), board_seconds=round(drawn, 1), rows=rows,
                                    a3_pages=len(d), a3_mm=page, offline_rows=offline_rows,
                                    shared_link_same_board=same)
        c.close()
    b.close()

print(json.dumps(res, indent=1))
if OUT.is_dir():
    (OUT / "walkthrough.json").write_text(json.dumps(res, indent=1))
(REPO / "checks" / "walkthrough.json").write_text(json.dumps(res, indent=1))

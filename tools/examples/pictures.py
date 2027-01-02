"""Draws docs/example-*.png from the workbooks in examples/. Cell values are read from the files.

Needs openpyxl, and playwright with chromium. Run from the repository root: python tools/examples/pictures.py
"""
import html
import pathlib

from openpyxl import load_workbook
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
EXAMPLES = [
    dict(file="gst-bills", ask="Check gst-bills.xlsx before I send it to my accountant.", color="#ff9a47", cell="D13", total="D19",
         rows=[11, 12, 13, 14, 15, 19], cols="CDFG", head="84,500 never added",
         text="This amount is stored as text, so the total skips it. The tax beside it is still right, which hides the gap.",
         code="Retype 84500 as a number", label="Taxable value, total", fixed=550600, note="84,500 too low before the fix"),
    dict(file="salary-sheet", ask="I pay salaries from salary-sheet.xlsx tomorrow. Is anything wrong in it?", color="#5cc6ff", cell="F12", total="H17",
         rows=[10, 11, 12, 13, 14, 17], cols="AEFH", head="Full pay for 21 days",
         text="The sheet gives Hari 21 paid days out of 31, but a full month is typed over the formula.",
         code="=C12/D12*E12", label="Net pay, total", fixed=266300, note="6,000 too high, if 21 days is right"),
    dict(file="stock-sheet", ask="Our stock value looks too high. Find out why in stock-sheet.xlsx.", color="#48d597", cell="F13", total="H17",
         rows=[11, 12, 13, 14, 15, 17], cols="AEFH", head="Returned, still counted",
         text="30 rolls went back to the supplier. Every other row takes returns off. This one does not.",
         code="=B13+C13-D13-E13", label="Stock value, total", fixed=222255, note="49,500 too high before the fix"),
]
CSS = """
*{box-sizing:border-box;margin:0}
body{width:960px;height:452px;background:#e6e9ee;font:400 16px/1.4 "IBM Plex Sans";color:#14213a;position:relative}
.disp{font-family:"Big Shoulders Display";font-weight:900;text-transform:uppercase;line-height:1}
#ask{position:absolute;left:24px;width:904px;top:20px;height:60px;background:#14213a;color:#fff;display:flex;align-items:center;gap:16px;padding:0 20px;box-shadow:7px 7px 0 var(--c);font:500 17px "IBM Plex Mono"}
#ask b{font:600 13px "IBM Plex Mono";letter-spacing:.12em;color:var(--c)}
table{position:absolute;left:24px;top:110px;width:548px;height:318px;border-collapse:collapse;background:#fbfcfe;outline:2px solid #14213a;table-layout:fixed}
td,th{border:1px solid #cfd5df;padding:0 10px;text-align:right;font:500 15px "IBM Plex Mono"}
th{background:#f1f3f7;color:#56617a;font-weight:600;font-size:14px;line-height:1.2}
td.l,th.l{text-align:left}td.l{font:400 16px "IBM Plex Sans"}
.n{width:40px;text-align:center;padding:0;background:#e6e9ee;color:#56617a}
tr.t td{font-weight:600;border-top:2px solid #14213a}
td.hit{background:#fbe3df;color:#a8231c;font-weight:600;outline:3px solid #c22f28;outline-offset:-2px}
td.sum{background:#fff3c9}
#note{position:absolute;left:600px;top:110px;width:328px;height:184px;background:#fbfcfe;border:2px solid #14213a;box-shadow:7px 7px 0 var(--c);padding:13px 15px}
#note h3{font-size:28px;margin-bottom:6px}#note p{color:#3a4661}
code{position:absolute;left:15px;bottom:13px;background:#dff0e4;font:600 15px "IBM Plex Mono";padding:4px 8px}
#sum{position:absolute;left:600px;top:314px;width:335px;height:114px;background:#14213a;color:#fff;padding:12px 17px}
#sum small{font:500 13.5px "IBM Plex Mono";color:#c3cbdb;display:block}
#sum div{font-size:38px;margin:5px 0 4px}#sum s{color:#9fabc2;font-size:28px;text-decoration:line-through 3px #ff6b5e;margin-right:12px}#sum em{font-style:normal;color:var(--c)}
"""


def lakh(v):
    """12345678 -> 1,23,45,678"""
    v = round(v)
    s, tail = str(v)[:-3], str(v)[-3:]
    parts = []
    while s:
        parts.insert(0, s[-2:])
        s = s[:-2]
    return ",".join(parts + [tail])


def show(v):
    if v is None:
        return ""
    if isinstance(v, (int, float)):
        return lakh(v)
    return html.escape(str(v))


def page_for(e):
    ws = load_workbook(ROOT / f"examples/{e['file']}.xlsx", data_only=True).active
    first = e["cols"][0]
    head = "".join(f'<th class="{"l" if c == first else ""}">{c}<br>{show(ws[f"{c}4"].value)}</th>' for c in e["cols"])
    body = ""
    for r in e["rows"]:
        cells = ""
        for c in e["cols"]:
            ref = f"{c}{r}"
            kind = "hit" if ref == e["cell"] else "sum" if ref == e["total"] else ""
            cells += f'<td class="{kind}{" l" if c == first else ""}">{show(ws[ref].value)}</td>'
        body += f'<tr class="{"t" if r == e["rows"][-1] else ""}"><td class="n">{r}</td>{cells}</tr>'
    return f"""<!doctype html><meta charset="utf-8"><base href="{ROOT.as_uri()}/"><link rel="stylesheet" href="fonts/fonts.css">
<style>{CSS}</style><body style="--c:{e['color']}"><div id="ask"><b>YOU</b>{html.escape(e['ask'])}</div>
<table><colgroup><col style="width:40px"><col style="width:168px"></colgroup><tr><th class="n"></th>{head}</tr>{body}</table>
<div id="note"><h3 class="disp">{e['head']}</h3><p>{e['text']}</p><code>{html.escape(e['code'])}</code></div>
<div id="sum"><small>{e['label']}</small><div class="disp"><s>{show(ws[e['total']].value)}</s><em>{lakh(e['fixed'])}</em></div><small>{e['note']}</small></div>"""


with sync_playwright() as p:
    page = p.chromium.launch().new_page(viewport={"width": 960, "height": 452}, device_scale_factor=2)
    for e in EXAMPLES:
        tmp = ROOT / "tools/examples/_page.html"
        tmp.write_text(page_for(e), encoding="utf-8")
        page.goto(tmp.as_uri())
        page.evaluate("document.fonts.ready")
        page.screenshot(path=ROOT / f"docs/example-{e['file']}.png")
        tmp.unlink()

"""Plays "Your own case" in a real browser: every case in the built-in sample, then a hostile file.

    pip install playwright && playwright install chromium
    python tests/owncase_play.py

Set CHROME=/path/to/chrome to use an installed browser, and SHOTS=folder to save screenshots.
Exits with code 1 if any check fails.
"""
import asyncio, base64, json, os, pathlib, sys
from playwright.async_api import async_playwright

PAGE = pathlib.Path(__file__).resolve().parent.parent / "index.html"
SHOTS = os.environ.get("SHOTS")
fails = []

# finding: the clue and the cause, worked out by hand from the sample
SAMPLE = {
    "D6": ("=B6*C6", "A typed number took the place of a formula"),
    "F5": ("G5", "The formula divides by zero or by an empty cell"),
    "B12": ("Row 11", "The range stops before the list does"),
    "B7": ("1,750", "The number in B7 is stored as text"),
    "D9": ("=B9*C9", "The formula in D9 does not follow its column"),
}
SECRET = "Zebra-4711"
IMG = "<img src=x onerror=window.hacked=1>"

# Stands in for the host page that keeps snapshots, and records everything the page tries to store or send.
SPY = """
window.snaps=[];window.stored=[];window.copied=[];
window.claude={hot:{data:null,snapshot:f=>window.snaps.push(JSON.stringify(f()))}};
const put=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){window.stored.push(k+'='+v);return put.call(this,k,v)};
Object.defineProperty(navigator,'clipboard',{value:{writeText:t=>{window.copied.push(t);return Promise.resolve()}}});
"""
HOSTILE = """([img,secret])=>{
  const ws=XLSX.utils.aoa_to_sheet([[secret+' item',img],[img,110],['b',125],['c',131],['d',142],['e',158],['f',163],[],[img+' total']]);
  ws.B9={t:'n',v:666,f:'SUM(B2:B6)'};ws['!ref']='A1:B9';
  const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'<b>'+secret+'<b>');
  return XLSX.write(wb,{type:'base64',bookType:'xlsx'})}"""

# The two kinds the sample does not hold, in one invented workbook with two sheets
OTHERS = """()=>{
  const a=XLSX.utils.aoa_to_sheet([['Item','Cost','Tax'],['a',110,11],['b',125,12],['c',131,13],['d',142,14],['e',158,15],['f',163,16],['Total']]);
  a.B8={t:'n',v:829,f:'SUM(B2:B7)'};a.C8={t:'n',v:70,f:'SUM(C3:C7)'};
  const b=XLSX.utils.aoa_to_sheet([['Part','Cost','Tax'],['North',100,11],[],[],['South',200,22],[],[],['West',300,33],[],['All']]);
  b.B10={t:'n',v:600,f:'B2+B5+B8'};b.C10={t:'n',v:55,f:'C5+C8'};
  const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,a,'Late');XLSX.utils.book_append_sheet(wb,b,'Parts');
  return XLSX.write(wb,{type:'base64',bookType:'xlsx'})}"""



async def until(pg, expression, timeout=30):
    """Waits until the expression is true in the page.

    Playwright's own wait_for_function runs its check with eval inside the page, which the page's
    content security policy forbids. evaluate() goes through the browser's debugger and is not affected.
    """
    for _ in range(int(timeout / 0.05)):
        if await pg.evaluate(expression):
            return
        await asyncio.sleep(0.05)
    raise TimeoutError("never became true: " + expression)


async def run(browser, width, height):
    ctx = await browser.new_context(viewport={"width": width, "height": height}, reduced_motion="reduce")
    ctx.set_default_timeout(5000)
    pg = await ctx.new_page()
    errors, requests, tag = [], [], f"[{width}px] "

    def check(label, got, want=True):
        ok = got == want
        print(("ok   " if ok else "FAIL ") + tag + label + ("" if ok else f": got {got!r}, wanted {want!r}"))
        if not ok:
            fails.append(tag + label)

    async def shot(name, sel=None):
        if SHOTS:
            if sel:
                await pg.locator(sel).first.scroll_into_view_if_needed()
            await pg.screenshot(path=f"{SHOTS}/{name}-{width}.png", full_page=sel is None)

    async def fits(where):
        check(where + ": no sideways page scroll", await pg.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth"), 0)

    def line(addr):
        return pg.locator("#s-results .sheetres li").filter(has=pg.locator(f".addr:text-is('{addr}')"))

    async def open_case(addr):
        await pg.click("#nav a[data-v='scanner']")
        await line(addr).locator("button[data-own=ask]").click()
        await line(addr).locator("button[data-own=yes]").click()
        await pg.wait_for_selector("#v-own-case:not([hidden])")

    async def flag(addr):
        await pg.click(f"#own-tbody button[data-a='{addr}']")
        await pg.click("#own-flagBtn")

    async def score():
        return await pg.inner_text("#own-score")

    async def choose(box, text):
        await pg.locator(f"#own-{box} button").filter(has_text=text).first.click()

    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.on("request", lambda r: requests.append(r.url))
    await pg.add_init_script(SPY)
    await pg.goto(PAGE.as_uri() + "#own-case")
    check("a reload with no case open goes to the scanner", await pg.is_visible("#v-scanner"))
    requests.clear()
    await pg.click("#s-sampleBtn")
    check("five findings offer a case", await pg.locator("button[data-own=ask]").count(), 5)
    await fits("scan list")

    # The question comes first, and "No" dismisses for this session only
    await line("D6").locator("button[data-own=ask]").click()
    gate = await line("D6").locator(".owngate").inner_text()
    check("asks before it opens", all(t.lower() in gate.lower() for t in ("Is this really a mistake?", "D6", "47000", "Every neighbour in this column", "Yes, open the case", "No, it is fine")))
    await fits("question")
    await shot("1-question", ".owngate:not([hidden])")
    await line("D6").locator("button[data-own=no]").click()
    check("'No' removes the button", await line("D6").locator("button[data-own=ask]").count(), 0)
    check("'No' lowers the count", await pg.inner_text(".chips .fix b"), "2")
    await pg.click("#s-sampleBtn")
    check("'No' lasts for the session", await line("D6").locator("button[data-own=undo]").count(), 1)
    await line("D6").locator("button[data-own=undo]").click()
    check("'Undo' brings it back", await line("D6").locator("button[data-own=ask]").count(), 1)

    # Every case in the sample, without a mistake
    for addr, (clue, cause) in SAMPLE.items():
        await open_case(addr)
        look = await pg.evaluate("""()=>{const v=document.getElementById('v-own-case'),t=document.getElementById('own-tbody');
          return {marks:t.querySelectorAll('.flag,.origin,.outrange,.inrange,.sel').length,ask:document.getElementById('own-ask').hidden,closed:document.getElementById('own-closed').hidden,
          note:document.getElementById('own-noteText').textContent,shown:v.innerText,rows:t.querySelectorAll('tr:not(.gapr)').length,cols:document.querySelectorAll('#own-thead th[scope]').length}}""")
        check(addr + " starts unmarked", (look["marks"], look["ask"], look["closed"]), (0, True, True))
        check(addr + " is not named before it is found", addr not in look["shown"] and "typed" not in look["note"])
        check(addr + " window is at most 12 by 6", look["rows"] <= 12 and look["cols"] <= 6)
        if addr == "B12":
            await shot("2-start")
        await flag(addr)
        await fits(addr + " step 2")
        if addr == "B12":
            await pg.click("#own-tbody button[data-a='B12']")
            check("tapping the total colours what it reads", await pg.locator("#own-tbody td.inrange").count(), 9)
            await shot("3-clue", "#own-ask")
        await pg.locator("#own-opts button").get_by_text(clue, exact=True).click()
        if addr == "B12":
            await shot("4-cause", "#own-verdict")
        await choose("choices", cause)
        await pg.wait_for_selector("#own-closed:not([hidden])")
        check(addr + " perfect run", await pg.inner_text("#own-finalScore"), "100")
        await fits(addr + " closed")
        if addr == "B12":
            check("B12 repaired formula", await pg.inner_text(".owncode"), "=SUM(B2:B11)")
            check("the evidence tag names the mistake", await pg.inner_text("#own-tagError"), "Range stops early")
            async with pg.expect_download() as got:
                await pg.click("#own-cardBtn")
            saved = await got.value
            png = pathlib.Path(await saved.path()).read_bytes()
            check("card is a 1200 by 630 PNG", (png[:4], int.from_bytes(png[16:20], "big"), int.from_bytes(png[20:24], "big")), (b"\x89PNG", 1200, 630))
            check("card file name says nothing about the file", saved.suggested_filename, "excel-crime-lab-case-closed.png")
            if SHOTS:
                pathlib.Path(f"{SHOTS}/7-card-{width}.png").write_bytes(png)
            await shot("5-closed", "#own-closed")
            await shot("6-whole-case")

    # Scoring as in js/engine.js: miss 5, hint 15, wrong clue 5, wrong cause 10, never below 10
    await open_case("B12")
    await flag("C5")
    check("a wrong flag costs 5", await score(), "95")
    await flag("D6")
    check("another finding costs nothing", await score(), "95")
    await flag("A3")
    check("a label costs nothing", await score(), "95")
    await pg.click("#own-hintBtn")
    check("a hint costs 15", await score(), "80")
    await flag("B12")
    await choose("opts", "Row 10")
    check("a wrong clue costs 5", await score(), "75")
    await choose("opts", "Row 11")
    await choose("choices", "A typed number replaced")
    check("a wrong cause costs 10", await score(), "65")
    check("a wrong cause is switched off", await pg.locator("#own-choices button[disabled]").count(), 1)
    await choose("choices", "The range stops before")
    check("rank follows the score", (await pg.inner_text("#own-rankName")).lower(), "field analyst")
    await pg.click("#own-copyBtn")
    await pg.click("#own-againBtn")
    check("play again starts over", (await score(), await pg.is_hidden("#own-closed")), ("100", True))
    for _ in range(9):
        await pg.click("#own-hintBtn")
    check("the score stops at 10", await score(), "10")

    # Keyboard only: open, move, flag, answer, name the cause
    await pg.click("#nav a[data-v='scanner']")
    await pg.wait_for_selector("#v-scanner:not([hidden])")   # a hidden button cannot take focus
    active = "document.activeElement.id||document.activeElement.dataset.a||document.activeElement.dataset.own"
    await line("B12").locator("button[data-own=ask]").focus()
    await pg.keyboard.press("Enter")
    check("keys: the question takes focus", await pg.evaluate(active), "yes")
    await pg.keyboard.press("Enter")
    await until(pg, "document.activeElement.id==='own-title'")
    check("keys: the sheet is one Tab stop", await pg.locator("#own-tbody button[tabindex='0']").count(), 1)
    await pg.locator("#own-tbody button[tabindex='0']").focus()
    for key in ["ArrowLeft", "ArrowUp"] + ["ArrowDown"] * 11 + ["End", "Home", "ArrowRight"]:
        await pg.keyboard.press(key)
    check("keys: arrows reach the cell and stop at the edges", await pg.evaluate(active), "B12")
    await pg.keyboard.press("Enter")
    check("keys: focus stays on the inspected cell", await pg.evaluate(active), "B12")
    await pg.focus("#own-flagBtn")
    await pg.keyboard.press("Enter")
    check("keys: focus goes to the question", await pg.evaluate(active), "own-askHead")
    wrong = pg.locator("#own-opts button").get_by_text("Row 10", exact=True)
    await wrong.focus()
    await pg.keyboard.press("Enter")
    check("keys: focus survives a wrong answer", await pg.evaluate("document.activeElement.closest('#own-opts')!==null"))
    await pg.locator("#own-opts button").get_by_text("Row 11", exact=True).focus()
    await pg.keyboard.press("Enter")
    check("keys: focus goes to the verdict", await pg.evaluate(active), "own-verdictHead")
    await pg.locator("#own-choices button").filter(has_text="The range stops before").first.focus()
    await pg.keyboard.press("Enter")
    await until(pg, "document.activeElement.id==='own-cc'")
    check("keys: solved without a mouse", await pg.inner_text("#own-finalScore"), "95")

    # The card is given the kind, the score and the rank, and draws no other words
    drawn = await pg.evaluate("""async()=>{const p=CanvasRenderingContext2D.prototype,o=p.fillText,t=[];p.fillText=function(s,...a){t.push(s);return o.call(this,s,...a)};
      document.querySelector('#own-againBtn').click();
      const tap=q=>document.querySelector(q).click(),by=(box,s)=>[...document.querySelectorAll(box+' button')].find(b=>b.textContent.startsWith(s)).click();
      tap("#own-tbody button[data-a='B12']");tap('#own-flagBtn');by('#own-opts','Row 11');by('#own-choices','The range stops before');
      await new Promise(r=>setTimeout(r,300));p.fillText=o;return [...new Set(t)].sort()}""")
    check("every word on the card", drawn, sorted(["XL", "CRIME LAB", "THE MISTAKE I FOUND", "RANGE", "STOPS EARLY", "CASE CLOSED", "100", "OF 100", "CHIEF EXAMINER", "rahulgxc-bot.github.io/excel-crime-lab"]))

    # The other two kinds, through the real file picker
    data = base64.b64decode(await pg.evaluate(OTHERS))
    await pg.click("#nav a[data-v='scanner']")
    await pg.set_input_files("#s-file", {"name": "others.xlsx", "mimeType": "application/octet-stream", "buffer": data})
    await until(pg, "document.querySelector('#s-results h2').textContent==='others.xlsx'")
    for addr, clue, cause, code in (("C8", "Row 2", "The range starts one row too low", "=SUM(C2:C7)"), ("C10", "Row 2", "The total leaves out one of its parts", "=C2+C5+C8")):
        await open_case(addr)
        await flag(addr)
        await pg.locator("#own-opts button").get_by_text(clue, exact=True).click()
        await choose("choices", cause)
        check(addr + " perfect run", await pg.inner_text("#own-finalScore"), "100")
        check(addr + " repaired formula", await pg.inner_text(".owncode"), code)
        await fits(addr + " closed")

    # A hostile file, through the real file picker
    data = base64.b64decode(await pg.evaluate(HOSTILE, [IMG, SECRET]))
    await pg.click("#nav a[data-v='scanner']")
    await pg.set_input_files("#s-file", {"name": f"{SECRET}{IMG}.xlsx".replace("/", ""), "mimeType": "application/octet-stream", "buffer": data})
    await until(pg, "document.querySelector('#s-results h2').textContent.includes('Zebra')")
    await open_case("B9")
    await flag("B9")
    await pg.locator("#own-opts button").get_by_text("Row 7", exact=True).click()
    await choose("choices", "The range stops before")
    await pg.click("#own-copyBtn")
    check("hostile text makes no elements", await pg.evaluate("document.querySelectorAll('#v-own-case img,#s-results img,#v-own-case .ownname b').length"), 0)
    check("hostile text does not run", await pg.evaluate("window.hacked===undefined"))
    check("hostile text is shown as text", IMG in await pg.inner_text("#own-tbody"))
    await fits("hostile file")

    # Nothing from the file may be kept or sent
    await pg.click("#nav a[data-v='case-06']")
    await pg.click("#c6-tbody button[data-i='3']")           # an old case takes a snapshot of every registered module
    kept = await pg.evaluate("({snaps:window.snaps,stored:window.stored,copied:window.copied,ls:{...localStorage},mods:Object.keys(XL.mods)})")
    dump = json.dumps(kept)
    check("snapshots were really taken", len(kept["snaps"]) > 0)
    check("the case is not a registered module", [m for m in kept["mods"] if "own" in m], [])
    check("nothing from the files is kept", [t for t in (SECRET, "onerror", "Sales Q3", "Islands", "Highlands", "=SUM", "B12", "47000") if t in dump], [])
    check("no score is saved for an own case", [k for k in kept["ls"] if "own" in k], [])
    scanner = " https://rahulgxc-bot.github.io/excel-crime-lab/#scanner"
    check("the copied result shares only kind, score, rank and the public scanner", kept["copied"], [
        "Excel Crime Lab, a case from my own sheet: Range stops early. Solved with 65/100. Rank: Field analyst." + scanner,
        "Excel Crime Lab, a case from my own sheet: Range stops early. Solved with 100/100. Rank: Chief examiner." + scanner])
    check("no network request after loading", [u for u in requests if not u.startswith("file:")], [])
    check("no script errors", errors, [])
    await ctx.close()


async def main():
    async with async_playwright() as p:
        kw = {"executable_path": os.environ["CHROME"], "args": ["--no-sandbox"]} if os.environ.get("CHROME") else {}
        browser = await p.chromium.launch(**kw)
        await asyncio.gather(*(run(browser, *s) for s in ((1440, 900), (375, 780))))
        await browser.close()


asyncio.run(main())
print("\n%d failed" % len(fails) if fails else "\nall checks passed")
sys.exit(1 if fails else 0)

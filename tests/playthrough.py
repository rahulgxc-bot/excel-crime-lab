"""Plays every case to the end in a real browser and runs the scanner on its sample.

    pip install playwright && playwright install chromium
    python tests/playthrough.py

Set CHROME=/path/to/chrome to use an installed browser instead of Playwright's own.
Exits with code 1 if any check fails.
"""
import asyncio, os, pathlib, sys
from playwright.async_api import async_playwright

PAGE = pathlib.Path(__file__).resolve().parent.parent / "index.html"
fails = []


def check(label, got, want):
    ok = got == want
    print(("ok   " if ok else "FAIL ") + label + ("" if ok else f": got {got!r}, wanted {want!r}"))
    if not ok:
        fails.append(label)


async def solved(pg, key):
    await pg.wait_for_selector(f"#{key}closed:not([hidden])")
    return await pg.inner_text(f"#{key}finalScore")


async def run(width, height):
    async with async_playwright() as p:
        kw = {"executable_path": os.environ["CHROME"], "args": ["--no-sandbox"]} if os.environ.get("CHROME") else {}
        browser = await p.chromium.launch(**kw)
        pg = await browser.new_page(viewport={"width": width, "height": height})
        errors = []
        pg.on("pageerror", lambda e: errors.append(str(e)))
        await pg.goto(PAGE.as_uri())
        tag = f"[{width}px] "

        async def open_case(n):
            await pg.click(f"#nav a[data-v='case-{n}']")
            await pg.wait_for_selector(f"#v-case-{n}:not([hidden])")

        async def check_error_tag(n, visible):
            label = pg.locator(f"#v-case-{n} .tagcard dt:text-is('Error')")
            detail = label.locator("xpath=following-sibling::dd[1]")
            check(tag + f"case {n} error visibility", (await label.is_visible(), await detail.is_visible()),
                  (visible, visible))

        async def next_case(n):
            await pg.click(".view:not([hidden]) .closed a:text-is('Next case')")
            await pg.wait_for_selector(f"#v-case-{n}:not([hidden])")

        # Case 01: flag a bad bid, flag the first bad bid, name the cause
        await pg.click("#nav a[data-v='case-01']")
        for cell in ("D12", "D8"):
            await pg.click(f"td[data-a='{cell}'] button")
            await pg.click("#flagBtn")
        await pg.click("#choices button[data-id='shift']")
        check(tag + "case 01 perfect run", await solved(pg, ""), "100")

        # Case 02: flag the short file, flag the last row, name the cause
        await next_case("02")
        await pg.click("#b-files button[data-i='3']")
        await pg.click("#b-flagBtn")
        await pg.fill("#b-goRow", "70000")
        await pg.click("#b-goForm button")
        check(tag + "case 02 refuses row 70,000", "does not exist" in await pg.inner_text("#b-noteText"), True)
        await pg.click("#b-lastBtn")
        await pg.click("#b-flagBtn")
        await pg.click("#b-choices button[data-id='limit']")
        check(tag + "case 02 perfect run", await solved(pg, "b-"), "100")

        # Case 03: find the gap, unhide, count, name the cause
        await next_case("03")
        check(tag + "case 03 starts with 14 rows", await pg.locator("#c3-tbody tr[data-r]").count(), 14)
        await pg.click("#c3-tbody tr[data-r='5'] button")
        await pg.click("#c3-flagBtn")
        await pg.click("#c3-unhideBtn")
        check(tag + "case 03 shows 22 rows after unhide", await pg.locator("#c3-tbody tr[data-r]").count(), 22)
        await pg.click("#c3-nums button[data-n='14']")
        await pg.click("#c3-choices button[data-id='hid']")
        check(tag + "case 03 perfect run", await solved(pg, "c3-"), "100")

        # Case 04: flag the short average, flag where it should end, name the cause
        await next_case("04")
        await check_error_tag("04", False)
        await pg.click("#c4-tbody button[data-c='D'][data-r='22']")
        check(tag + "case 04 formula bar", await pg.inner_text("#c4-fval"), "=AVERAGE(D2:D16)")
        await pg.click("#c4-flagBtn")
        await pg.click("#c4-tbody button[data-c='D'][data-r='21']")
        await pg.click("#c4-flagBtn")
        await pg.click("#c4-choices button[data-id='range']")
        check(tag + "case 04 perfect run", await solved(pg, "c4-"), "100")
        await check_error_tag("04", True)

        # Case 05: hand check, wrong token, the fix
        await next_case("05")
        await check_error_tag("05", False)
        check(tag + "case 05 broken D2", await pg.inner_text("#c5-tbody tr:first-child td:last-child"), "0.20")
        await pg.click("#c5-nums button[data-n='0.40']")
        await pg.click("#c5-tokens button[data-id='bot']")
        await pg.click("#c5-choices button[data-id='avg']")
        check(tag + "case 05 perfect run", await solved(pg, "c5-"), "100")
        await check_error_tag("05", True)
        check(tag + "case 05 repaired D2", await pg.inner_text("#c5-tbody tr:first-child td:last-child"), "0.40")

        # Case 06: flag the line, size of the error, name the cause
        await next_case("06")
        await check_error_tag("06", False)
        check(tag + "case 06 broken total", await pg.inner_text("#c6-tbody tr:last-child td:last-child"), "2,600")
        await pg.click("#c6-tbody button[data-i='3']")
        await pg.click("#c6-flagBtn")
        await pg.click("#c6-nums button[data-n='2600']")
        await pg.click("#c6-choices button[data-id='sign']")
        check(tag + "case 06 perfect run", await solved(pg, "c6-"), "100")
        await check_error_tag("06", True)
        check(tag + "case 06 repaired total", await pg.inner_text("#c6-tbody tr:last-child td:last-child"), "0")

        # Case 07: two totals in the real sheet, in either order, then the cause
        await next_case("07")
        await check_error_tag("07", False)
        check(tag + "case 07 broken total", await pg.inner_text("#c7-tbody tr:last-child td:nth-child(3)"), "929,340,066")
        for cell in ("R44", "L24"):
            await pg.click(f"#c7-tbody button[data-k='{cell}']")
            await pg.click("#c7-flagBtn")
        await pg.click("#c7-choices button[data-id='cover']")
        check(tag + "case 07 perfect run", await solved(pg, "c7-"), "100")
        await pg.evaluate("""() => {
            window.copied = [];
            Object.defineProperty(navigator, 'clipboard', {
                value: {writeText: async text => window.copied.push(text)}
            });
        }""")
        for index, key in enumerate(["", "b-", "c3-", "c4-", "c5-", "c6-", "c7-"], 1):
            await open_case(f"{index:02}")
            await pg.click(f"#{key}copyBtn")
            result = await pg.evaluate("window.copied.at(-1)")
            url = f"https://rahulgxc-bot.github.io/excel-crime-lab/#case-{index:02}"
            check(tag + f"case {index} result links to its case", result.endswith(" " + url), True)
        await check_error_tag("07", True)
        check(tag + "case 07 repaired total", await pg.inner_text("#c7-tbody tr:last-child td:nth-child(3)"), "989,784,770")

        # Scanner: the sample holds six planted findings
        await pg.click("#c7-closed a:text-is('Scan your sheet')")
        await pg.wait_for_selector("#v-scanner:not([hidden])")
        await pg.click("#s-sampleBtn")
        found = await pg.evaluate("[...document.querySelectorAll('#s-results .sheetres li')].map(l=>l.querySelector('.addr').textContent+' '+l.querySelector('strong').textContent)")
        for want in ("D6 Typed number among formulas", "F5 Error value", "B12 Range stops early", "B7 Number stored as text", "D9 Formula differs from its neighbours"):
            check(tag + "scanner finds " + want, want in found, True)
        check(tag + "scanner finding count", len(found), 6)

        # On a long sheet the buttons and the lab's answer must stay in sight
        for n, cell, bar in (("04", "#c4-tbody button[data-c='D'][data-r='22']", "c4"), ("07", "#c7-tbody button[data-k='R44']", "c7")):
            await pg.click(f"#nav a[data-v='case-{n}']")
            await pg.click(f"#{bar}-againBtn")
            await check_error_tag(n, False)
            await pg.click(cell)
            box = await pg.evaluate("k=>['flagBtn','note'].map(i=>{const r=document.getElementById(k+'-'+i).getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight})", bar)
            check(tag + f"case {n} flag button and note stay in sight", box, [True, True])

        overflow = await pg.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth")
        check(tag + "no sideways page scroll", overflow, 0)
        check(tag + "no script errors", errors, [])
        await browser.close()


async def slow_reader():
    """The cases must not wait for the scanner's large library, and an early click on the sample must still work."""
    async with async_playwright() as p:
        kw = {"executable_path": os.environ["CHROME"], "args": ["--no-sandbox"]} if os.environ.get("CHROME") else {}
        browser = await p.chromium.launch(**kw)
        for fails_to_load in (False, True):
            pg = await browser.new_page()
            go = asyncio.Event()

            async def hold(route):
                await go.wait()
                await (route.abort() if fails_to_load else route.continue_())

            await pg.route("**/xlsx.full.min.js", hold)
            await pg.goto(PAGE.as_uri(), wait_until="commit")
            await pg.wait_for_selector("td[data-a='D8'] button")
            check("reader still loading: case 01 is playable", await pg.evaluate("typeof window.XLSX"), "undefined")
            await pg.click("#nav a[data-v='scanner']")
            await pg.click("#s-sampleBtn")
            check("reader still loading: says so", "Loading" in await pg.inner_text("#s-status"), True)
            go.set()
            if fails_to_load:
                await pg.wait_for_selector("#s-status[data-k='bad']")
                await pg.click("#s-sampleBtn")
                check("reader failed: says so", "did not load" in await pg.inner_text("#s-status"), True)
            else:
                await pg.wait_for_selector("#s-results .sheetres li")
                check("reader arrives: the early click still works", await pg.locator("#s-results .sheetres li").count(), 6)
            await pg.close()
        await browser.close()


asyncio.run(slow_reader())
for size in ((1440, 900), (375, 780)):
    asyncio.run(run(*size))
print("\n%d failed" % len(fails) if fails else "\nall checks passed")
sys.exit(1 if fails else 0)

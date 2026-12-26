"""Records "Your own case" from the built-in sample, by driving the real page.

    python tools/gif/owncase.py gif   > docs/own-case.gif
    python tools/gif/owncase.py short > own-case-short.mp4   (1080 x 1920, captions, no sound)

Needs playwright and ffmpeg. Set CHROME=/path/to/chrome to use an installed browser.
"""
import asyncio, os, pathlib, subprocess, sys, tempfile
from playwright.async_api import async_playwright

KIND = sys.argv[1] if len(sys.argv) > 1 else "gif"
SHORT = KIND == "short"
PAGE = pathlib.Path(__file__).resolve().parents[2] / "index.html"
SETUP = """short=>{
  const st=document.createElement('style');st.textContent=`#rec-dot{position:fixed;z-index:99;width:26px;height:26px;margin:-13px;border-radius:50%;background:rgba(194,48,42,.35);border:2.5px solid #c2302a;pointer-events:none;left:50%;top:60%}
   #rec-dot.on{background:rgba(194,48,42,.85)}:focus{outline:none!important}
   #rec-cap{position:fixed;z-index:98;left:0;right:0;top:0;height:128px;background:#14213a;color:#f8fafb;display:flex;flex-direction:column;justify-content:center;padding:10px 18px 0;font:800 30px/1.05 "Big Shoulders Display";text-transform:uppercase;letter-spacing:.01em;border-bottom:5px solid #f2c230}
   #rec-cap small{font:500 11px/1 "IBM Plex Mono";text-transform:none;letter-spacing:0;color:#a9b7cc;margin-top:9px}`;document.head.append(st);
  const d=document.createElement('div');d.id='rec-dot';document.body.append(d);
  if(short){const c=document.createElement('div');c.id='rec-cap';document.body.append(c);document.body.style.paddingTop='128px'}
}"""


async def main(tmp):
    frames = []
    async with async_playwright() as p:
        kw = {"executable_path": os.environ["CHROME"], "args": ["--no-sandbox"]} if os.environ.get("CHROME") else {}
        browser = await p.chromium.launch(**kw)
        w, h = (360, 640) if SHORT else (1180, 800)
        ctx = await browser.new_context(viewport={"width": w, "height": h}, device_scale_factor=3 if SHORT else 1, reduced_motion="reduce", color_scheme="light")
        pg = await ctx.new_page()
        await pg.goto(PAGE.as_uri() + "#scanner")
        await pg.evaluate(SETUP, SHORT)
        at = [w / 2, h * .6]

        async def hold(sec):
            f = f"{tmp}/{len(frames):04d}.jpg"
            await pg.screenshot(path=f, type="jpeg", quality=93)
            frames.append((f, sec))

        async def cap(text):
            if SHORT:
                await pg.evaluate("t=>{document.getElementById('rec-cap').innerHTML=t+'<small>'+(t[0]==='F'?'rahulgxc-bot.github.io/excel-crime-lab':'Sample data. Real app.')+'</small>'}", text)

        async def scroll(sel, top):
            a, b = await pg.evaluate("([s,t])=>{const e=document.querySelector(s);return [scrollY,Math.max(0,Math.min(scrollY+e.getBoundingClientRect().top-t,document.documentElement.scrollHeight-innerHeight))]}", [sel, top])
            for i in range(1, 9):
                k = 1 - (1 - i / 8) ** 3
                await pg.evaluate("y=>scrollTo({top:y,behavior:'instant'})", a + (b - a) * k)
                await hold(1 / 18)

        async def tap(loc, after=.3):
            box = await loc.bounding_box()
            x, y = box["x"] + box["width"] * .6, box["y"] + box["height"] / 2
            x0, y0 = at
            for i in range(1, 8):
                k = i / 7
                k = k * k * (3 - 2 * k)
                at[:] = [x0 + (x - x0) * k, y0 + (y - y0) * k]
                await pg.evaluate("([x,y])=>{const d=document.getElementById('rec-dot').style;d.left=x+'px';d.top=y+'px'}", at)
                await hold(1 / 18)
            await pg.evaluate("document.getElementById('rec-dot').className='on'")
            await hold(.12)
            await loc.click()
            await pg.evaluate("document.getElementById('rec-dot').className=''")
            await hold(after)

        top = 140 if SHORT else 20
        line = pg.locator("#s-results .sheetres li").filter(has=pg.locator(".addr:text-is('B12')"))
        await cap("Your Excel total can be wrong. Quietly.")
        await scroll("#s-sampleBtn", h * .6)
        await hold(1.6)
        await tap(pg.locator("#s-sampleBtn"))
        await cap("The scanner lists suspicious cells")
        await scroll("#s-results", top)
        await hold(1.5)
        await pg.evaluate("[...document.querySelectorAll('#s-results .sheetres li')].find(l=>l.querySelector('.addr').textContent==='B12').id='rec-b12'")
        await scroll("#rec-b12", top + 10)
        await cap("Open one as a detective case")
        await tap(line.locator("button[data-own=ask]"), .9)
        await tap(line.locator("button[data-own=yes]"), .2)
        await cap("Which cell is wrong?")
        await scroll(".exhibit:has(#own-exh)", top)
        await hold(2.0)
        await tap(pg.locator("#own-tbody button[data-a='B12']"), 1.3)
        await tap(pg.locator("#own-flagBtn"), .3)
        await cap("The total stops at row 10. What did it miss?")
        await scroll("#own-tbody" if SHORT else "#own-ask", top if SHORT else h * .55)
        await hold(1.4)
        if SHORT:
            await scroll("#own-ask", top + 6)
            await hold(.8)
        await tap(pg.locator("#own-opts button").get_by_text("Row 11", exact=True), .3)
        await cap("Now name the cause")
        await scroll("#own-verdict", top + 6 if SHORT else h * .5)
        await hold(.8)
        await tap(pg.locator("#own-choices button").filter(has_text="The range stops before").first, .1)
        await pg.wait_for_timeout(1500)
        await cap("One missing row. 415 units left out.")
        await scroll("#own-closed", top - 6)
        await hold(1.3)
        await pg.evaluate("document.getElementById('rec-dot').style.display='none'")
        if SHORT:
            await scroll("#own-closed .file", top + 14)
            await hold(2.2)
            await cap("Free. In your browser. Nothing uploaded.")
            await scroll(".owncard", top + 40)
        await hold(3.2)
        await browser.close()
    listing = f"{tmp}/list.txt"
    pathlib.Path(listing).write_text("".join(f"file '{f}'\nduration {d:.4f}\n" for f, d in frames) + f"file '{frames[-1][0]}'\n")
    src = ["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", listing]
    out = f"{tmp}/out." + ("mp4" if SHORT else "gif")
    if SHORT:
        subprocess.run(src + ["-vf", "fps=30,format=yuv420p", "-c:v", "libx264", "-crf", "18", "-movflags", "+faststart", out], check=True)
    else:
        subprocess.run(src + ["-vf", "fps=12,scale=826:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle", out], check=True)
    sys.stdout.buffer.write(pathlib.Path(out).read_bytes())


with tempfile.TemporaryDirectory() as t:
    asyncio.run(main(t))

"""Films tools/gif/skill.html into docs/skill.gif. Needs playwright with chromium, and ffmpeg."""
import os, subprocess, tempfile
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
FPS = 12
with tempfile.TemporaryDirectory() as tmp, sync_playwright() as p:
    page = p.chromium.launch().new_page(viewport={"width": 960, "height": 600})
    page.goto("file://" + os.path.join(ROOT, "tools/gif/skill.html"))
    page.evaluate("document.fonts.ready")
    total = int(page.evaluate("LEN") * FPS)
    for i in range(total):
        page.evaluate("t => draw(t)", i / FPS)
        page.screenshot(path=f"{tmp}/{i:04d}.png")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(FPS), "-i", f"{tmp}/%04d.png", "-filter_complex",
                    "split[a][b];[a]palettegen=max_colors=96:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle",
                    os.path.join(ROOT, "docs/skill.gif")], check=True)

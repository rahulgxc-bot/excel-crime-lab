# Contributing

Thank you for helping. Small changes are welcome, and you do not need to ask before you start one.

## Run it

There is nothing to install or build. Open `index.html` in a browser.

## Good first things to do

- **Suggest a real spreadsheet disaster.** Open an issue with what happened, when, and at least two sources we can link. News reports, court papers, official statements and research papers are all good.
- **Report a false alarm.** If the scanner flags a cell that is fine, or misses one that is wrong, send the smallest made-up sheet that shows it. Please never attach a real company file.
- **Fix something confusing.** Say which case, which step, and which device and browser.

## Add or change a case

Open an issue with the event and its sources first, so two people do not build the same case. What a case needs is listed in the README under [Add a case](README.md#add-a-case).

## Before you open a pull request

Run the checks. The first three need Node.js 18 or later.

```bash
node tests/scanner.test.js
node tests/owncase.test.js
node tests/skill.test.js
```

The last two play the game in a real browser:

```bash
pip install playwright && playwright install chromium
python tests/playthrough.py
python tests/owncase_play.py
```

- If you change `js/scan-core.js`, run `tools/build-skill.sh` so the Claude skill gets the same scanner.
- Add a test when you change what the scanner finds.
- Keep it plain HTML, CSS and JavaScript, with no analytics and no network requests after the page has loaded.
- Say in the pull request if you used an AI tool, and check its work yourself first.

By contributing you agree that your work is released under the [MIT licence](LICENSE).

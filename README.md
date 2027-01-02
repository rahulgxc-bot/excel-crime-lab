<p align="center">
  <img src="docs/social.png" alt="Excel Crime Lab. Case 01: The $24 million paste" width="100%">
</p>

<h1 align="center">Excel Crime Lab</h1>

<p align="center">
  <b>Real spreadsheet disasters. You find the cell.</b><br>
  Seven playable cases. Six are built on documented events, one is a real Enron spreadsheet. Plus a scanner that turns a mistake in your own file into the next case.
</p>

<p align="center">
  <a href="https://rahulgxc-bot.github.io/excel-crime-lab/"><b>▶ Play it in your browser</b></a>
  &nbsp;·&nbsp; no install &nbsp;·&nbsp; no sign-up &nbsp;·&nbsp; nothing uploaded<br>
  <a href="#let-claude-check-your-sheet"><b>🔎 Let Claude check your sheet</b></a> &nbsp;·&nbsp; one-line install
</p>

<p align="center">
  <img src="docs/play.gif" alt="Playing Case 01: flag a bad bid, find where the damage starts, name the cause" width="826">
</p>

## What this is

A company loses $24 million because a column was pasted one row too low. A health agency drops 15,841 test results because a sheet ran out of rows. A bank's risk model reports half the real risk because of one plus sign.

All of these happened. In each case the spreadsheet looked fine.

Excel Crime Lab turns them into short detective puzzles. You get the evidence, a few lab tools and three questions: what is wrong, where does it start, and why. Each case takes about three minutes and ends with what really happened, why nobody noticed, and the check that would have caught it.

## The case files

<p align="center"><img src="docs/cases.png" alt="The seven case files" width="100%"></p>

| | Case | The real event | What you do |
|---|---|---|---|
| 01 | **The $24 million paste** | TransAlta, 2003. A cut-and-paste step misaligned rows in a bid sheet. | Compare each bid with its own row and find where the column slipped. |
| 02 | **The 65,536th row** | Public Health England, 2020. Results were loaded into old .xls sheets that could not hold them all. | Check five lab files against their row counts and walk to the end of the sheet. |
| 03 | **Rows nobody could see** | Barclays and Lehman Brothers, 2008. Hidden rows reappeared when a list was converted to PDF. | Spot the jump in the row numbers and unhide what was there all along. |
| 04 | **Five countries missing** | Reinhart and Rogoff, 2010. An average left out 5 of 20 countries. | Trace three averages and stretch the short one to the last row. |
| 05 | **Divide by the sum** | JPMorgan, 2012. A risk model divided by a sum where an average was meant. | Work one row by hand, then tap the broken part of the formula. |
| 06 | **One minus sign** | Fidelity Magellan, 1994. A loss was copied into a sheet as a gain. | Compare a ledger with its typed copy, sign by sign. |
| 07 | **The $60 million gap** | Enron, 2002. A pipeline cost estimate with two totals that leave something out. | Search the real sheet, not a reconstruction, and trace what each total adds. |

Every case links to its sources on the page where you solve it.

<p align="center">
  <img src="docs/exhibit04.png" alt="Case 04: the traced range stops five rows early" width="49%">
  <img src="docs/exhibit02.png" alt="Case 02: the end of an .xls sheet" width="49%">
</p>

## Scan your own sheet

The same mistakes are still being made. The scanner reads an Excel, OpenDocument or CSV file inside your browser tab and lists the cells that deserve a second look.

<p align="center"><img src="docs/scanner.png" alt="Scanner results for the sample workbook" width="100%"></p>

It looks for:

1. A typed number sitting in a column of formulas
2. A formula that does not match its neighbours
3. A SUM or AVERAGE whose range stops before the data does
4. A total that skips a part the total beside it includes
5. Numbers stored as text, which totals skip
6. A saved result that its own cells no longer add up to
7. Error values such as `#REF!` and `#DIV/0!`
8. A sheet that ends exactly on the row limit
9. Hidden rows, columns and sheets
10. The same number twice in a row where values rarely repeat

**With the web page, your file never leaves your computer.** There is no server. The page has no analytics and makes no network requests after it loads.

## Your own case

After a scan, press **Open as a case** beside a finding. A small window of your own sheet becomes a detective case: find the cell, work out the clue, name the cause.

<p align="center"><img src="docs/own-case.gif" alt="A total that stops one row early, played as a case: open the finding, flag B12, spot row 11, name the cause, and get the repaired formula" width="826"></p>

<p align="center"><sub>Recorded from the built-in sample, which is invented. Press "Try a broken sample" to play it.</sub></p>

- **You decide first.** The lab asks "Is this really a mistake?" before it opens a case. You know the sheet, the scanner does not.
- **The clues come from your cells.** If the lab cannot make a fair question from a finding, it does not offer a case.
- **It ends with the repair.** You get what is wrong, why it is easy to miss and a check that catches it. A corrected formula appears only when the sheet settles it.
- **A card to share.** It shows the type of mistake, your score and your rank. Nothing from your sheet is on it.
- **Nothing is kept.** The case lives in the open tab. Reload the page and it is gone.

Seven kinds of finding can become a case: a typed number among formulas, a formula that differs from its neighbours, a range that stops early or starts late, a total that skips a part, a number stored as text, and an error value.

It suits a team that wants to learn from a sheet it already knows. Everything also works from the keyboard: arrow keys move through the sheet and Enter inspects a cell.

## Let Claude check your sheet

The same scanner is also a Claude skill. Claude runs it, opens the cells around each finding, throws out the false alarms and tells you what the mistake does to your total.

```bash
claude plugin install excel-crime-lab --marketplace rahulgxc-bot/excel-crime-lab
```

Then ask in plain words: *"Check budget.xlsx for mistakes before I send it."*

<p align="center"><img src="docs/skill.gif" alt="Claude checks a real Enron cost estimate. Two totals leave out $14,000,000 and $46,444,703, and the bottom line moves from $929,340,066 to $989,784,770." width="100%"></p>

<p align="center"><sub>An illustration of one check. The file, the findings and every number are real: it is the Enron estimate from Case 07.</sub></p>

| Where you use Claude | How to add it |
|---|---|
| **Claude Code** | The line above. Needs a current Claude Code (2.1.275 or later) and Node.js 18 or later. |
| **Claude app or claude.ai** | Download [excel-scan.zip](https://github.com/rahulgxc-bot/excel-crime-lab/raw/main/excel-scan.zip) and [upload it as a skill](https://support.claude.com/en/articles/12512180-using-skills-in-claude). Code execution must be on. |
| **Other agents that read skills** | `npx skills add rahulgxc-bot/excel-crime-lab` |

The skill only reads your file. It changes nothing unless you ask, and then it works on a copy.

**What Claude sees.** The scanner itself makes no network requests. But Claude reads what it prints, including cells from your sheet, so those cells become part of your conversation with Claude. For a file that must not leave your computer, use the [web page](https://rahulgxc-bot.github.io/excel-crime-lab/#scanner) instead.

### Examples

Three made-up files, each with one planted mistake. Claude got the file and the question, and was not told what was wrong. Download a file, ask the same question and compare.

**1. A bill the total never added** · [gst-bills.xlsx](https://github.com/rahulgxc-bot/excel-crime-lab/raw/main/examples/gst-bills.xlsx)

<p align="center"><img src="docs/example-gst-bills.png" alt="Asked to check gst-bills.xlsx. Cell D13 holds 84500 as text, so the taxable total shows 4,66,100. It should be 5,50,600." width="826"></p>

Claude also noticed that taxable value plus tax came to 5,51,571 while the bill total said 6,36,071.

**2. A full month's pay for 21 days** · [salary-sheet.xlsx](https://github.com/rahulgxc-bot/excel-crime-lab/raw/main/examples/salary-sheet.xlsx)

<p align="center"><img src="docs/example-salary-sheet.png" alt="Asked if anything is wrong in salary-sheet.xlsx. Cell F12 holds a typed 18,600 for 21 paid days. Net pay falls from 2,72,300 to 2,66,300." width="826"></p>

It did not call this certain. If someone agreed to pay Hari for the whole month, the days are wrong and the pay is right, so it said to ask first.

**3. Goods sent back but still counted** · [stock-sheet.xlsx](https://github.com/rahulgxc-bot/excel-crime-lab/raw/main/examples/stock-sheet.xlsx)

<p align="center"><img src="docs/example-stock-sheet.png" alt="Asked why the stock value looks too high. Cell F13 leaves out 30 returned rolls. Stock value falls from 2,71,755 to 2,22,255." width="826"></p>

It also asked for a shelf count, because 30 returned out of 80 bought is far more than for any other item.

<sub>Each file was checked once, on 2 January 2027. The pictures are drawn from the files and shorten what Claude said. Your answer will be worded differently.</sub>

## Tried on 20,872 real office files

When Enron was investigated, its email became public, and thousands of working spreadsheets came with it. The scanner has been run on every .xls file in the [SheetJS copy of that collection](https://github.com/SheetJS/enron_xls):

- 20,721 of the 20,872 files opened. Most of the others are password-protected.
- 12,436 of them contain formulas, 29.6 million in all.
- 2,432 of those, 20%, show at least one error value such as `#REF!` or `#DIV/0!`. A [2015 study](https://repository.tudelft.nl/islandora/object/uuid%3A085374fa-06a3-48c9-a022-aa02c32507e8) of the same emails found 24%.

The files also taught the scanner what to ignore. Its first version raised far too many alarms on moving averages, subtotals and year headings. The collection holds many versions of the same workbook, so these counts are not a count of separate mistakes.

One file became Case 07. The scanner flagged a total, `=SUM(L13:L21)`, that stops one row above a $14,000,000 item. Reading the sheet by hand turned up a second total that skips $46,444,703. The scanner now checks for that kind too.

<p align="center"><img src="docs/exhibit07.png" alt="Case 07: the total stops at row 21 and the item in row 22 is left out" width="70%"></p>

A finding is a reason to look, not proof of a mistake. A clean scan is not proof that the numbers are right.

## Why it exists

Spreadsheets run budgets, bids, payrolls and research, and most of them are never tested. When Raymond Panko reviewed field audits of working spreadsheets, 94% of the 88 sheets examined contained errors. Reading about that changes nobody's habits. Finding the broken cell yourself, in a sheet that looked fine a minute ago, does.

## Run it yourself

There is no build step.

```bash
git clone https://github.com/rahulgxc-bot/excel-crime-lab.git
cd excel-crime-lab
python3 -m http.server 8000      # then open http://localhost:8000
```

Opening `index.html` directly from the folder works too. Fonts and the spreadsheet reader are in the repository, so the page works offline.

## Tests

One script plays all seven cases to the end in a real browser, at desktop and phone width, and runs the scanner on a workbook with planted mistakes.

```bash
pip install playwright && playwright install chromium
python tests/playthrough.py
```

The scanner also has its own quick checks: small sheets with a mistake it must catch, and look-alikes it must leave alone.

```bash
node tests/scanner.test.js
```

Own-sheet cases have two more. One builds cases from planted mistakes and random sheets and checks that every question has one right answer. The other plays them in a browser, by mouse and by keyboard, and checks that nothing from the file is stored, copied or sent.

```bash
node tests/owncase.test.js
python tests/owncase_play.py
```

The Claude skill is tested on good, odd and broken files. The same run checks that its copy of the scanner is the one the web page uses.

```bash
node tests/skill.test.js
```

## How it is built

Plain HTML, CSS and JavaScript. No framework and no bundler.

```
index.html        page frame, styles, Case 01 and Case 02 markup
js/app.js         router, shared helpers, saved best scores
js/engine.js      case engine: frame, scoring, hints, verdict, case-closed file
js/case01.js …    one file per case
js/scan-core.js   the scanner's checks, shared by the page and the Claude skill
js/scanner.js     the scanner page
js/owncase.js     turns a finding into a case about your own sheet
plugin/           the Claude skill
excel-scan.zip    the same skill, packed for upload
tools/            build-skill.sh refreshes the skill after a change to the scanner
vendor/           SheetJS, used only by the scanner
fonts/            Big Shoulders Display, IBM Plex Sans, IBM Plex Mono
tests/            the browser playthrough and the scanner and skill checks
```

### Add a case

A case is one file that calls `XL.makeCase({...})`. You supply the story, the exhibit and the first two puzzle steps. The engine supplies everything else. `js/case06.js` is the shortest example.

A new case needs:

- a real, documented event, with at least two sources you can link
- a reconstruction that shows the same kind of mistake, with invented data that is labelled as invented
- one thing the player does that no earlier case asked for

Open an issue with the event and the sources before you start, so two people do not build the same case.

## About the reconstructions

The real files in these cases were never published, or are far too large to play with. Every sheet in the game is a small reconstruction that shows the same kind of mistake. The events, dates and figures in each case file come from the linked sources. The cell contents are invented, and each exhibit says so.

Excel Crime Lab is a learning game. It is not affiliated with Microsoft or with any organisation named in a case.

## Licence

Code: [MIT](LICENSE). Fonts and SheetJS keep their own licences, listed in [NOTICE.md](NOTICE.md).

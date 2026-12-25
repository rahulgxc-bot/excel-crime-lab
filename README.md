<p align="center">
  <img src="docs/social.png" alt="Excel Crime Lab. Case 01: The $24 million paste" width="100%">
</p>

<h1 align="center">Excel Crime Lab</h1>

<p align="center">
  <b>Real spreadsheet disasters. You find the cell.</b><br>
  Seven playable cases. Six are built on documented events, one is a real Enron spreadsheet. Plus a scanner for your own files.
</p>

<p align="center">
  <a href="https://rahulgxc-bot.github.io/excel-crime-lab/"><b>▶ Play it in your browser</b></a>
  &nbsp;·&nbsp; no install &nbsp;·&nbsp; no sign-up &nbsp;·&nbsp; nothing uploaded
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
6. Error values such as `#REF!` and `#DIV/0!`
7. A sheet that ends exactly on the row limit
8. Hidden rows, columns and sheets
9. The same number twice in a row where values rarely repeat

**Your file never leaves your computer.** There is no server. The page has no analytics and makes no network requests after it loads.

### Tried on 20,872 real office files

When Enron was investigated, its email became public, and thousands of working spreadsheets came with it. The scanner has been run on every .xls file in the [SheetJS copy of that collection](https://github.com/SheetJS/enron_xls):

- 20,719 of the 20,872 files opened. Most of the others are password-protected.
- 12,435 of them contain formulas, 29.6 million in all.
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

## How it is built

Plain HTML, CSS and JavaScript. No framework and no bundler.

```
index.html        page frame, styles, Case 01 and Case 02 markup
js/app.js         router, shared helpers, saved best scores
js/engine.js      case engine: frame, scoring, hints, verdict, case-closed file
js/case01.js …    one file per case
js/scanner.js     the scanner
vendor/           SheetJS, used only by the scanner
fonts/            Big Shoulders Display, IBM Plex Sans, IBM Plex Mono
tests/            the browser playthrough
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

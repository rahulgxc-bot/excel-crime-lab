#!/usr/bin/env node
/* Excel Crime Lab scanner for the command line. Reads files, never writes to them, makes no network requests.
   node scan.js FILE [FILE or FOLDER ...]         list cells worth a second look
   node scan.js FILE --show "Sheet!A1:F20"        print those cells, formula and value, to check a finding
   Options: --sheet NAME   --limit N (default 40 per file)   --json   --sample (built-in demo sheet) */
"use strict";
const fs = require("fs"), path = require("path");
const X = require("./vendor/xlsx.full.min.js"), core = require("./scan-core.js");

const TYPES = [".xlsx", ".xlsm", ".xls", ".ods", ".csv"], MAX_MB = 40, MAX_FILES = 200, MAX_SHOW = 600;
const RANK = { fix: 0, check: 1, note: 2 };
const num = n => Number(n).toLocaleString("en-US");
const count = (n, word) => num(n) + " " + word + (n === 1 ? "" : "s");
/* A formula written by a program and never calculated: the reader gives it no type. */
const noResult = x => x.f && (x.t === "z" || x.v === undefined);
/* Text from the file goes on one line, so it cannot pass for output of this script. */
const flat = (s, n) => { s = String(s).replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]+/g, " ").replace(/ {2,}/g, " ").trim(); return s.length > n ? s.slice(0, n - 1) + "…" : s; };

function die(msg) { console.error(msg); process.exit(2); }

function parseArgs(argv) {
  const o = { files: [], limit: 40 };
  const value = (i, name) => { if (argv[i] === undefined) die(name + " needs a value."); return argv[i]; };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--json") o.json = true;
    else if (a === "--sample") o.sample = true;
    else if (a === "--sheet") o.sheet = value(++i, a);
    else if (a === "--show") o.show = value(++i, a);
    else if (a === "--limit") { o.limit = Number(value(++i, a)); if (!Number.isInteger(o.limit) || o.limit < 1) die("--limit needs a whole number of 1 or more."); }
    else if (a === "--help" || a === "-h") o.help = true;
    else if (a.startsWith("--")) die("Unknown option " + a + ". Run with --help.");
    else o.files.push(a);
  }
  return o;
}

/* A folder stands for every workbook inside it. CSV files hold no formulas and can be huge, so they are read only
   when named. Files such as ~$Budget.xlsx are Excel's own lock files. */
function expand(list) {
  const out = [];
  out.csv = 0;
  const walk = d => fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name)).forEach(e => {
    if (e.name.startsWith(".") || e.name.startsWith("~$") || e.name === "node_modules") return;
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p); else if (e.isFile()) { const ext = path.extname(p).toLowerCase(); if (ext === ".csv") out.csv++; else if (TYPES.includes(ext)) out.push(p); }
  });
  list.forEach(p => { fs.existsSync(p) && fs.statSync(p).isDirectory() ? walk(p) : out.push(p); });
  return out;
}

function open(file) {
  if (!fs.existsSync(file)) throw new Error("File not found.");
  const ext = path.extname(file).toLowerCase(), size = fs.statSync(file).size;
  if (!TYPES.includes(ext)) throw new Error("Not a file type this scanner reads. Use " + TYPES.join(", ") + ".");
  if (size > MAX_MB * 1024 * 1024) throw new Error("Larger than " + MAX_MB + " MB. Save a smaller copy and try again.");
  const bytes = fs.readFileSync(file);
  if (!size) throw new Error("The file is empty.");
  const cannot = "Could not be opened as a spreadsheet. It may be damaged, password-protected, or another kind of file with this ending. If Excel opens it, save it again as .xlsx and scan that.";
  if (!core.looksRight(bytes, ext.slice(1))) throw new Error(cannot);
  const log = console.log, err = console.error;   // SheetJS prints its own remarks, which would break --json
  console.log = console.error = () => {};
  try { return X.read(bytes, { type: "buffer", cellFormula: true, cellStyles: true }); }
  catch (e) { throw new Error(/password|encrypt/i.test(e.message) ? "Password-protected. Remove the password first, then scan." : cannot); }
  finally { console.log = log; console.error = err; }
}

/* The words a person would use for the cell: nearest text to its left and nearest text above. */
function label(ws, f) {
  if (f.r === undefined) return "";
  const text = (r, c) => { const x = ws[X.utils.encode_cell({ r, c })]; return x && x.t === "s" && /[A-Za-z\u00a0-\uffff]/.test(x.v) ? flat(x.v, 40) : ""; };
  let row = "", col = "";
  for (let c = f.c - 1; c >= 0 && !row; c--) row = text(f.r, c);
  for (let r = f.r - 1; r >= Math.max(0, f.r - 2000) && !col; r--) col = text(r, f.c);
  return [row, col].filter(Boolean).join(" / ");
}

function scan(name, wb, only) {
  const all = core.scanWorkbook(X, wb), out = { file: name, sheets: all.length, cells: 0, formulas: 0, noValue: 0, cut: [], findings: [] };
  all.forEach(s => {
    if (only && s.name !== only) return;
    const ws = wb.Sheets[s.name];
    out.cells += s.cells;
    if (s.cut) out.cut.push(s.name);
    Object.keys(ws).forEach(k => { if (k[0] !== "!" && ws[k].f) { out.formulas++; if (noResult(ws[k])) out.noValue++; } });
    s.findings.forEach(f => out.findings.push({ level: f.sev, sheet: s.name, cell: f.addr, label: label(ws, f), kind: f.kind, why: f.text, formula: f.formula }));
  });
  out.findings.sort((a, b) => RANK[a.level] - RANK[b.level]);
  return out;
}

function print(r, limit) {
  const n = { fix: 0, check: 0, note: 0 }, kinds = {};
  r.findings.forEach(f => { n[f.level]++; kinds[f.kind] = (kinds[f.kind] || 0) + 1; });
  console.log("FILE " + flat(r.file, 200));
  console.log(count(r.sheets, "sheet") + ", " + count(r.cells, "cell") + " read, " + count(r.formulas, "formula") + ".");
  if (r.noValue) console.log("WARNING " + count(r.noValue, "formula") + " in this file " + (r.noValue === 1 ? "has" : "have") + " no saved result, so checks that need the numbers were skipped. Open the file in Excel or LibreOffice, save it, and scan again.");
  if (r.cut.length) console.log("WARNING Only the first " + num(core.MAX_CELLS) + " cells were checked in: " + r.cut.map(s => flat(s, 60)).join(", ") + ".");
  if (!r.findings.length) { console.log("Nothing found by these checks. That is not proof that the numbers are right.\n"); return; }
  console.log(n.fix + " to fix, " + n.check + " to check, " + count(n.note, "note") + ".");
  const shown = r.findings.slice(0, limit);
  if (r.findings.length > limit) console.log("Showing " + limit + " of " + r.findings.length + ". By kind: " + Object.keys(kinds).map(k => k + " " + kinds[k]).join(", ") + ". Use --limit or --sheet for the rest.");
  shown.forEach(f => {
    console.log("\n" + f.level.toUpperCase() + "  " + flat(f.sheet, 60) + (f.cell === f.sheet ? "" : "!" + flat(f.cell, 60)) + "  " + f.kind + (f.label ? "  [" + f.label + "]" : ""));
    console.log("  " + flat(f.why, 600));
    if (f.formula) console.log("  Formula: " + flat(f.formula, 300));
  });
  console.log("");
}

function show(wb, ref) {
  const i = ref.lastIndexOf("!");
  let name = i < 0 ? wb.SheetNames[0] : ref.slice(0, i);
  if (!wb.Sheets[name]) name = name.replace(/^'(.*)'$/, "$1").replace(/''/g, "'");   // 'My Sheet'!A1, as Excel writes it
  const ws = wb.Sheets[name];
  if (!ws) die("No sheet named \"" + name + "\". Sheets: " + wb.SheetNames.map(s => flat(s, 60)).join(", "));
  const range = ref.slice(i + 1).toUpperCase().replace(/\$/g, "");
  if (!/^[A-Z]{1,3}[1-9]\d*(:[A-Z]{1,3}[1-9]\d*)?$/.test(range)) die("Write the range as Sheet!A1:F20.");
  const R = X.utils.decode_range(range), rows = ws["!rows"] || [], cols = ws["!cols"] || [];
  let n = 0;
  console.log("CELLS " + flat(name, 60) + "!" + range + "  (text below comes from the file)");
  for (let r = R.s.r; r <= R.e.r; r++) for (let c = R.s.c; c <= R.e.c; c++) {
    const a = X.utils.encode_cell({ r, c }), x = ws[a];
    if (!x || (!x.f && (x.v === undefined || x.t === "z"))) continue;
    if (++n > MAX_SHOW) { console.log("Stopped after " + MAX_SHOW + " cells. Ask for a smaller range."); return; }
    const hidden = (rows[r] && rows[r].hidden) || (cols[c] && cols[c].hidden);
    const value = noResult(x) ? "(no saved result)" : x.t === "s" ? JSON.stringify(flat(x.v, 120)) : flat(x.t === "e" ? x.w || "error" : x.v, 120) + (x.w && x.t === "n" && x.w.trim() !== String(x.v) ? "  shown as " + flat(x.w, 40) : "");
    console.log("  " + a.padEnd(7) + value + (x.f ? "   =" + flat(x.f, 300) : "") + (hidden ? "   (hidden)" : ""));
  }
  if (!n) console.log("  No filled cells in this range.");
}

const o = parseArgs(process.argv.slice(2));
if (o.help || (!o.files.length && !o.sample)) {
  console.log(fs.readFileSync(__filename, "utf8").split("*/")[0].split("/*")[1].trim());
  process.exit(o.help ? 0 : 2);
}
const files = expand(o.files), skipped = files.csv ? count(files.csv, "CSV file") + " in the folder not read. Name a CSV file to scan it." : "";
const jobs = o.sample ? [["Built-in sample (invented, with planted mistakes)", () => core.sample(X)]] : files.map(f => [f, () => open(f)]);
if (!jobs.length) die("No workbooks found there. " + (skipped || "Looked for " + TYPES.join(", ") + "."));
if (o.show) {
  if (jobs.length !== 1) die("--show works on one file at a time.");
  try { show(jobs[0][1](), o.show); } catch (e) { die(e.message); }
} else {
  const results = [];
  const done = r => { if (o.json) results.push(r); else if (r.error) console.log("FILE " + flat(r.file, 200) + "\nNOT SCANNED: " + r.error + "\n"); else print(r, o.limit); };
  let failed = 0;
  jobs.slice(0, MAX_FILES).forEach(j => {
    try {
      const wb = j[1]();
      if (o.sheet && !wb.SheetNames.includes(o.sheet)) throw new Error("No sheet named \"" + o.sheet + "\". Sheets: " + wb.SheetNames.map(s => flat(s, 60)).join(", "));
      done(scan(j[0], wb, o.sheet));
    } catch (e) { failed++; done({ file: j[0], error: e.message }); }
  });
  if (o.json) console.log(JSON.stringify(results, null, 1));
  if (jobs.length > MAX_FILES) console.error("Stopped after " + MAX_FILES + " of " + jobs.length + " files. Scan the rest folder by folder.");
  if (skipped) console.error(skipped);
  if (failed) process.exitCode = 1;
}

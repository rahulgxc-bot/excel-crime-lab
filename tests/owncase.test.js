/* Your own case: every kind of finding gives a fair case, and unfair ones give none. All sheets are invented.
   Run: node tests/owncase.test.js */
"use strict";
var X = require("../vendor/xlsx.full.min.js"), core = require("../js/scan-core.js"), own = require("../js/owncase.js");
var bad = 0, n = 0;
function ok(name, pass, got) { n++; if (!pass) bad++; console.log((pass ? "ok   " : "FAIL ") + name + (pass ? "" : "\n  got " + JSON.stringify(got))); }

/* cells: {A1: 5, A2: "=A1*2|10", A3: "text"}. "|10" is the saved result, "|#REF!" a saved error. */
function sheet(cells) {
  var ws = {}, r = { s: { r: 0, c: 0 }, e: { r: 0, c: 0 } }, E = { "#DIV/0!": 7, "#VALUE!": 15, "#REF!": 23, "#NAME?": 29, "#N/A": 42 };
  Object.keys(cells).forEach(function (a) {
    var v = cells[a], p = X.utils.decode_cell(a);
    r.e.r = Math.max(r.e.r, p.r); r.e.c = Math.max(r.e.c, p.c);
    if (typeof v === "number") ws[a] = { t: "n", v: v };
    else if (v[0] === "=") { var q = v.slice(1).split("|"); ws[a] = E[q[1]] ? { t: "e", v: E[q[1]], w: q[1], f: q[0] } : { t: "n", v: q[1] ? +q[1] : 7.5, f: q[0] }; }
    else ws[a] = { t: "s", v: v };
  });
  ws["!ref"] = X.utils.encode_range(r); return ws;
}
function scan(ws) { return core.scanWorkbook(X, { SheetNames: ["S"], Sheets: { S: ws } })[0].findings; }
function col(c, from, vals) { var o = {}; vals.forEach(function (v, i) { o[c + (from + i)] = v; }); return o; }
function join() { return Object.assign.apply(null, [{}].concat([].slice.call(arguments))); }

/* What must hold for every case, whatever the sheet. */
function fair(ws, f, k) {
  var p = [], right = function (l) { return l.filter(function (o) { return o.ok; }).length; }, texts = function (l) { return l.map(function (o) { return o.t; }); };
  var twice = function (l) { return texts(l).some(function (t, i) { return texts(l).indexOf(t) !== i; }); };
  if (k.rows.length > 12 || k.cols.length > 6) p.push("window too big");
  if (right(k.options) !== 1 || k.options.length < 3 || twice(k.options)) p.push("options");
  if (right(k.causes) !== 1 || k.causes.length !== 4 || twice(k.causes)) p.push("causes");
  if (k.options.concat(k.causes).some(function (o) { return !o.ok && !o.why; })) p.push("a wrong answer without a reason");
  if (k.hints.length !== 3 || k.hints[0].indexOf(k.cell) >= 0) p.push("hints");
  var cells = [].concat.apply([], k.grid), main = cells.filter(function (z) { return z.a === k.cell; })[0];
  if (!main || !main.hit) p.push("the cell is not in the window");
  /* Range cases: changing a wrong row must change the total, changing the right one must not. */
  var m = /^Which of these (row|column)s does the \w+ in/.exec(k.ask);
  if (m) k.options.forEach(function (o) {
    var at = X.utils.decode_cell(k.cell), rg = /([A-Z]+)\$?(\d+):/.exec(ws[k.cell].f), id = o.t.split(" ")[1];
    var hot = m[1] === "row" ? rg[1] + id : id + rg[2];
    var val = function (add) { return function (r, c) { var a = X.utils.encode_cell({ r: r, c: c }), x = ws[a]; return !x || x.v === undefined ? undefined : x.t === "n" ? x.v + (a === hot ? add : 0) : String(x.v); }; };
    var before = own.calc(ws[k.cell].f, val(0)), after = own.calc(ws[k.cell].f, val(1e6));
    if (before !== null && (before === after) !== o.ok) p.push("option " + o.t + " is judged wrongly");
    if (!cells.some(function (z) { return z.a === hot; })) p.push(hot + " is not in the window");
  });
  return p;
}
function make(name, cells, addr, kind) {
  var ws = cells["!ref"] ? cells : sheet(cells), f = scan(ws).filter(function (x) { return x.addr === addr && x.kind === kind; })[0];
  if (!f) { ok(name + ": the scanner reports it", false, scan(ws)); return null; }
  var k = own.build(X, ws, f);
  ok(name + ": gives a case", !!k, k); if (!k) return null;
  var p = fair(ws, f, k); ok(name + ": is fair", !p.length, p);
  return k;
}
function none(name, cells, addr, kind) {
  var ws = sheet(cells), f = scan(ws).filter(function (x) { return x.addr === addr && x.kind === kind; })[0];
  ok(name + ": no case", !!f && own.build(X, ws, f) === null, f || "no such finding");
}
function answer(k) { return k.options.filter(function (o) { return o.ok; })[0].t; }
function wrong(k) { return k.options.filter(function (o) { return !o.ok; }).map(function (o) { return o.t; }); }
function is(name, got, want) { ok(name, JSON.stringify(got) === JSON.stringify(want), got); }

var EARLY = "Range stops early", LATE = "Range starts late", SKIP = "Total skips a part", TYPED = "Typed number among formulas", DIFF = "Formula differs from its neighbours", TEXT = "Number stored as text", ERR = "Error value", k;
is("exactly the seven kinds", own.KINDS.slice().sort(), [EARLY, LATE, SKIP, TYPED, DIFF, TEXT, ERR].sort());

var six = join({ A1: "Item", B1: "Cost" }, col("A", 2, ["a", "b", "c", "d", "e", "f"]), col("B", 2, [110, 125, 131, 142, 158, 163]));
k = make("range stops early", join(six, { B9: "=SUM(B2:B6)|666" }), "B9", EARLY);
is("  answer", answer(k), "Row 7"); is("  repaired", k.story.code, "=SUM(B2:B7)"); ok("  new total", /shows 829 instead of 666/.test(k.story.after), k.story.after); is("  header row is shown", k.rows[0], 0);
k = make("range with a text number in it", join(six, { B3: "125", B9: "=SUM(B2:B6)|541" }), "B9", EARLY);
ok("  the text row is never a wrong option", wrong(k).indexOf("Row 3") < 0, wrong(k)); ok("  'stored as text' is not a wrong cause", !k.causes.some(function (c) { return /stored as text/.test(c.t); }), k.causes);
k = make("range with rounding around it", join(six, { B9: "=ROUND(SUM($B$2:$B$6),0)|666" }), "B9", EARLY); is("  keeps the $ signs", k.story.code, "=ROUND(SUM($B$2:$B$7),0)");
k = make("range across a row", { A1: "Item", B1: "Jan", C1: "Feb", D1: "Mar", E1: "Apr", F1: "Total", A2: "Rent", B2: 11, C2: 12, D2: 13, E2: 14, F2: "=SUM(B2:D2)|36" }, "F2", EARLY);
is("  answer", answer(k), "Column E"); is("  repaired", k.story.code, "=SUM(B2:E2)");
var many = join({ A1: "Item", B1: "Cost" }, col("B", 2, Array.from({ length: 60 }, function (_, i) { return 100 + i * 3; })));
k = make("a long list", join(many, { B63: "=SUM(B2:B60)" }), "B63", EARLY); ok("  has a gap in the rows", k.rows.some(function (r, i) { return i && r - k.rows[i - 1] > 1; }), k.rows); ok("  shows the header", k.rows.indexOf(0) === 0, k.rows);
k = make("something stands before the total", join(six, { B8: "=B7*2|326", B9: "=SUM(B2:B6)|666" }), "B9", EARLY); is("  no formula is promised", k.story.code, "");
none("another cell is added in the same formula", join(six, { B9: "=SUM(B2:B6)+Extra" }), "B9", EARLY);
none("two ranges in one formula", join(six, { D2: 1, D3: 2, D4: 3, B9: "=SUM(B2:B6)+SUM(D2:D4)" }), "B9", EARLY);
none("only one certain wrong row", { B2: "x", B3: "y", B4: 131, B5: 142, B8: "=SUM(B2:B4)" }, "B8", EARLY);

k = make("range starts late", join(six, col("C", 2, [11, 12, 13, 14, 15, 16]), { C1: "Tax", B8: "=SUM(B2:B7)|829", C8: "=SUM(C3:C7)|70" }), "C8", LATE);
is("  answer", answer(k), "Row 2"); is("  repaired", k.story.code, "=SUM(C2:C7)"); ok("  the total beside it is shown", k.colNames.indexOf("B") >= 0, k.colNames);

var two = { A1: "Part", C1: "Cost", E1: "Tax", C2: 100, C5: 200, C8: 300, E2: 11, E5: 22, E8: 33 };
k = make("total skips a part", join(two, { C10: "=C2+C5+C8|600", E10: "=E5+E8|55" }), "E10", SKIP);
is("  answer", answer(k), "Row 2"); is("  repaired", k.story.code, "=E2+E5+E8"); ok("  new total", /66 instead of 55/.test(k.story.after), k.story.after);

var calc = join({ C1: "Double" }, col("C", 2, ["=B2*2|220", "=B3*2|250", "=B4*2|262", "=B5*2|284", "=B6*2|316", "=B7*2|326"]));
k = make("typed number", join(six, calc, { C4: 999 }), "C4", TYPED); is("  answer", answer(k), "=B4*2"); is("  wrong options", wrong(k).sort(), ["=B3*2", "=B5*2"]); ok("  value", /gives 262/.test(k.story.after), k.story.after);
k = make("odd formula", join(six, calc, { C4: "=B3*2|250" }), "C4", DIFF); is("  answer", answer(k), "=B4*2"); ok("  its own formula is a wrong option", wrong(k).indexOf("=B3*2") >= 0, wrong(k));
none("typed number where every formula is the same", join(six, { D1: 3 }, col("C", 2, ["=$D$1*2", "=$D$1*2", "=$D$1*2", 9, "=$D$1*2", "=$D$1*2"])), "C5", TYPED);
var plus = function (odd) { return join(six, col("C", 2, [1, 2, 3, 4, 5, 6]), col("D", 2, ["=B2+C2", "=B3+C3", odd, "=B5+C5", "=B6+C6", "=B7+C7"])); };
none("the same sum in another order", plus("=C4+B4"), "D4", DIFF);
none("the same sum written with SUM", plus("=SUM(B4:C4)"), "D4", DIFF);
none("a formula that cannot be judged", plus("=ROUND(B4+C4,0)"), "D4", DIFF);
k = make("the same cells, another sum", plus("=B4-C4|128"), "D4", DIFF); is("  answer", answer(k), "=B4+C4");

k = make("text number", join(six, { B4: "1,310" }), "B4", TEXT); is("  answer", answer(k), "267"); is("  the sum of all three", wrong(k), ["1,577", "#VALUE!"].filter(function (t) { return wrong(k).indexOf(t) >= 0; })); is("  repaired", k.story.code, "1310");
none("a comma that may be a decimal", join(six, { B4: "13,10" }), "B4", TEXT);
none("a text zero", join(six, { B4: "0" }), "B4", TEXT);

var share = join({ A1: "Shop", B1: "Now", C1: "Before", D1: "Growth" }, col("B", 2, [50, 60, 70]), col("C", 2, [40, 0, 60]), { D2: "=(B2-C2)/C2|0.25", D3: "=(B3-C3)/C3|#DIV/0!", D4: "=(B4-C4)/C4|0.1666666667" });
k = make("division by zero", share, "D3", ERR); is("  answer", answer(k), "C3"); is("  guard", k.story.code, "=IF(C3=0,\"\",(B3-C3)/C3)");
k = make("division by an empty cell", (function () { var s = join(share); delete s.C3; return s; })(), "D3", ERR); is("  answer", answer(k), "C3"); ok("  says empty", /is empty/.test(k.solved2), k.solved2);
k = make("lost reference", join(six, { D2: "=#REF!+B2+B3|#REF!" }), "D2", ERR); is("  answer", answer(k), "#REF!"); is("  no formula is promised", k.story.code, "");
k = make("words in a sum", join(share, { C3: "n/a", D3: "=B3-C3|#VALUE!" }), "D3", ERR); is("  answer", answer(k), "C3");
none("a lone #REF!", { A1: 1, B1: "=#REF!|#REF!" }, "B1", ERR);
none("unknown function name", { A1: 1, B1: "=SUMM(A1)|#NAME?" }, "B1", ERR);
none("failed lookup", { A1: 1, B1: "=VLOOKUP(A1,D1:E9,2,0)|#N/A" }, "B1", ERR);
none("two divisions by zero", { A1: 1, B1: 0, C1: 0, E1: 4, D1: "=A1/B1+E1/C1|#DIV/0!" }, "D1", ERR);

/* Every other kind, and names that JavaScript objects have by themselves. */
["Sheet is full", "Column mixes text and numbers", "Same number twice in a row", "Saved result is out of date", "Error passed on", "Hidden rows or columns", "Hidden sheet", "constructor", "toString"].forEach(function (kind) {
  ok("'" + kind + "' never becomes a case", own.build(X, sheet(six), { kind: kind, addr: "B2", r: 1, c: 1, key: "B2" }) === null);
});

/* Hostile text stays plain data here. The browser test checks that the page shows it as text. */
var IMG = "<img src=x onerror=alert(1)>";
k = make("hostile text", join(six, { A7: IMG, B1: IMG, B9: "=SUM(B2:B6)|666" }), "B9", EARLY);
ok("  is kept as it is, for the page to escape", [].concat.apply([], k.grid).filter(function (z) { return z.s === IMG; }).length === 2);

/* A very wide sheet: label in A, the work far to the right. */
var wide = join({ A1: "Item", ZX1: "Units", ZY1: "Price", ZZ1: "Revenue" });
for (var i = 2; i < 40; i++) { wide["A" + i] = "Line " + i; wide["ZX" + i] = i * 10; wide["ZY" + i] = 7; wide["ZZ" + i] = "=ZX" + i + "*ZY" + i + "|" + i * 70; }
wide.ZZ20 = 5; k = make("a very wide sheet", wide, "ZZ20", TYPED);
is("  shows the label column, then the work", [k.colNames[0]].concat(k.colNames.slice(-3)), ["A", "ZX", "ZY", "ZZ"]); ok("  shows the header", k.rows[0] === 0, k.rows);

/* The built-in sample: five findings become cases. */
var wb = core.sample(X), before = JSON.stringify(wb), all = core.scanWorkbook(X, wb)[0].findings, built = [];
all.forEach(function (f) { var c = own.build(X, wb.Sheets["Sales Q3"], f); if (c) { built.push(f.addr); var p = fair(wb.Sheets["Sales Q3"], f, c); ok("sample " + f.addr + " is fair", !p.length, p); } });
is("sample: which findings become cases", built.sort(), ["B12", "B7", "D6", "D9", "F5"]);
ok("building cases does not change the workbook", JSON.stringify(wb) === before);

/* 3,000 random small sheets: whatever becomes a case must be fair, and nothing may throw. */
var seed = 7, rnd = function (m) { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor(seed / 65536) % m; }, made = {}, trouble = [];
for (var t = 0; t < 3000; t++) {
  var s = { A1: "Item", B1: "One", C1: "Two", D1: "Sum" }, len = 5 + rnd(20), e = len + 2 + rnd(2);
  for (i = 2; i < len + 2; i++) { s["A" + i] = "L" + i; s["B" + i] = rnd(12) ? rnd(900) : ["", "x", "1,234", "77", 0][rnd(5)]; s["C" + i] = rnd(15) ? 1 + rnd(90) : 0; var o = rnd(25);
    s["D" + i] = o === 0 ? rnd(999) : o === 1 ? "=B" + i + "*C" + (i + 1) : o === 2 ? "=C" + i + "*B" + i : o === 3 ? "=B" + i + "/C" + i + (s["C" + i] === 0 ? "|#DIV/0!" : "") : "=B" + i + "*C" + i; if (s["B" + i] === "") delete s["B" + i]; }
  ["B", "C", "D"].forEach(function (c) { s[c + e] = "=" + ["SUM", "AVERAGE", "MAX"][rnd(3)] + "(" + c + (2 + (rnd(5) ? 0 : 1)) + ":" + c + (len + 1 - rnd(3)) + ")"; });
  var ws = sheet(s);
  scan(ws).forEach(function (f) { try { var c = own.build(X, ws, f); if (c) { made[f.kind] = (made[f.kind] || 0) + 1; var p = fair(ws, f, c); if (p.length) trouble.push([t, f.addr, f.kind, p]); } } catch (x) { trouble.push([t, f.addr, f.kind, String(x)]); } });
}
ok("random sheets: every case is fair", !trouble.length, trouble.slice(0, 3)); ok("random sheets: enough cases were made", Object.keys(made).length >= 5, made);

console.log(bad ? bad + " of " + n + " failed" : "all " + n + " own-case checks passed");
process.exit(bad ? 1 : 0);

/* Small invented sheets: what the scanner must flag, and what it must leave alone.
   Run: node tests/scanner.test.js */
"use strict";
var X = require("../vendor/xlsx.full.min.js"), core = require("../js/scan-core.js");

/* cells: {A1: 5, A2: "=A1*2", A3: "text"}. A formula gets a stand-in value; "=...|12" sets it. */
function scan(cells) {
  var ws = {}, r = { s: { r: 0, c: 0 }, e: { r: 0, c: 0 } };
  Object.keys(cells).forEach(function (a) {
    var v = cells[a], p = X.utils.decode_cell(a);
    r.e.r = Math.max(r.e.r, p.r); r.e.c = Math.max(r.e.c, p.c);
    if (typeof v === "number") ws[a] = { t: "n", v: v };
    else if (v[0] === "=") { var q = v.slice(1).split("|"); ws[a] = q[1] === "ERR" ? { t: "e", v: 23, w: "#REF!", f: q[0] } : { t: "n", v: q[1] ? +q[1] : 7.5, f: q[0] }; }
    else ws[a] = { t: "s", v: v };
  });
  ws["!ref"] = X.utils.encode_range(r);
  return core.scanWorkbook(X, { SheetNames: ["S"], Sheets: { S: ws } })[0].findings;
}
var bad = 0, n = 0, STALE = "Saved result is out of date";
function check(name, cells, want) {
  /* A stand-in value is wrong on purpose, so "out of date" only counts for formulas that were given a value. */
  var got = scan(cells).filter(function (f) { return f.kind !== STALE || String(cells[f.addr]).indexOf("|") > 0; }).map(function (f) { return f.addr + " " + f.kind; }).sort().join("; ");
  want = want.slice().sort().join("; "); n++;
  if (got !== want) { bad++; console.log("FAIL " + name + "\n  got    " + got + "\n  wanted " + want); } else console.log("ok   " + name);
}
function col(c, from, vals) { var o = {}; vals.forEach(function (v, i) { o[c + (from + i)] = v; }); return o; }
function join() { return Object.assign.apply(null, [{}].concat([].slice.call(arguments))); }
var six = col("B", 2, [110, 125, 131, 142, 158, 163]);

check("total misses its last row", join(six, { B9: "=SUM(B2:B6)" }), ["B9 Range stops early"]);
check("complete total", join(six, { B9: "=SUM(B2:B7)" }), []);
check("last row is added by hand in the same formula", join(six, { B9: "=SUM(B2:B6)+B7" }), []);
check("another total picks up the next row", join(six, { B9: "=SUM(B2:B4)", D9: "=SUM(B5:B7)" }), []);
check("the left-out cell is itself the total", join(col("B", 2, [10, 20, 30, 60]), { B7: "=SUM(B2:B4)" }), []);
check("moving average", join(col("A", 2, [310, 325, 331, 342, 358, 363, 371]), { B4: "=AVERAGE(A2:A4)", B5: "=AVERAGE(A3:A5)", B6: "=AVERAGE(A4:A6)", B7: "=AVERAGE(A5:A7)" }), []);
check("neighbouring total starts one row higher", join(six, col("C", 2, [11, 12, 13, 14, 15, 16]), { B8: "=SUM(B2:B7)", C8: "=SUM(C3:C7)" }), ["C8 Range starts late"]);

var calc = col("C", 2, ["=B2*2", "=B3*2", "=B4*2", "=B5*2", "=B6*2", "=B7*2"]);
check("typed number over a formula", join(six, calc, { C4: 999 }), ["C4 Typed number among formulas"]);
check("typed opening figure", join(six, calc, { C2: 999 }), []);
check("two typed rows are a block of inputs", join(six, calc, { C4: 999, C5: 888 }), []);
check("one row built differently", join(six, calc, { C4: "=B3*2" }), ["C4 Formula differs from its neighbours"]);
check("same factors in another order", join(six, calc, { C4: "=2*B4" }), []);
check("leading plus sign", join(six, calc, { C4: "=+B4*2" }), []);
check("a whole row built the same way", join(six, calc, { C5: "=SUM(C2:C4)", D5: "=SUM(D2:D4)", D2: 1, D3: 2, D4: 3 }), []);

check("error listed once, where it starts", { A1: "=#REF!+1|ERR", A2: "=A1*2|ERR", A3: "=A2+5|ERR" }, ["A1 Error value", "A2 Error passed on"]);
check("one text number in a number column", join(six, { B4: "131" }), ["B4 Number stored as text"]);
check("year headings and codes with leading zeros", join(six, { B1: "2001", B8: "0042" }), []);

var two = { C2: 100, C5: 200, C8: 300, E2: 11, E5: 22, E8: 33 };
check("one of two totals forgets a part", join(two, { C10: "=C2+C5+C8", E10: "=E5+E8" }), ["E10 Total skips a part"]);
check("both totals add the same parts", join(two, { C10: "=C2+C5+C8", E10: "=E2+E5+E8" }), []);
check("the skipped part is empty", join(two, { E2: 0, C10: "=C2+C5+C8", E10: "=E5+E8" }), []);

check("the skipped part is already inside another part", join(two, { E5: "=E2+11|22", C10: "=C2+C5+C8", E10: "=E5+E8" }), []);

function stale(name, cells, addrs) { check(name, cells, addrs.map(function (a) { return a + " " + STALE; })); }
stale("saved total no longer matches its cells", join(six, { B9: "=SUM(B2:B7)|800" }), ["B9"]);
stale("saved total is right", join(six, { B9: "=SUM(B2:B7)|829" }), []);
check("text inside a SUM range is skipped, as Excel does", join(six, { B4: "1,240", B9: "=SUM(B2:B7)|698" }), ["B4 Number stored as text"]);
stale("product, brackets and signs", { A1: 12, B1: 3, C1: 4, D1: "=-A1*(B1+C1)/2+$A$1|-30", E1: "=(A1-B1)*C1|35" }, ["E1"]);
stale("rounding noise is not a difference", { A1: 0.1, B1: 0.2, C1: "=A1+B1|0.3", D1: 1e9, E1: "=D1-D1+A1|0.10000000002" }, []);
stale("empty cells count as zero", { A1: 5, C1: "=A1+B1|5", D1: "=A1+B1|6" }, ["D1"]);
stale("text in plain arithmetic is left alone", { A1: "7", B1: 5, C1: "=A1+B1|99" }, []);
stale("other functions, sheets, powers and percents are left alone", { A1: 5, B1: 6, C1: "=ROUND(A1/B1,2)|9", D1: "=Other!A1+B1|9", E1: "=A1^2|9", F1: "=A1*10%|9", G1: "=IF(A1>1,1,2)|9" }, []);
check("an input that is an error is left alone", { A1: "=X|ERR", B1: 5, C1: "=B1+A1|9" }, ["A1 Error value"]);
stale("a total that reads itself is left alone", { A1: 5, B1: 6, C1: "=SUM(A1:C1)|11" }, []);
stale("a name that looks like a far-off cell is left alone", { A1: 5, B1: "=SCH812|37", C1: "=NX1*2|12" }, []);
stale("a range that starts below the data is left alone", join(six, { B9: "=SUM(B16390:B16395)|829" }), []);
stale("division by zero is left alone", { A1: 5, B1: 0, C1: "=A1/B1|9" }, []);

console.log(bad ? bad + " of " + n + " failed" : "all " + n + " scanner checks passed");
process.exit(bad ? 1 : 0);

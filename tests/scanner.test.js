/* Small invented sheets: what the scanner must flag, and what it must leave alone.
   Run: node tests/scanner.test.js */
"use strict";
var fs = require("fs"), path = require("path"), vm = require("vm");
var X = require("../vendor/xlsx.full.min.js");
var el = function () { return { addEventListener: function () {}, classList: { add: function () {}, remove: function () {} }, dataset: {}, style: {} }; };
var ctx = { window: { XLSX: X }, document: { getElementById: el }, console: console };
ctx.XL = ctx.window.XL = { reg: function () {}, fmt: String };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, "../js/scanner.js"), "utf8"), ctx);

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
  return ctx.XL.scan.scanWorkbook(X, { SheetNames: ["S"], Sheets: { S: ws } })[0].findings;
}
var bad = 0, n = 0;
function check(name, cells, want) {
  var got = scan(cells).map(function (f) { return f.addr + " " + f.kind; }).sort().join("; ");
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

console.log(bad ? bad + " of " + n + " failed" : "all " + n + " scanner checks passed");
process.exit(bad ? 1 : 0);

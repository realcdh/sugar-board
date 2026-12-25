// node test.mjs  (offline use, A3 print and the 360 px layout are looked at in a browser)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const C = require("./core.js");
const here = new URL(".", import.meta.url);
const read = f => readFileSync(new URL(f, here), "utf8");
const P = new Function(read("products.js") + ";return PRODUCTS")();
const first = q => C.search(q, P).hits[0];
const g1 = p => C.grams(p[3], p[4]).toFixed(1);
let n = 0;
const check = (id, f) => { f(); n++; console.log("ok", id); };

check(1, () => { const p = first("Coca-Cola"); assert.deepEqual([p[0], p[3], p[4], p[5], g1(p)], ["8901764012914", 10.6, 250, "ml", "26.5"]); });
check(2, () => { const h = C.search("Fanta", P).hits; assert.deepEqual([h[0][0], h[0][3]], ["8901764022913", 13.7]); assert(!h.some(p => /dark fantasy/i.test(p[1]))); });
check(3, () => { assert.deepEqual(C.search("Hide and Seek", P), C.search("Hide & Seek", P)); assert(first("Hide & Seek")); });
check("3-2", () => { assert.deepEqual(C.search("7Up", P), C.search("7 up", P)); assert.equal(first("7Up")[1], "7 up"); assert.equal(first("7Up")[4], null); });
check(4, () => { const p = first("50-50"); assert.deepEqual([p[0], p[3], p[4], g1(p)], ["8901063016873", 19.4, 62.8, "12.2"]); });
check(5, () => { const p = first("Coke Zero"); assert.equal(p[3], 0); assert.equal(C.spoons(C.grams(p[3], p[4])), 0); });
check(6, () => { const p = first("Limca"); assert.deepEqual([p[4], p[5]], [1000, "ml"]); });
check(7, () => { for (const q of ["Pulse candy", "zzzz", ""]) assert.equal(C.search(q, P).hits.length, 0, q); });

const csv = t => t.trim().split(/\r?\n/).map(l => [...l.matchAll(/("(?:[^"]|"")*"|[^,]*)(,|$)/g)].map(m => m[1].replace(/^"|"$/g, "").replace(/""/g, '"')));
check(8, () => {
  const [, ...body] = csv(read("data/search_expected.csv"));
  assert.equal(body.length, 73);
  assert.deepEqual(body.filter(([q, want]) => (first(q)?.[0] || "") !== want), []);
});

check("8-2", () => {
  assert.equal(first("Tropicana Orange")[1], "Tropicana Orange Delight 180ml");
  assert(!C.search("Marie", P).hits.some(p => /light/i.test(p[1])));
  assert(C.search("Marie Light", P).hits.length);
  assert(C.search("Paper Boat Aam", P).hits.every(p => /mango/i.test(p[1])) && first("Paper Boat Aam"));
  assert(C.search("Aam Papad", P).hits.every(p => /aam/i.test(p[1])));
});

check(9, () => { const g = C.grams(16.2, 180); assert.equal(g.toFixed(2), "29.16"); assert.equal(g.toFixed(1), "29.2"); assert.equal(C.spoons(g).toFixed(1), "7.3"); });
check(10, () => assert.deepEqual([C.perPackMixup(19, 31.7, 60), C.perPackMixup(31.7, 31.7, 60), C.perPackMixup(26.2, 26.2, 100)], [true, false, false]));
check(11, () => {
  for (const s of ["101", "-1", "abc", ""]) assert(C.problems("x", C.toNum(s), 50).sugar, "sugar " + s);
  for (const a of ["0", "2001", "abc", ""]) assert(C.problems("x", 10, C.toNum(a)).amount, "amount " + a);
  assert(C.problems("  ", 10, 50).name);
  assert.deepEqual(C.problems("x", 0, 2000), {});
});
check(12, () => {
  assert.equal(C.fromApi({ status: 0 }), null);
  assert.equal(C.fromApi({ status: 1, product: { product_name: "x", nutriments: {} } }), null);
  assert.deepEqual(C.fromApi({ status: 1, code: "1", product: { product_name: "x", quantity: "2 x 1,5 L", nutriments: { sugars_100g: 5 } } }).slice(3, 6), [5, 3000, "ml"]);
});
check(13, () => {
  const evil = "<img src=x onerror=alert(1)>";
  assert.equal(C.fromApi({ status: 1, product: { product_name: evil, nutriments: { sugars_100g: 1 } } })[1], evil);
  assert(!/innerHTML|outerHTML|insertAdjacentHTML|document\.write/.test(read("app.js") + read("core.js")));
});
check(14, () => {
  let rows = [];
  for (let i = 0; i < 10; i++) rows = C.addRow(rows, { i });
  assert.equal(C.addRow(rows, { i: 10 }), "The board holds 10 products.");
  assert.equal(rows.length, 10);
});
// the * mark is for milk only; the daily limit does count the sugar in juice, fruit drinks and honey
check(15, () => {
  const mark = (name, brand) => P.filter(p => p[1].toLowerCase() === name && p[2].toLowerCase().includes(brand)).map(p => p[7]);
  for (const [name, brand] of [["fanta", "coca"], ["sprite", "sprite"], ["tomato ketchup", "heinz"], ["maaza", ""], ["slice", "slice"], ["frooti", ""], ["real mixed fruit juice", ""], ["classic malt", ""], ["classic salted peanuts", ""], ["tulsi green tea classic", ""]]) { const m = mark(name, brand); assert(m.length && m.every(x => x === 0), name); }
  for (const [name, brand] of [["hide & seek", ""], ["dairy milk", ""], ["vanilla milk shake", ""], ["amul lassi", ""]]) { const m = mark(name, brand); assert(m.length && m.every(x => x === 1), name); }
});
// the key under the board says only what was done: no "on the pack" when every value came from a photo
check(16, () => {
  assert.deepEqual([true, "photo", false, undefined].map(c => C.markOf(c)[0]), ["✓", "(✓)", "○", "○"]);
  assert.equal(C.legend([{ checked: "photo" }]), "(✓) checked on a photo of the pack");
  assert.equal(C.legend([{ checked: false }, { checked: true }]), "✓ checked on the pack   ○ open data, not checked");
  assert.match(read("app.js"), /const example = .*checked: "photo"/);
});
// the Frooti record used in the demo board is the one whose label photo was read on 2026-12-25
check(17, () => {
  const h = C.search("Frooti", P).hits;
  const p = h.find(x => x[0] === "8902579000370");
  assert.deepEqual([p[2], p[3], p[4], p[5]], ["Parle Agro", 15.6, 150, "ml"]);
  assert.equal(C.grams(p[3], 200).toFixed(1), "31.2");
});
// a board travels in a link and comes back the same, so a reviewer opens a finished board in one click
check(18, () => {
  const board = { school: "Govt HS", better: "Water", rows: [
    { name: "Coca-Cola", sugar: 10.6, amount: 250, unit: "ml", milk: 0, checked: true },
    { name: "Hide & Seek <img>", sugar: 31.7, amount: 60, unit: "g", milk: 1, checked: "photo" },
  ] };
  const link = C.boardLink(board);
  assert.match(link, /^#b=[A-Za-z0-9_-]+$/);
  assert.deepEqual(C.boardFromLink(link), board);
  assert.deepEqual(C.boardFromLink(link.slice(1)), board);
  assert(link.length < 300);
});
// a link that lost or gained a character is refused: no half-read board is ever drawn
check(19, () => {
  const link = C.boardLink({ school: "", better: "", rows: [{ name: "x", sugar: 5, amount: 50, unit: "g", milk: 0, checked: false }] });
  for (const bad of ["", "#", "#b=", "#b=zzzz", "#b=" + Buffer.from('[2,"","",[]]').toString("base64url"), "#b=" + Buffer.from('{"rows":[]}').toString("base64url")])
    assert.equal(C.boardFromLink(bad), null, bad);
  for (let i = 3; i < link.length; i++) {                      // one changed letter never slips a board through
    const bad = link.slice(0, i) + (link[i] === "A" ? "B" : "A") + link.slice(i + 1);
    const got = C.boardFromLink(bad);
    assert(got === null || JSON.stringify(got) !== JSON.stringify(C.boardFromLink(link)), bad);
  }
  const rows = n => Array.from({ length: n }, () => ["x", 5, 50, "g", 0, 0]);
  const made = r => "#b=" + Buffer.from(JSON.stringify([1, "", "", r])).toString("base64url");
  assert(C.boardFromLink(made(rows(10))));
  for (const r of [rows(0), rows(11), [["x", 101, 50, "g", 0, 0]], [["x", 5, 0, "g", 0, 0]], [["x", "5", 50, "g", 0, 0]], [["x", 5, 50, "kg", 0, 0]], [["x", 5, 50, "g", 2, 0]], [["x", 5, 50, "g", 0, 3]], [["x", 5, 50, "g", 0]]])
    assert.equal(C.boardFromLink(made(r)), null, JSON.stringify(r));
});
// the board has one scale: rows and the daily-limit lines are placed by axisX alone (the hand-drawn sheet used two)
check(20, () => {
  assert(!/X1 - X0|\* g \/ end/.test(read("app.js")), "app.js must not do its own mapping");
  assert.match(read("app.js"), /const x = g => axisX\(g, end\)/);
  for (const end of [36, 40, 108]) {
    const unit = C.axisX(4, end) - C.BOARD.x0;
    assert.equal(C.axisX(0, end), C.BOARD.x0);
    assert.equal(C.axisX(end, end), C.BOARD.x1);
    for (const g of [1, 17, 21, 26, 30, 35.9]) assert(Math.abs(C.axisX(g, end) - (C.BOARD.x0 + unit * g / 4)) < 1e-9, `${g} of ${end}`);
  }
});

// pack sizes read in the browser code agree with the ones build_data.py wrote
assert.deepEqual([C.packSize("250 ml"), C.packSize("4 x 25 g"), C.packSize("1kg"), C.packSize("")], [[250, "ml"], [100, "g"], [1000, "g"], [null, null]]);
assert.equal(C.axisEnd(29), 36);
assert.equal(C.axisEnd(107), 108);
console.log(`${n} checks passed`);

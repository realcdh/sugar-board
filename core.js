// Pure functions only. No DOM.
const SPOON = 4;
const AGE_LINES = [["4-6", 17], ["7-9", 21], ["10-12", 26], ["13-18", 30]];
const MAX_ROWS = 10;
// keep the same words as MILK in build_data.py
const MILK = /milk|\blassi|shake|curd|yogh?urt|ice cream|chocolate/i;
// "light" counts only as a whole word: inside a word it hid every "Delight" product
const DIET = /zero|diet|nosugar|sugarfree|noaddedsugar/;
const diet = w => DIET.test(w.join("")) || w.includes("light");

const fold = t => t.normalize("NFKD").replace(/[^\x00-\x7f]/g, "").toLowerCase();
const words = t => (fold(t).replace(/'/g, "").match(/[a-z]+|[0-9]+/g) || []).filter(w => w !== "and");

// 2 = the words are exactly the query, 1 = the query stands in them on word edges, 0 = no
function phrase(k, w) {
  if (w.join("") === k) return 2;
  for (let i = 0; i < w.length; i++) {
    let s = "";
    for (let j = i; j < w.length; j++) if ((s += w[j]) === k) return 1;
  }
  return 0;
}
// 0 name is the query, 1 name holds it, 2 brand + name hold it or all its words, 3 all words as prefixes, null no match
function tier(r, t, k) {
  const p = phrase(k, r.wn);
  if (p) return 2 - p;
  const w = r.wb.concat(r.wn);
  if (phrase(k, w) || t.every(x => w.includes(x))) return 2;
  return t.every(x => x.length <= 1 || w.some(y => y.startsWith(x))) && k.length > 2 ? 3 : null;
}

const median = v => { const a = [...v].sort((x, y) => x - y), n = a.length >> 1; return a.length % 2 ? a[n] : (a[n - 1] + a[n]) / 2; };
const single = r => !!r[4] && (r[5] === "ml" ? r[4] >= 100 && r[4] <= 400 : r[4] >= 10 && r[4] <= 100);

const cache = new WeakMap();
function prepare(list) {
  if (!cache.has(list)) cache.set(list, list.map(p => ({ p, wn: words(p[1]), wb: words(p[2]) })));
  return cache.get(list);
}

// {hits: records best first, median, low, high}
function search(text, list) {
  const t = words(text), k = t.join(""), none = { hits: [], median: null };
  if (!t.length) return none;
  let C = [];
  for (const r of prepare(list)) { const x = tier(r, t, k); if (x !== null) C.push([x, r]); }
  if (!diet(t)) C = C.filter(([, r]) => !diet(r.wn));
  // "aam" is Hindi for mango; packs mostly print the English word
  if (!C.length) return t.includes("aam") ? search(t.map(x => x === "aam" ? "mango" : x).join(" "), list) : none;
  const top = C.reduce((m, [x]) => Math.min(m, x), 9);
  const G = C.filter(([x]) => x <= Math.max(top, 1)).map(([, r]) => r);
  let v = G.filter(r => !r.p[6] && r.p[3] > 0).map(r => r.p[3]);
  if (!v.length) v = G.map(r => r.p[3]);
  const m = median(v), near = s => Math.abs(s - m) <= Math.max(.1 * m, .5);
  const key = new Map(G.map(r => [r, [r.p[6], !near(r.p[3]), !single(r.p), !r.p[4], r.wn.join("").length, r.p[0]]]));
  G.sort((a, b) => {
    const x = key.get(a), y = key.get(b);
    for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1;
    return 0;
  });
  const all = G.map(r => r.p[3]);
  return { hits: G.map(r => r.p), median: m, low: Math.min(...all), high: Math.max(...all) };
}

const grams = (s100, qty) => s100 * qty / 100;
const spoons = g => g / SPOON;

function perPackMixup(typed, data, qty) {
  if (!(qty > 0) || (qty >= 90 && qty <= 110)) return false;
  const close = x => Math.abs(typed - x) <= .05 * x;
  return (close(data * qty / 100) || close(data * 100 / qty)) && Math.abs(typed - data) > .1 * data;
}

// same reading of the size text as pack() in build_data.py
function packSize(text) {
  const m = String(text || "").toLowerCase().replace(/,/g, ".").match(/(?:(\d+)\s*[x*×]\s*)?(\d+(?:\.\d+)?)\s*(kg|g|gm|gms|grams?|mg|l|lt|ltr|litres?|liters?|ml|cl)(?![\p{L}\p{N}_])/u);
  if (!m) return [null, null];
  const n = Number(m[1] || 1), v = Number(m[2]), u = m[3];
  const k = ["kg", "l", "lt", "ltr"].includes(u) || /^(litre|liter)/.test(u) ? 1000 : u === "cl" ? 10 : u === "mg" ? .001 : 1;
  return [n * v * k, "lc".includes(u[0]) || u === "ml" ? "ml" : "g"];
}

// Open Food Facts v2 product answer -> a record like the ones in products.js, or null
function fromApi(json) {
  const p = json && json.status !== 0 && json.product;
  if (!p) return null;
  const raw = p.nutriments && p.nutriments.sugars_100g;
  const s = raw === "" || raw == null ? NaN : Number(raw);
  if (!Number.isFinite(s)) return null;
  const name = String(p.product_name || "").trim();
  const [q, u] = packSize(p.quantity);
  return [String(json.code || p.code || ""), name, String(p.brands || "").split(",")[0].trim(), s, q, u, s < 0 || s > 100 ? 1 : 0, MILK.test(name) ? 1 : 0];
}

// typed text -> number; anything that is not a plain number is NaN
const toNum = t => /^\s*-?(\d+([.,]\d*)?|[.,]\d+)\s*$/.test(t) ? Number(String(t).trim().replace(",", ".")) : NaN;

// why a row cannot go on the board, per field; empty object = fine
function problems(name, sugar, amount) {
  const e = {};
  if (!String(name).trim()) e.name = "Enter the product name.";
  if (!(sugar >= 0 && sugar <= 100)) e.sugar = "Enter a number from 0 to 100.";
  if (!(amount > 0 && amount <= 2000)) e.amount = "Enter a number above 0, up to 2,000.";
  return e;
}

// new list, or the refusal text
function addRow(rows, row) {
  return rows.length >= MAX_ROWS ? "The board holds 10 products." : [...rows, row];
}

// how a value was checked: true = on the pack, "photo" = on a photo of the pack, anything else = nobody checked it
const MARKS = [["✓", "checked on the pack"], ["(✓)", "checked on a photo of the pack"], ["○", "open data, not checked"]];
const markOf = c => MARKS[c === true ? 0 : c === "photo" ? 1 : 2];
// only the marks that stand on this board, so the key never claims a check nobody made
const legend = rows => MARKS.filter(m => !rows.length || rows.some(r => markOf(r.checked) === m)).map(m => m.join(" ")).join("   ");

const axisEnd = biggest => Math.ceil(Math.max(36, biggest) / SPOON) * SPOON;

if (typeof module !== "undefined") module.exports = { words, tier, search, grams, spoons, perPackMixup, fromApi, packSize, toNum, problems, addRow, axisEnd, markOf, legend, MILK };

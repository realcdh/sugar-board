// Screen wiring. Names from data or from the user only ever go in through textContent.
const $ = id => document.getElementById(id);
const KEY = "sugar-board";
const BETTER = "Water, plain milk, fresh fruit";
// the example values were read from photos of the packs, not from packs in hand
const example = (name, sugar, amount, unit, milk = 0) => ({ name, sugar, amount, unit, milk, checked: "photo" });
const EXAMPLES = [
  example("Winkin' Cow chocolate shake", 16.2, 180, "ml", 1),
  example("Coca-Cola", 10.6, 250, "ml"),
  example("Hide & Seek", 31.7, 60, "g", 1),
  example("Nabati wafer", 32, 30, "g"),
  example("Haldiram's Khatta Meetha", 13.1, 23, "g"),
  example("Lay's Spanish Tomato Tango", 5.6, 26.5, "g"),
];

let state = { rows: [...EXAMPLES], example: true, school: "", better: BETTER };
try {
  const s = JSON.parse(localStorage.getItem(KEY));
  if (s) {
    if (!s.rows.every(r => !Object.keys(problems(r.name, r.sugar, r.amount)).length)) throw 0;
    state = { rows: s.rows.slice(0, 10), example: !!s.example, school: String(s.school ?? ""), better: String(s.better ?? BETTER) };
  }
} catch { /* unreadable: start with the examples */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage off: the board still works */ } };

// a board that arrived in a link wins over the stored one, so a reviewer opens a finished board
const shared = boardFromLink(location.hash);
if (shared) { state = { ...shared, example: false }; save(); }

function el(tag, text, attrs = {}) {
  const e = document.createElement(tag);
  e.textContent = text;
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  return e;
}
const fix = n => String(Math.round(n * 100) / 100);

/* ---------- 1 Find ---------- */
let rec = null;        // the record behind the form, null = hand entry
let edited = false;    // a prefilled number was changed, or there is nothing prefilled
let lookup = 0;        // only the newest barcode answer counts

const isCode = t => /^\d{8,14}$/.test(t);
const size = p => p[4] ? fix(p[4]) + (p[5] === "?" ? "" : " " + p[5]) : "";

function list(hits) {
  $("hits").replaceChildren(...hits.slice(0, 8).map(p => {
    const li = el("li", "");
    const b = el("button", [p[1], p[2], size(p), `${fix(p[3])} g per 100 ${p[5] === "ml" ? "ml" : "g"}`].filter(Boolean).join(" · "), { type: "button" });
    b.onclick = () => { open(p); $("name").focus(); };
    li.append(b);
    return li;
  }));
}

function noResult(name) {
  $("found").textContent = "Not in the open data. Copy two numbers from the pack.";
  open(null, name);
}

$("q").addEventListener("input", () => {
  const t = $("q").value.trim();
  lookup++;
  $("found").textContent = "";
  list([]);
  if (t.length < 2 || (/^\d+$/.test(t) && t.length < 8)) { $("check").hidden = true; return; }
  if (isCode(t)) {
    const p = PRODUCTS.find(p => p[0] === t);
    if (p) { list([p]); open(p); } else $("check").hidden = true;
    return;
  }
  const r = search(t, PRODUCTS);
  if (!r.hits.length) return noResult(t);
  $("check").hidden = true;
  $("found").textContent = `${r.hits.length} record${r.hits.length > 1 ? "s" : ""}, ${fix(r.low)}${r.high > r.low ? ` to ${fix(r.high)}` : ""} g per 100. Packs differ, so check yours.${r.hits.length > 8 ? " First 8 shown. Add the brand or flavour to narrow it." : ""}`;
  list(r.hits);
});

// a barcode that is not bundled is asked for once, on Enter or on leaving the field
$("q").addEventListener("change", async () => {
  const code = $("q").value.trim();
  if (!isCode(code) || PRODUCTS.some(p => p[0] === code)) return;
  const mine = ++lookup;
  $("found").textContent = "Looking up the barcode…";
  let p = null;
  try {
    const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=code,product_name,brands,quantity,nutriments`, { signal: AbortSignal.timeout(6000) });
    p = fromApi(await res.json());
  } catch { /* offline, slow or not JSON: hand entry */ }
  if (mine !== lookup) return;
  if (!p) return noResult("");
  $("found").textContent = "";
  list([p]);
  open(p);
});

/* ---------- 2 Check the pack ---------- */
function open(p, typedName = "") {
  rec = p;
  edited = !p;
  const q = p && p[4], sharing = !!p && (!q || q > (p[5] === "ml" ? 400 : 100));
  $("name").value = p ? p[1] : typedName;
  $("sugar").value = p ? fix(p[3]) : "";
  $("amount").value = p && !sharing ? fix(q) : "";
  $("unit").value = p && p[5] === "ml" ? "ml" : "g";
  $("sharing").hidden = !sharing;
  $("mismatch").hidden = !(p && p[6]);
  for (const f of ["name", "sugar", "amount"]) { $("e-" + f).textContent = ""; $(f).removeAttribute("aria-invalid"); }
  $("full").textContent = "";
  $("check").hidden = false;
  refresh();
}

function refresh() {
  $("no").disabled = edited;
  $("mixup").hidden = !(rec && perPackMixup(toNum($("sugar").value), rec[3], rec[4] || toNum($("amount").value)));
}
// changing the sugar number or the unit means it is no longer open data, so only the two "matches" buttons are left.
// The amount is the reader's own portion and can change freely.
$("sugar").addEventListener("input", () => { edited = true; refresh(); });
$("amount").addEventListener("input", refresh);
$("amount").addEventListener("focus", () => $("amount").select());
$("unit").addEventListener("change", () => { if (rec && $("sharing").hidden) edited = true; refresh(); });

function add(checked) {
  const name = $("name").value.trim(), sugar = toNum($("sugar").value), amount = toNum($("amount").value);
  const e = problems(name, sugar, amount);
  for (const f of ["name", "sugar", "amount"]) {
    $("e-" + f).textContent = e[f] || "";
    e[f] ? $(f).setAttribute("aria-invalid", "true") : $(f).removeAttribute("aria-invalid");
  }
  if (Object.keys(e).length) return $(Object.keys(e)[0]).focus();
  const milk = (rec && rec[7]) || MILK.test(name) ? 1 : 0;
  const rows = addRow(state.example ? [] : state.rows, { name, sugar, amount, unit: $("unit").value, milk, checked });
  if (typeof rows === "string") return void ($("full").textContent = rows);
  state.rows = rows;
  state.example = false;
  save();
  render();
  $("check").hidden = true;
  $("q").value = "";
  $("found").textContent = "";
  list([]);
  $("q").focus();
}
$("pack").addEventListener("submit", e => { e.preventDefault(); add(true); });
$("photo").addEventListener("click", () => add("photo"));
$("no").addEventListener("click", () => add(false));

/* ---------- 3 The board ---------- */
const NS = "http://www.w3.org/2000/svg";
const ACCENT = "#c2185b";
const DASH = ["", "16 9", "3 7", "16 7 3 7"];

function s(tag, attrs, text, parent = $("board")) {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (text != null) e.textContent = text;
  parent.append(e);
  return e;
}
// shorten until it fits, after it is in the page so it can be measured
function fit(node, width, tail = "") {
  let t = node.textContent.slice(0, node.textContent.length - tail.length);
  while (node.getComputedTextLength() > width && t.length > 1) node.textContent = (t = t.slice(0, -1)).trimEnd() + "…" + tail;
}

function render() {
  const board = $("board");
  board.replaceChildren();
  const rows = [...state.rows].sort((a, b) => grams(b.sugar, b.amount) - grams(a.sugar, a.amount));
  const end = axisEnd(Math.max(0, ...rows.map(r => grams(r.sugar, r.amount))));
  const X0 = BOARD.x0, X1 = BOARD.x1, TOP = 232, BOTTOM = 832;
  const x = g => axisX(g, end);
  const unitW = x(SPOON) - X0;
  const rowH = Math.min(84, (BOTTOM - TOP) / Math.max(rows.length, 1));

  s("rect", { width: 1587, height: 1123, fill: "#fff" });
  s("g", { fill: "#111", "font-family": 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif' }, null);
  const root = board.lastChild;
  const text = (px, py, t, size, extra = {}) => s("text", { x: px, y: py, "font-size": size, ...extra }, t, root);

  text(48, 82, "How much sugar is in what we buy?", 54, { "font-weight": 800 });
  if (state.school.trim()) fit(text(1539, 80, state.school.trim(), 32, { "text-anchor": "end" }), 560);
  s("line", { x1: 48, x2: 1539, y1: 106, y2: 106, stroke: "#111", "stroke-width": 3 }, null, root);

  // one spoon shape in a 100 x 30 box, bowl first
  const defs = s("defs", {}, null, root);
  const spoon = s("g", { id: "spoon" }, null, defs);
  s("ellipse", { cx: 20, cy: 15, rx: 19, ry: 14 }, null, spoon);
  s("path", { d: "M36 12 L90 10 Q97 10 97 15 Q97 20 90 20 L36 18 Z" }, null, spoon);

  const size = Math.min(26, rowH * .42);
  const sx = unitW / 100, sy = Math.max(.4, Math.min(sx, rowH * .72 / 30));   // floor keeps a very long row visible
  rows.forEach((r, i) => {
    const mid = TOP + rowH * i + rowH / 2, g = grams(r.sugar, r.amount), n = spoons(g);
    if (i) s("line", { x1: 48, x2: 1539, y1: mid - rowH / 2, y2: mid - rowH / 2, stroke: "#ddd" }, null, root);
    const tail = ` (${fix(r.amount)} ${r.unit})${r.milk ? " *" : ""}`;
    const full = text(48, mid + size * .36, r.name + tail, size, { "font-weight": 600 });
    if (full.getComputedTextLength() > 390) {   // too long for one line: amount goes under the name
      full.textContent = r.name;
      full.setAttribute("y", mid - 2);
      fit(full, 390);
      text(48, mid + size * .9, tail.trim(), size * .8);
    }
    text(470, mid + size * .4, markOf(r.checked)[0], size * (r.checked === "photo" ? 1.05 : 1.25), { "text-anchor": "middle", "font-weight": 700 });
    for (let k = 0; k < Math.ceil(n - 1e-9); k++) {
      const part = Math.min(1, n - k), left = X0 + k * unitW;
      const use = { href: "#spoon", transform: `translate(${left} ${mid - 15 * sy}) scale(${sx} ${sy})` };
      if (part < 1 - 1e-9) {
        s("rect", { x: 0, y: 0, width: part * 100, height: 30 }, null, s("clipPath", { id: "cut" + i }, null, defs));
        use["clip-path"] = `url(#cut${i})`;
      }
      s("use", use, null, root);
    }
    text(1539, mid + size * .36, g === 0 ? "0 g" : `${g.toFixed(1)} g · ${n.toFixed(1)} tsp`, size, { "text-anchor": "end", "font-weight": 700 });
  });

  // age lines cross every row; each label sits right of its own line, one step lower than the last, so no line cuts a label
  AGE_LINES.forEach(([age, g], i) => {
    const y = 138 + i * 26;
    text(x(g) + 8, y, `Ages ${age}: ${g} g a day`, 21, { "font-weight": 700, fill: ACCENT });
    s("line", { x1: x(g), x2: x(g), y1: y - 16, y2: BOTTOM, stroke: ACCENT, "stroke-width": 4, "stroke-dasharray": DASH[i] }, null, root);
  });

  s("line", { x1: X0, x2: X1, y1: BOTTOM + 6, y2: BOTTOM + 6, stroke: "#111", "stroke-width": 2 }, null, root);
  const step = SPOON * Math.ceil(end / SPOON / 12);
  for (let g = 0; g <= end; g += step) {
    s("line", { x1: x(g), x2: x(g), y1: BOTTOM + 6, y2: BOTTOM + 13, stroke: "#111", "stroke-width": 2 }, null, root);
    text(x(g), BOTTOM + 33, `${g} g`, 17, { "text-anchor": "middle" });
  }
  text(48, BOTTOM + 33, "1 teaspoon = 4 g", 22, { "font-weight": 700 });

  for (const bx of [48, 807]) s("rect", { x: bx, y: 884, width: 732, height: 128, rx: 10, fill: "none", stroke: "#111", "stroke-width": 3 }, null, root);
  text(68, 920, "Too much sugar raises the risk of", 25, { "font-weight": 800 });
  text(68, 958, "type 2 diabetes · obesity · dental problems", 27);
  text(68, 996, "Source: CBSE circular Acad-26/2025", 17);
  text(827, 920, "Better choices here", 25, { "font-weight": 800 });
  fit(text(827, 966, state.better.trim() || BETTER, 27), 692);

  text(48, 1042, legend(rows), 19, { "font-weight": 700, style: "white-space:pre" });
  text(48, 1070, "Total sugars. * may include milk's own sugar, which the limit does not count. Sugar in juice and honey does count.", 19);
  text(48, 1098, "Daily limit lines, our calculation: 5% of daily energy (ICMR-NIN) ÷ 4 kcal per g. Lower of girls and boys from age 10.", 19);
  text(1539, 1098, "Data: Open Food Facts (ODbL)", 19, { "text-anchor": "end" });

  board.setAttribute("aria-label", "Sugar board. " + (rows.map(r => `${r.name}, ${fix(r.amount)} ${r.unit}: ${grams(r.sugar, r.amount).toFixed(1)} g of sugar, ${markOf(r.checked)[1]}`).join(". ") || "No products yet") + ". Daily limit lines: 17, 21, 26 and 30 g.");

  $("examples").hidden = !state.example;
  $("rows").replaceChildren(...rows.map(r => {
    const li = el("li", "");
    const b = el("button", "Remove", { type: "button", "aria-label": "Remove " + r.name });
    b.onclick = () => {
      state.rows = state.rows.filter(o => o !== r);
      save();
      render();
      $("full").textContent = "";
      $("school").focus();
    };
    li.append(el("span", r.name), b);
    return li;
  }));
}

for (const f of ["school", "better"]) {
  $(f).value = state[f];
  $(f).addEventListener("input", () => { state[f] = $(f).value; save(); render(); });
}
$("own").addEventListener("click", () => { state.rows = []; state.example = false; save(); render(); $("q").focus(); });
$("print").addEventListener("click", () => window.print());
$("share").addEventListener("click", async () => {
  const url = location.origin + location.pathname + boardLink(state);
  history.replaceState(null, "", url);
  $("link").hidden = $("l-link").hidden = false;
  $("link").value = url;
  $("link").select();
  try { await navigator.clipboard.writeText(url); $("share").textContent = "Link copied"; }
  catch { $("share").textContent = "Copy the link above"; }   // clipboard refused: the box still holds it
});
$("fromlink").hidden = !shared;
render();

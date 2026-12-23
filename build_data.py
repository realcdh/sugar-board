"""Make products.js from the Open Food Facts India extract.
python3 -I build_data.py [off_india.csv.gz]      (the source file is only read)"""
import sys, csv, gzip, re, json, os
here = os.path.dirname(os.path.abspath(__file__))
src = sys.argv[1] if len(sys.argv) > 1 else os.path.join(here, "data/off_india_20261223.csv.gz")

def num(s):
    try: v = float(s); return v if v == v and abs(v) != float("inf") else None
    except ValueError: return None
def pack(r):
    """grams or ml in one pack, from the parsed field, else from the text"""
    q = r["quantity"].lower().replace(",", ".")
    m = re.search(r"(?:(\d+)\s*[x*×]\s*)?(\d+(?:\.\d+)?)\s*(kg|g|gm|gms|grams?|mg|l|lt|ltr|litres?|liters?|ml|cl)\b", q)
    if m:
        n, v, u = int(m[1] or 1), float(m[2]), m[3]
        k = 1000 if u in ("kg","l","lt","ltr") or u.startswith(("litre","liter")) else 10 if u == "cl" else .001 if u == "mg" else 1
        return n*v*k, ("ml" if u[0] in "lc" or u == "ml" else "g")
    v = num(r["product_quantity"])
    return (v, "?") if v and v > 0 else (None, None)
def faults(r):
    s, a, c, k = (num(r[x]) for x in ("sugars_100g","added-sugars_100g","carbohydrates_100g","energy-kcal_100g"))
    f = []
    if s is not None:
        if not 0 <= s <= 100: f.append("range")
        if c is not None and s > c + 1: f.append("sugar>carbohydrate")
        if k is not None and s*4 > k*1.1 + 5: f.append("sugar energy>total energy")
        if a is not None and a > s + 1: f.append("added>total")
    return f
# matched against the whole category text, which includes "Plant-based foods and beverages", so staples such as bread and spices are in too
CAT = re.compile(r"beverage|drink|soda|juice|snack|biscuit|cookie|chocolate|cand|confection|cake|ice cream|dessert|noodle|chips|crisps|breakfast cereal|namkeen|wafer", re.I)
# keep the same words as MILK in core.js. Only milk: the WHO limit leaves out the sugar milk has by itself,
# but it does count the sugar in juice, fruit drinks and honey, so those get no mark
MILK = re.compile(r"milk|\blassi|shake|curd|yogh?urt|ice cream|chocolate", re.I)
NOT_MILK = re.compile(r"substitute|alternative|plant-milk|cocoa and chocolate powders", re.I)   # categories that hold these words without milk

R, seen = [], set()
with gzip.open(src, "rt", encoding="utf-8") as f:
    for r in csv.DictReader(f):
        s = num(r["sugars_100g"])
        if r["code"] in seen or s is None or not r["product_name"].strip() or not CAT.search(r["categories_en"] or ""): continue
        seen.add(r["code"]); q, u = pack(r)
        name = r["product_name"].strip()
        cats = ",".join(c for c in r["categories_en"].split(",") if not NOT_MILK.search(c))
        R.append([r["code"], name, r["brands"].split(",")[0].strip(), s, q, u, int(bool(faults(r))), int(bool(MILK.search(name + " " + cats)))])
with open(os.path.join(here, "products.js"), "w", encoding="utf-8") as f:
    f.write("// Data from Open Food Facts contributors, https://world.openfoodfacts.org, ODbL 1.0. See DATA_LICENSE.md.\n")
    f.write("const PRODUCTS=" + json.dumps(R, ensure_ascii=False, separators=(",", ":")) + ";\n")
size = os.path.getsize(os.path.join(here, "products.js"))
print("records", len(R), "bytes", size, "gzip", len(gzip.compress(open(os.path.join(here, "products.js"), "rb").read())))

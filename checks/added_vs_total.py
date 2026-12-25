"""How close total sugars are to added sugars on the drinks the board counts.
The daily lines come from a free-sugar recommendation, but the board draws total sugars.
This measures the gap on the same 218 no-milk, no-chocolate single-serve drinks of 11_snack_counts.py.
python3 -I 13_added_vs_total.py off_india.csv.gz OUTDIR"""
import sys, csv, gzip, re, os, json, statistics
src, out = sys.argv[1:3]
base = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "04_coverage.py"), encoding="utf-8").read()
exec("def num" + base.split("def num")[1].split("rows = ")[0])
UMBRELLA = re.compile(r"plant-based foods and beverages|beverages and beverages preparations|cocoa and chocolate powders", re.I)
DRINK = re.compile(r"beverage|drink|soda|juice", re.I)
MILK = re.compile(r"milk|\blassi|shake|curd|yogh?urt|ice cream|chocolate", re.I)
def snack(r):
    cats = [c.strip() for c in (r["categories_en"] or "").split(",")]
    hit = [c for c in cats if CAT.search(c) and not UMBRELLA.fullmatch(c)]
    return bool(hit) and (pack(r)[1] == "ml" or not all(DRINK.search(c) for c in hit))
def one(r):
    q, u = pack(r)
    return q and not faults(r) and (100 <= q <= 400 if u == "ml" else 10 <= q <= 100)
seen, S = set(), []
for r in csv.DictReader(gzip.open(src, "rt", encoding="utf-8")):
    if r["code"] in seen: continue
    seen.add(r["code"])
    if num(r["sugars_100g"]) is None or not r["product_name"].strip() or not CAT.search(r["categories_en"] or ""): continue
    if one(r) and snack(r): S.append(r)
D = [r for r in S if pack(r)[1] == "ml" and not MILK.search(r["product_name"] + " " + r["categories_en"])]
both = [(num(r["sugars_100g"]), num(r["added-sugars_100g"]), r["product_name"]) for r in D if num(r["added-sugars_100g"]) is not None]
equal = [b for b in both if abs(b[0] - b[1]) <= 0.05]
share = sorted(b[1] / b[0] for b in both if b[0] > 0)
res = dict(drinks_no_milk=len(D), with_added_value=len(both), added_equals_total=len(equal),
           median_added_share=round(statistics.median(share), 3) if share else None,
           min_added_share=round(min(share), 3) if share else None,
           over_17_total=sum(1 for r in D if num(r["sugars_100g"]) * pack(r)[0] / 100 > 17),
           over_17_added=sum(1 for r in D if num(r["added-sugars_100g"]) is not None
                             and num(r["added-sugars_100g"]) * pack(r)[0] / 100 > 17),
           over_17_total_among_with_added=sum(1 for r in D if num(r["added-sugars_100g"]) is not None
                             and num(r["sugars_100g"]) * pack(r)[0] / 100 > 17))
print(json.dumps(res, indent=1))
json.dump(res, open(os.path.join(out, "added_vs_total.json"), "w"), indent=1)

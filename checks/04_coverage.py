"""Experiment 1: can a board be filled from open data?
python3 -I 04_coverage.py off_india.csv.gz common50.csv OUTDIR"""
import sys, csv, gzip, re, os, json, statistics as st
src, c50, out = sys.argv[1:4]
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
CAT = re.compile(r"beverage|drink|soda|juice|snack|biscuit|cookie|chocolate|cand|confection|cake|ice cream|dessert|noodle|chips|crisps|breakfast cereal|namkeen|wafer", re.I)
rows = list(csv.DictReader(gzip.open(src, "rt", encoding="utf-8")))
seen, R = set(), []
for r in rows:
    if r["code"] in seen: continue
    seen.add(r["code"]); r["pack"], r["unit"] = pack(r); r["s"] = num(r["sugars_100g"]); r["a"] = num(r["added-sugars_100g"])
    r["f"] = faults(r); r["txt"] = (r["brands"] + " " + r["product_name"]).lower().replace("’", "'"); R.append(r)
def rep(name, L):
    n = len(L); s = [r for r in L if r["s"] is not None]; u = [r for r in s if r["pack"]]; ok = [r for r in u if not r["f"]]
    d = dict(n=n, sugar=len(s), added=sum(r["a"] is not None for r in L), pack=sum(bool(r["pack"]) for r in L), both=len(u), flagged_of_sugar=sum(bool(r["f"]) for r in s), usable=len(ok))
    print(name, d); return d
res = {"all India": rep("all India", R)}
S = [r for r in R if CAT.search(r["categories_en"])]
res["snacks and drinks"] = rep("snacks and drinks", S)
one = [r for r in S if r["s"] is not None and r["pack"] and not r["f"] and ((r["unit"]=="ml" and 100<=r["pack"]<=400) or (r["unit"]!="ml" and 10<=r["pack"]<=100))]
g = [r["s"]*r["pack"]/100 for r in one]
res["single packs"] = dict(n=len(g), median=st.median(g), q=st.quantiles(g, n=4), over17=sum(x>17 for x in g), over25=sum(x>25 for x in g))
print("single packs", res["single packs"])
T = []
for c in csv.DictReader(open(c50, encoding="utf-8")) if False else [l.rstrip("\n").split(",", 1) for l in open(c50, encoding="utf-8")][1:]:
    rx = re.compile(c[1]); m = [r for r in R if rx.search(r["txt"])]
    s = [r["s"] for r in m if r["s"] is not None]; ok = [r["s"] for r in m if r["s"] is not None and not r["f"]]
    T.append(dict(name=c[0], records=len(m), with_sugar=len(s), clean=len(ok), clean_and_pack=sum(r["s"] is not None and not r["f"] and bool(r["pack"]) for r in m),
        min=min(s, default=""), median=round(st.median(ok),1) if ok else "", max=max(s, default="")))
with open(os.path.join(out, "common50_coverage.csv"), "w", newline="", encoding="utf-8") as f:
    w = csv.DictWriter(f, T[0].keys()); w.writeheader(); w.writerows(T)
for t in T: print(*t.values(), sep="\t")
res["common50"] = dict(n=len(T), found=sum(t["records"]>0 for t in T), sugar=sum(t["with_sugar"]>0 for t in T), usable=sum(t["clean_and_pack"]>0 for t in T))
print(res["common50"]); json.dump(res, open(os.path.join(out, "coverage.json"), "w"), indent=1)

"""Every number in the one-page idea PDF, recomputed from the data in this repository.

It reads data/off_india_20261223.csv.gz, data/label_check.csv and products.js, prints
claim / expected / computed for each figure, and exits 1 if any of them disagrees.
No arguments, no installs, standard library only:

    python3 -I checks/reproduce.py
"""
import csv, gzip, json, os, re, statistics, sys

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)
DATA = os.path.join(REPO, "data", "off_india_20261223.csv.gz")

# num, pack, faults and CAT are read from 04_coverage.py, the script that wrote the first counts
exec("def num" + open(os.path.join(HERE, "04_coverage.py"), encoding="utf-8").read().split("def num")[1].split("rows = ")[0])

UMBRELLA = re.compile(r"plant-based foods and beverages|beverages and beverages preparations|cocoa and chocolate powders", re.I)
DRINK = re.compile(r"beverage|drink|soda|juice", re.I)
MILK = re.compile(r"milk|\blassi|shake|curd|yogh?urt|ice cream|chocolate", re.I)   # as in core.js and build_data.py


def snack(r):
    cats = [c.strip() for c in (r["categories_en"] or "").split(",")]
    hit = [c for c in cats if CAT.search(c) and not UMBRELLA.fullmatch(c)]
    return bool(hit) and (pack(r)[1] == "ml" or not all(DRINK.search(c) for c in hit))


def single(r):
    q, u = pack(r)
    return q and not faults(r) and (100 <= q <= 400 if u == "ml" else 10 <= q <= 100)


def load():
    seen, named, S = set(), 0, []
    for r in csv.DictReader(gzip.open(DATA, "rt", encoding="utf-8")):
        if r["code"] in seen:
            continue
        seen.add(r["code"])
        if num(r["sugars_100g"]) is None or not r["product_name"].strip() or not CAT.search(r["categories_en"] or ""):
            continue
        named += 1
        if single(r) and snack(r):
            S.append(r)
    return named, S


grams = lambda r, field="sugars_100g": num(r[field]) * pack(r)[0] / 100

named, S = load()
drinks = [r for r in S if pack(r)[1] == "ml"]
no_milk = [r for r in S if not MILK.search(r["product_name"] + " " + r["categories_en"])]
dnm = [r for r in drinks if not MILK.search(r["product_name"] + " " + r["categories_en"])]
added = [r for r in dnm if num(r["added-sugars_100g"]) is not None]
share = sorted(num(r["added-sugars_100g"]) / num(r["sugars_100g"]) for r in added if num(r["sugars_100g"]) > 0)

label = list(csv.DictReader(open(os.path.join(REPO, "data", "label_check.csv"), encoding="utf-8")))
comparable = [r for r in label if r["sugars_100g_pack"].strip()]
near = lambda a, b: abs(a - b) <= max(.1 * b, .5)                      # the tolerance fixed before comparing
added_pairs = [r for r in label if r["added_open_data"].strip() and r["added_pack"].strip()]

products = os.path.join(REPO, "products.js")
rows_in_page = open(products, encoding="utf-8").read().count('],["') + 1

# ICMR-NIN daily energy need, the lower of girls and boys from age 10, 13 to 15 for the 13 to 18 group
KCAL = {"4-6": 1360, "7-9": 1700, "10-12": 2090, "13-18": 2400}
line = lambda kcal: round(kcal * .05 / 4)

CLAIMS = [
    ("5,625 packaged foods and drinks in the page", 5625, named),
    ("product records shipped in products.js", 5625, rows_in_page),
    ("1,270 single-serve snacks and drinks", 1270, len(S)),
    ("of them, ready drinks", 325, len(drinks)),
    ("two in three drinks over the 17 g line: 219 of 325", (219, 325), (sum(grams(r) > 17 for r in drinks), len(drinks))),
    ("single-serve without milk or chocolate", 913, len(no_milk)),
    ("still two in three without milk: 146 of 218", (146, 218), (sum(grams(r) > 17 for r in dnm), len(dnm))),
    ("at the WHO 10% line of 34 g, 29 of those 218", (29, 218), (sum(grams(r) > 34 for r in dnm), len(dnm))),
    ("170 of the 218 also carry an added-sugar value", 170, len(added)),
    ("median added share of total sugars", 0.905, round(statistics.median(share), 3)),
    ("added sugar is the whole of the total on 67", 67, sum(abs(num(r["added-sugars_100g"]) - num(r["sugars_100g"])) <= .05 for r in added)),
    ("over the line on added sugar instead of total: 116 to 85", (116, 85),
     (sum(grams(r) > 17 for r in added), sum(grams(r, "added-sugars_100g") > 17 for r in added))),
    ("48 pack photos read, 43 comparable", (48, 43), (len(label), len(comparable))),
    ("total sugar right in 40 of the 43", 40, sum(r["right"] == "True" for r in comparable)),
    ("added sugar right in only 26 of 33", (26, 33),
     (sum(near(float(r["added_open_data"]), float(r["added_pack"])) for r in added_pairs), len(added_pairs))),
    ("daily lines: 17, 21, 26 and 30 g (ICMR-NIN kcal x 5% / 4)", [17, 21, 26, 30], [line(k) for k in KCAL.values()]),
]

bad = 0
print(f"{'claim':<58}{'in the PDF':>22}{'computed here':>22}")
for name, want, got in CLAIMS:
    want, got = (list(want) if isinstance(want, tuple) else want), (list(got) if isinstance(got, tuple) else got)
    ok = want == got
    bad += not ok
    print(f"{name:<58}{str(want):>22}{str(got):>22}  {'ok' if ok else 'DIFFERS'}")
print(f"\n{len(CLAIMS) - bad} of {len(CLAIMS)} figures reproduced from the data in this repository")
if bad:
    sys.exit(1)
json.dump({n: g for n, _, g in CLAIMS}, open(os.path.join(HERE, "reproduce.json"), "w"), indent=1, default=str)

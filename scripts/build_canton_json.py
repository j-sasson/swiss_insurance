"""Split the normalised premium CSV into one compact JSON per canton for the browser.

Usage: python3 -I scripts/build_canton_json.py data/premiums_2027.csv public/data/premiums
Input columns: canton, region, age_class, model, insurer, product, subgroup, deductible, accident, monthly_premium, page
Output public/data/premiums/<CANTON>.json:
  {year, canton, source, insurers: {id: name},
   rows: [[insurerId, region, ageClass, subgroup, accident, tariffKey, model, product, deductible, premium, page], ...]}
"""
import csv, json, os, sys
from collections import defaultdict

src, outdir = sys.argv[1], sys.argv[2]
os.makedirs(outdir, exist_ok=True)
by = defaultdict(list)
for r in csv.DictReader(open(src, encoding="utf-8")):
    by[r["canton"]].append(r)
for canton, rows in sorted(by.items()):
    names = sorted({r["insurer"] for r in rows}, key=str.casefold)
    ids = {n: str(i) for i, n in enumerate(names)}
    out = {
        "year": 2027,
        "canton": canton,
        "source": "FOPH Prämienübersicht 2027 (gesamtbericht_ch-2027.pdf, release-2026-10-22); premiums rounded to CHF 0.10",
        "insurers": {ids[n]: n for n in names},
        "rows": [
            [ids[r["insurer"]], int(r["region"]), r["age_class"], r["subgroup"], int(r["accident"]),
             f'{r["model"]}|{r["product"]}', r["model"], r["product"], int(r["deductible"]), float(r["monthly_premium"]), int(r["page"])]
            for r in rows
        ],
    }
    with open(os.path.join(outdir, f"{canton}.json"), "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    print(canton, len(rows))

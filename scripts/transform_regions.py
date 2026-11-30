"""Build public/data/postcodes.json from the FOPH premium-region workbook (sheet B_NPA).

Usage: python3 -I scripts/transform_regions.py data/raw/praemienregionen-2027.xlsx public/data/postcodes.json

Output: { "8001": [ {locality, municipality, bfs, canton, region}, ... ], ... }
One entry per (postcode, BFS municipality); localities of the same municipality are joined.
The BFS municipality number is what legally decides the region; the postcode is only a search aid.
"""
import json, sys
import openpyxl

src, dst = sys.argv[1], sys.argv[2]
ws = openpyxl.load_workbook(src, read_only=True, data_only=True)["B_NPA"]
HEADER = ("PLZ\nNPA", "Ortsbezeichnung\nLocalité", "Kanton\nCanton", "Region\nRégion", "BFS-Nr.\nNo OFS", "Gemeinde\nCommune")
out, started, n = {}, False, 0
for row in ws.iter_rows(values_only=True):
    if not started:
        if tuple(row[1:7]) == HEADER:
            started = True
        continue
    plz, loc, canton, region, bfs, gem = row[1:7]
    if plz is None:
        continue
    n += 1
    key = f"{int(plz):04d}"
    lst = out.setdefault(key, [])
    hit = next((e for e in lst if e["bfs"] == int(bfs)), None)
    if hit:
        if loc not in hit["locality"].split(" / "):
            hit["locality"] += " / " + loc
        continue
    lst.append({"locality": str(loc), "municipality": str(gem), "bfs": int(bfs), "canton": str(canton), "region": int(region)})
if not started:
    sys.exit("header row not found in B_NPA: schema changed?")
with open(dst, "w", encoding="utf-8") as f:
    json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
multi = sum(1 for v in out.values() if len(v) > 1)
print(f"{n} rows -> {len(out)} postcodes ({multi} span several municipalities) -> {dst}")

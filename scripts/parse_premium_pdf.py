"""Extract 2027 premiums from the FOPH "Prämienübersicht 2027" PDF (gesamtbericht_ch-2027.pdf).

Used because the FOPH CSV host (opendata.bagnet.ch) was down from 2026-11-29 to at least 2026-11-30.
Same official data, but printed premiums are rounded to 10 Rappen (stated on PDF p.24).

Usage: python3 -I scripts/parse_premium_pdf.py data/raw/gesamtbericht_ch-2027.pdf data/premiums_2027_from_pdf.csv

Output CSV columns (one row per premium cell):
  canton, region, age_class, model, insurer, product, subgroup, deductible, accident, monthly_premium, page
"""
import csv, re, sys
import pdfplumber

NUM = re.compile(r"^\d+\.\d$")
CANTONS = "AG AI AR BE BL BS FR GE GL GR JU LU NE NW OW SG SH SO SZ TG TI UR VD VS ZG ZH".split()
AGE = [("Junge Erwachsene", "AKL-JUG"), ("Erwachsene", "AKL-ERW"), ("Kinder", "AKL-KIN")]
SUBGROUPS = [  # sibling discounts for children, printed after the product name
    r"Ein Kind / Un enfant", r"Zwei Kinder / Deux enfants", r"Drei und mehr Kinder / Trois enfants et plus",
    r"ab 2\. Kind / dès le 2ème enfant", r"ab 3\. Kind / dès le 3ème enfant",
]


def lines_of(page):
    words = page.extract_words(keep_blank_chars=False, use_text_flow=False, x_tolerance=1.5)
    rows = []
    for w in sorted(words, key=lambda w: (round(w["top"]), w["x0"])):
        if rows and abs(rows[-1][0] - w["top"]) < 3:
            rows[-1][1].append(w)
        else:
            rows.append([w["top"], [w]])
    return [(top, sorted(ws, key=lambda w: w["x0"])) for top, ws in rows]


def text(ws):
    return " ".join(w["text"] for w in ws)


def split_name(name, model):
    sub = ""
    for pat in SUBGROUPS:
        m = re.search(r",?\s*" + pat + r"$", name)
        if m:
            sub = name[m.start():].lstrip(", ").strip()
            name = name[: m.start()].strip()
            break
    parts = [p.strip() for p in name.split(",", 1)]
    insurer = parts[0]
    product = parts[1] if len(parts) > 1 else ("Standard" if model == "Grundversicherung" else "")
    return insurer, product, sub


def parse(pdf_path, out_path, first=27, last=609):
    n = 0
    problems = []
    with pdfplumber.open(pdf_path) as pdf, open(out_path, "w", newline="", encoding="utf-8") as f:
        out = csv.writer(f)
        out.writerow(["canton", "region", "age_class", "model", "insurer", "product", "subgroup", "deductible", "accident", "monthly_premium", "page"])
        # Continuation pages repeat canton/age/region headers but not the model title, so model carries over.
        model = canton = age = region = None
        for pno in range(first, last + 1):
            page = pdf.pages[pno - 1]
            ls = lines_of(page)
            cols = None  # list of (x_center, deductible, accident); set by each page's header row
            pending = None  # (name_words, nums) of last data row, to append wrapped name lines

            def flush():
                nonlocal n, pending, model, canton, age, region
                if not pending:
                    return
                name, nums = pending
                ins, prod, sub = split_name(" ".join(name).strip(), model)
                for ded, acc, val in nums:
                    out.writerow([canton, region, age, model, ins, prod, sub, ded, acc, val, pno])
                    n += 1
                pending = None

            for top, ws in ls:
                t = text(ws)
                if t.startswith("Prämien –") or t.startswith("Prämien -"):
                    model = t.split("–", 1)[-1].split("-", 1)[-1].strip() if "–" in t else t.split("-", 1)[1].strip()
                    continue
                if t.startswith("Mit Unfall"):
                    m = re.search(r"2027 ([A-Z]{2})", t)
                    canton = m.group(1) if m else None
                    continue
                if t.startswith("Franchise"):
                    age = next((code for key, code in AGE if key in t), None)
                    continue
                if re.search(r"\bRegi(on|one)\b", t) and any(NUM.match(w["text"]) is None and w["text"].isdigit() for w in ws):
                    m = re.search(r"(?:Région|Regione) (\d)", t)
                    region = int(m.group(1))
                    reg_x = next(w["x0"] for w in ws if w["text"].startswith("Region"))
                    ri = next(i for i, w in enumerate(ws) if w["text"] in ("Région", "Regione"))
                    cols = []
                    for i, w in enumerate(ws):
                        if w["text"].isdigit() and i != ri + 1:
                            xc = (w["x0"] + w["x1"]) / 2
                            cols.append((xc, int(w["text"]), 1 if xc < reg_x else 0))
                    continue
                if t.startswith("Bundesamt") or t.startswith("Office fédéral") or re.match(r"^\d+/\d+", t):
                    flush()
                    continue
                if cols is None:
                    continue
                nums = [w for w in ws if NUM.match(w["text"])]
                name = [w["text"] for w in ws if not NUM.match(w["text"])]
                if not nums:
                    if pending and name:
                        pending[0].extend(name)  # wrapped product name
                    continue
                flush()
                cells = []
                for w in nums:
                    xc = (w["x0"] + w["x1"]) / 2
                    xc_col, ded, acc = min(cols, key=lambda c: abs(c[0] - xc))
                    if abs(xc_col - xc) > 18:
                        problems.append((pno, t))
                        continue
                    cells.append((ded, acc, w["text"]))
                if len({(d, a) for d, a, _ in cells}) != len(cells):
                    problems.append((pno, "duplicate column: " + t))
                pending = (name, cells)
            flush()
            if pno % 50 == 0:
                print(f"page {pno}: {n} cells", file=sys.stderr)
    print(f"{n} premium cells written to {out_path}; {len(problems)} problems")
    for p in problems[:30]:
        print("  PROBLEM", p)
    return problems


if __name__ == "__main__":
    a = sys.argv
    parse(a[1], a[2], *(int(x) for x in a[3:5]))

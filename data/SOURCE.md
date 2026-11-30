# Data sources

All data is official FOPH (BAG, Bundesamt für Gesundheit) open data for premium year **2027**.
Raw files live in `data/raw/` (not committed); the browser only loads the derived JSON in `public/data/`.

## 1. Postcode → premium region (Prämienregionen 2027)

| | |
|---|---|
| File | `data/raw/praemienregionen-2027.xlsx` |
| Source URL | https://www.priminfo.admin.ch/downloads/praemienregionen-2027.xlsx |
| Found on | https://www.priminfo.admin.ch/de/downloads/aktuell ("Prämienregionen gültig ab 01.01.2027 bis 31.12.2027") |
| Publisher | FOPH, priminfo.admin.ch (workbook says `Release: release-2026-10-22`, sheets `v.01.08.2026`) |
| Downloaded | 2026-11-29 (by the project owner via browser; my sandbox could not reach the host) |
| Size / SHA-256 | 690,413 bytes / `eb7b0f0a7961b3acbecb6172b2752391b84f68584453b02dba41b386728bf16f` |
| Used sheet | `B_NPA` (postcode list); header row `PLZ, Ortsbezeichnung, Kanton, Region, BFS-Nr., Gemeinde, Bezirk` |
| Transform | `scripts/transform_regions.py` → `public/data/postcodes.json` |

Notes from the workbook itself:
- The **BFS municipality number is the legal key** for the region; the postcode is only a search aid.
  A postcode can span several municipalities/regions (1,091 of 3,174 postcodes), so the UI asks for the municipality when needed.
- Cantons with a single region (0): AG, AI, AR, BS, GE, GL, JU, NE, NW, OW, SO, SZ, TG, UR, ZG.
- Merger effective 01.01.2027 listed in sheet `MUT` (e.g. Lucens VD, BFS 5675).

## 2. Premiums 2027

### 2a. Used now: FOPH "Prämienübersicht 2027" (complete list of all 2027 premiums), PDF

| | |
|---|---|
| File | `data/raw/gesamtbericht_ch-2027.pdf` (882 pages, footer `release-2026-10-22`) |
| Source URL | https://www.priminfo.admin.ch/downloads/gesamtbericht_ch-2027.pdf |
| Found on | https://www.priminfo.admin.ch/de/downloads/aktuell ("Gesamtverzeichnis aller Prämien 2027 – Ganze Schweiz"); server `Last-Modified: Thu, 22 Oct 2026 08:22:13 GMT` |
| Publisher | Federal Office of Public Health (FOPH/BAG) |
| Downloaded | 2026-11-30 (by the project owner via browser) |
| Size / SHA-256 | 6,455,383 bytes / `f8dd2d9c0275b5702bfcf0e9dbfa518d6f3118f54e55a500b6a69b5127ca58fb` |
| Pages used | 27–609 (premium tables per canton; posted-workers tables from p.610 excluded) |
| Transform | `scripts/parse_premium_pdf.py` → `data/premiums_2027.csv` (219,752 cells) → `scripts/build_canton_json.py` → `public/data/premiums/<CANTON>.json` |

**Known limitation:** the PDF prints premiums **rounded to 10 centimes** (PDF p.24: "Die Prämien sind in der gedruckten
Version ... auf 10 Rappen gerundet"). Figures can differ from priminfo.admin.ch / the policy by up to CHF 0.05 per month.
The UI says so next to the table.

Checks run on the extracted data (all pass): every (canton, region) in the region file has premiums and vice versa;
no duplicate cells; premiums never rise with a higher deductible; every product offers the minimum deductible
(300 adults / 0 children); premium with accident cover ≥ without.

### 2b. Preferred when available again: opendata.swiss CSV

| | |
|---|---|
| Dataset | "Health insurance premiums / Krankenversicherungsprämien", FOPH, https://opendata.swiss/en/dataset/health-insurance-premiums |
| Catalogue metadata | temporal coverage 2027-01-01 to 2027-12-31; `modified` 2026-09-29; `metadata_modified` 2026-11-20 (checked 2026-11-29 via https://ckan.opendata.swiss/api/3/action/package_show?id=health-insurance-premiums) |
| Resource | `Prämien_CH.csv`, download URL from the catalogue: https://opendata.bagnet.ch/?r=/download&path=L1ByYWVtaWVuL1Byw6RtaWVuX0NILmNzdg%3D%3D |
| Status | **not downloadable**: opendata.bagnet.ch answered HTTP 503 on 2026-11-29 13:46–18:06 UTC and 2026-11-30 10:58 UTC |

When the CSV is back: inspect its schema, write a transform to the same intermediate columns as `data/premiums_2027.csv`,
and diff it against the PDF extraction (should agree to ±0.05).

## 3. Cost-sharing rules

https://www.bag.admin.ch/de/krankenversicherung-kostenbeteiligung-fuer-in-der-schweiz-wohnhafte-versicherte (read 2026-11-29):
ordinary deductible CHF 300 (children none); 10% co-payment above the deductible, max **CHF 700/year adults**,
**CHF 350/year children and young people up to 18**; hospital contribution CHF 15/day (not modelled, identical across deductibles).

# Schema note

## praemienregionen-2027.xlsx (inspected 2026-11-29)

Sheets: `Informations`, `Informationen`, `MUT`, `COM-MUT`, `A_COM`, `B_NPA`, `C_POP`, `D_PRIM`.

`B_NPA` (one row per postcode × locality × municipality, 5,468 rows), data starts after the header row in columns B–H:

| Column | Example | Meaning |
|---|---|---|
| PLZ / NPA | 8001 | 4-digit postcode (integer in Excel → zero-pad not needed, all ≥ 1000) |
| Ortsbezeichnung / Localité | Zürich | postal locality |
| Kanton / Canton | ZH | 2-letter canton |
| Region / Région | 1 | premium region 0–3 (0 = single-region canton) |
| BFS-Nr. / No OFS | 261 | municipality number (**legal key**) |
| Gemeinde / Commune | Zürich | municipality |
| Bezirk / District | Zürich | district (unused) |

Column A holds `*`/`+` flags (postcode spans several regions/cantons, or several municipalities in one region); unused because we group per postcode anyway.

## gesamtbericht_ch-2027.pdf (inspected 2026-11-30)

Per canton, tables by **model** (page title `Prämien – <model>`: `Grundversicherung` = standard, `FLEX`, `PRAXIS`
= family doctor/HMO, `TEL_DIG` = telemedicine/digital), **age group** (`Erwachsene` 26+ → AKL-ERW, `Junge Erwachsene`
19–25 → AKL-JUG, `Kinder` 0–18 → AKL-KIN) and **region** (`Region / Région N`, TI: `Regione N`).
Continuation pages repeat canton/age/region but not the model title.

Each row: `[with-accident premiums by deductible] <Insurer>[, <Product>][, <sibling subgroup>] [without-accident premiums]`.
Deductible columns: adults/young adults 300, 500, 1000, 1500, 2000, 2500; children 0, 100, …, 600.
An empty cell means that deductible is not offered. Long names wrap onto the next line.
Children's sibling subgroups: "Ein Kind", "Zwei Kinder", "Drei und mehr Kinder", "ab 3. Kind".

Normalised CSV `data/premiums_2027.csv`:
`canton, region (0–3), age_class, model, insurer, product ("Standard" for the base model), subgroup, deductible, accident (1/0), monthly_premium (CHF, 1 decimal), page`.

Region numbers match the region workbook (`B_NPA.Region`) directly.

## Prämien_CH.csv

Not inspected yet (file host down). Will be mapped onto the same normalised columns.

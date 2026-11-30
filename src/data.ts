// Loads the compact JSON produced by scripts/transform.mjs.
// Only the user's canton file is fetched; no user input is ever sent anywhere
// (the request URL contains only the canton code).

export type AgeClass = 'AKL-KIN' | 'AKL-JUG' | 'AKL-ERW';

export interface Place {

  locality: string;
  municipality: string;
  bfs: number;
  canton: string;
  region: number; // 0..3, as in the FOPH data ("PR-REG CH0" etc. -> number)
}

/** One premium row exactly as it appears in the FOPH file (minus constant columns). */
export interface PremiumRow {
  insurerId: string;
  insurer: string;
  canton: string;
  region: number;
  ageClass: AgeClass;
  ageSubgroup: string;
  accident: boolean;
  tariff: string;
  tariffType: string;
  tariffName: string;
  deductible: number;
  monthlyPremium: number;
  page: number; // page in the FOPH PDF where this premium is printed
}

export interface CantonFile {
  year: number;
  canton: string;
  insurers: Record<string, string>;
  source: string;
  // [insurerId, region, ageClass, ageSubgroup, accident(0|1), tariff, tariffType, tariffName, deductible, premium, page]
  rows: [string, number, AgeClass, string, 0 | 1, string, string, string, number, number, number][];
}

const base = import.meta.env.BASE_URL + 'data/';

export async function loadPlaces(): Promise<Record<string, Place[]>> {
  const r = await fetch(base + 'postcodes.json');
  if (!r.ok) throw new Error('Could not load postcode list');
  return r.json();
}

const cache = new Map<string, Promise<PremiumRow[]>>();

export function loadCanton(canton: string): Promise<PremiumRow[]> {
  if (!/^[A-Z]{2}$/.test(canton)) return Promise.reject(new Error('bad canton'));
  if (!cache.has(canton)) {
    cache.set(
      canton,
      fetch(`${base}premiums/${canton}.json`)
        .then((r) => {
          if (!r.ok) throw new Error('Could not load premium data');
          return r.json() as Promise<CantonFile>;
        })
        .then((f) =>
          f.rows.map(([insurerId, region, ageClass, ageSubgroup, acc, tariff, tariffType, tariffName, deductible, premium, page]) => ({
            insurerId,
            insurer: f.insurers[insurerId] ?? insurerId,
            canton: f.canton,
            region,
            ageClass,
            ageSubgroup,
            accident: acc === 1,
            tariff,
            tariffType,
            tariffName,
            deductible,
            monthlyPremium: premium,
            page,
          })),
        ),
    );
  }
  return cache.get(canton)!;
}

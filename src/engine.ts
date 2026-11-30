// Pure cost engine. Runs only in the browser; nothing here talks to a server.
//
// Cost-sharing rules (KVG/LAMal), checked 2026-11-29 on
// https://www.bag.admin.ch/de/krankenversicherung-kostenbeteiligung-fuer-in-der-schweiz-wohnhafte-versicherte
//   - deductible (Franchise) per calendar year
//   - 10% co-payment (Selbstbehalt) on costs above the deductible,
//     capped at CHF 700/year for adults and CHF 350/year for children (to 18)
//   - hospital contribution CHF 15/day is NOT modelled (same for every deductible level)

export type AgeGroup = 'child' | 'young' | 'adult';

export const RETENTION_CAP: Record<AgeGroup, number> = {
  child: 350,
  young: 700,
  adult: 700,
};

export const COPAY_RATE = 0.1;

export interface PremiumOption {
  deductible: number;
  monthlyPremium: number;
}

export interface DeductibleResult extends PremiumOption {
  annualPremium: number;
  outOfPocket: number;
  annualCost: number;
}

/** Out-of-pocket for a year with `expectedCosts` of covered medical bills. */
export function outOfPocket(expectedCosts: number, deductible: number, cap: number): number {
  const costs = Math.max(0, expectedCosts);
  const franchise = Math.min(costs, deductible);
  const copay = Math.min(COPAY_RATE * Math.max(0, costs - deductible), cap);
  return franchise + copay;
}

export function annualCost(
  opt: PremiumOption,
  expectedCosts: number,
  cap: number,
): DeductibleResult {
  const annualPremium = round2(12 * opt.monthlyPremium);
  const oop = round2(outOfPocket(expectedCosts, opt.deductible, cap));
  return { ...opt, annualPremium, outOfPocket: oop, annualCost: round2(annualPremium + oop) };
}

/** All levels sorted by deductible, plus the cheapest one (ties -> lower deductible). */
export function compare(options: PremiumOption[], expectedCosts: number, cap: number) {
  const rows = [...options]
    .sort((a, b) => a.deductible - b.deductible)
    .map((o) => annualCost(o, expectedCosts, cap));
  let best = rows[0];
  for (const r of rows) if (r.annualCost < best.annualCost - 1e-9) best = r;
  return { rows, best };
}

/**
 * Break-even medical spend between a lower deductible `low` and a higher one `high`:
 * the yearly bills above which `low` becomes cheaper than `high`.
 * Returns null if `high` is never cheaper (premium not lower) and
 * Infinity if `high` stays cheaper for any amount of spending.
 */
export function breakEven(low: PremiumOption, high: PremiumOption, cap: number): number | null {
  if (high.deductible <= low.deductible) throw new Error('high must have a larger deductible');
  const premiumSaving = 12 * (low.monthlyPremium - high.monthlyPremium);
  if (premiumSaving <= 0) return null;
  const diff = (c: number) => outOfPocket(c, high.deductible, cap) - outOfPocket(c, low.deductible, cap);
  // diff(c) is non-decreasing in c, so bisect on [0, upper].
  const upper = high.deductible + cap / COPAY_RATE + 1;
  if (diff(upper) < premiumSaving) return Infinity;
  let lo = 0;
  let hi = upper;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (diff(mid) < premiumSaving) lo = mid;
    else hi = mid;
  }
  return Math.round(hi);
}

/** "My last years were roughly…" -> one expected figure (simple mean of the non-empty values). */
export function expectedFromHistory(years: Array<number | null | undefined>): number | null {
  const v = years.filter((x): x is number => typeof x === 'number' && Number.isFinite(x) && x >= 0);
  if (v.length === 0) return null;
  return Math.round(v.reduce((a, b) => a + b, 0) / v.length);
}

function round2(x: number) {
  return Math.round(x * 100) / 100;
}

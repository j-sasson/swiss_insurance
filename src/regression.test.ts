// Regression fixtures: 20 random premium cells (seed 2027) from the FOPH 2027 premium overview.
// `priminfo_monthly_premium` is filled in by hand from priminfo.admin.ch; the printed PDF rounds to 10 centimes,
// so a difference of up to CHF 0.05 is expected.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import fixtures from '../tests/fixtures/regression-2027.json';

describe('regression vs published data', () => {
  for (const f of fixtures) {
    const label = `${f.canton} r${f.region} ${f.age_class} ${f.insurer} ${f.product} ${f.subgroup} d${f.deductible} acc=${f.accident}`;
    it(`browser JSON matches FOPH PDF: ${label}`, () => {
      const file = JSON.parse(readFileSync(`public/data/premiums/${f.canton}.json`, 'utf8'));
      const ins = Object.entries(file.insurers).find(([, n]) => n === f.insurer)![0];
      const hit = file.rows.filter((r: any[]) =>
        r[0] === ins && r[1] === f.region && r[2] === f.age_class && r[3] === f.subgroup &&
        r[4] === (f.accident ? 1 : 0) && r[6] === f.model && r[7] === f.product && r[8] === f.deductible);
      expect(hit).toHaveLength(1);
      expect(hit[0][9]).toBe(f.pdf_monthly_premium);
    });
    it.skipIf(f.priminfo_monthly_premium === null)(`matches priminfo.admin.ch: ${label}`, () => {
      expect(Math.abs(f.pdf_monthly_premium - (f.priminfo_monthly_premium as number))).toBeLessThanOrEqual(0.05 + 1e-9);
    });
  }
});

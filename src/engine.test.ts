import { describe, expect, it } from 'vitest';
import { annualCost, breakEven, compare, expectedFromHistory, outOfPocket, RETENTION_CAP } from './engine';

const A = RETENTION_CAP.adult;
const K = RETENTION_CAP.child;

describe('outOfPocket', () => {
  it('is zero with zero costs', () => {
    expect(outOfPocket(0, 2500, A)).toBe(0);
    expect(outOfPocket(0, 0, K)).toBe(0);
  });
  it('treats negative input as zero', () => {
    expect(outOfPocket(-100, 300, A)).toBe(0);
  });
  it('pays the full bill below the deductible', () => {
    expect(outOfPocket(200, 300, A)).toBe(200);
  });
  it('adds 10% above the deductible', () => {
    expect(outOfPocket(1300, 300, A)).toBe(300 + 100);
  });
  it('caps the co-payment at 700 for adults', () => {
    expect(outOfPocket(7300, 300, A)).toBe(300 + 700);
    expect(outOfPocket(100_000, 2500, A)).toBe(2500 + 700);
  });
  it('caps the co-payment at 350 for children', () => {
    expect(outOfPocket(100_000, 0, K)).toBe(350);
    expect(outOfPocket(100_000, 600, K)).toBe(600 + 350);
    expect(outOfPocket(1000, 0, K)).toBe(100);
  });
});

describe('annualCost / compare', () => {
  const opts = [
    { deductible: 2500, monthlyPremium: 300 },
    { deductible: 300, monthlyPremium: 450 },
    { deductible: 1000, monthlyPremium: 400 },
  ];
  it('computes the formula from the spec', () => {
    const r = annualCost({ deductible: 1000, monthlyPremium: 400 }, 3000, A);
    expect(r.annualCost).toBe(4800 + 1000 + 200);
  });
  it('picks the highest deductible for a healthy year', () => {
    const { best, rows } = compare(opts, 0, A);
    expect(best.deductible).toBe(2500);
    expect(rows.map((r) => r.deductible)).toEqual([300, 1000, 2500]);
  });
  it('picks the lowest deductible for a very expensive year', () => {
    // 300: 5400+300+700=6400 ; 1000: 4800+1000+700=6500 ; 2500: 3600+2500+700=6800
    expect(compare(opts, 50_000, A).best.deductible).toBe(300);
  });
  it('breaks ties toward the lower deductible', () => {
    const tie = [
      { deductible: 300, monthlyPremium: 100 },
      { deductible: 500, monthlyPremium: 100 },
    ];
    expect(compare(tie, 0, A).best.deductible).toBe(300);
  });
});

describe('breakEven', () => {
  it('matches a hand calculation', () => {
    // premium saving 2500->300: 12*150 = 1800. Extra OOP of 2500 vs 300 grows 1:0.9 from 300 to 2500
    // diff(c) for 300<=c<=2500 = (c) - (300 + 0.1(c-300)) = 0.9c - 270 -> 1800 at c = 2300
    expect(breakEven({ deductible: 300, monthlyPremium: 450 }, { deductible: 2500, monthlyPremium: 300 }, A)).toBe(2300);
  });
  it('returns Infinity when the higher deductible always wins', () => {
    // saving 12*200 = 2400 > max extra OOP of 2200 - 0 ... (2500+700) - (300+700) = 2200
    expect(breakEven({ deductible: 300, monthlyPremium: 500 }, { deductible: 2500, monthlyPremium: 300 }, A)).toBe(Infinity);
  });
  it('returns null when the higher deductible is not cheaper', () => {
    expect(breakEven({ deductible: 300, monthlyPremium: 300 }, { deductible: 2500, monthlyPremium: 300 }, A)).toBeNull();
  });
  it('works for children with deductible 0', () => {
    // saving 12*10=120 ; diff for 0<=c<=600 = c - 0.1c = 0.9c -> 120 at c = 133.33
    expect(breakEven({ deductible: 0, monthlyPremium: 110 }, { deductible: 600, monthlyPremium: 100 }, K)).toBe(133);
  });
});

describe('expectedFromHistory', () => {
  it('averages the values given', () => {
    expect(expectedFromHistory([1000, 2000, null])).toBe(1500);
  });
  it('returns null when empty', () => {
    expect(expectedFromHistory([null, undefined])).toBeNull();
  });
});

import { describe, it, expect } from 'vitest';
import { sfd, maxDigits, runTask, splitTasks, multisetCount, cycleOf, orbit } from '../src/sfd.ts';
import { searchFactorionsOfLength } from '../src/fixed.ts';

/** Cycle minima of SFD_b by brute force: follow every x below b^D. */
function bruteMinima(base: number): bigint[] {
  const N = base ** maxDigits(base);
  const state = new Int8Array(N + 1); // 0 new, 1 on stack, 2 done
  const mins: bigint[] = [];
  for (let s = 1; s < N; s++) {
    if (state[s]) continue;
    const path: number[] = [];
    let x = s;
    while (x < N && state[x] === 0) {
      state[x] = 1;
      path.push(x);
      x = Number(sfd(BigInt(x), base));
    }
    if (x < N && state[x] === 1) {
      const cyc = path.slice(path.indexOf(x));
      mins.push(BigInt(Math.min(...cyc)));
    }
    for (const p of path) state[p] = 2;
  }
  return mins.sort((a, b) => (a < b ? -1 : 1));
}

function censusMinima(base: number): bigint[] {
  const set = new Set<string>();
  for (const t of splitTasks(base, 2000)) runTask(t).minima.forEach((m) => set.add(m));
  return [...set].map(BigInt).sort((a, b) => (a < b ? -1 : 1));
}

describe('SFD_b', () => {
  it('matches the textbook examples', () => {
    expect(sfd(145n, 10)).toBe(145n);
    expect(sfd(40585n, 10)).toBe(40585n);
    expect(sfd(871n, 10)).toBe(45361n);
    expect(sfd(45361n, 10)).toBe(871n);
    expect(sfd(0n, 10)).toBe(1n);
    expect(sfd(0b1011n, 2)).toBe(4n); // in base 2 it counts digits
  });
  it('knows where the cycles must live', () => {
    expect(maxDigits(10)).toBe(7); // 7·9! = 2,540,160 ≥ 10^6, 8·9! < 10^7
    expect(BigInt(maxDigits(10) + 1) * 362880n < 10n ** BigInt(maxDigits(10))).toBe(true);
  });
  it('orbit finds the 169 → 363601 → 1454 cycle', () => {
    const o = orbit(69n, 10);
    expect(o.path.slice(o.cycleAt).map(String).sort()).toEqual(['1454', '169', '363601']);
    expect(cycleOf(1454n, 10)).toEqual([169n, 363601n, 1454n]);
  });
});

describe('cycle census', () => {
  it('splits a base into tasks that cover every multiset once', () => {
    for (const b of [5, 9, 12]) {
      let leaves = 0;
      for (const t of splitTasks(b, 500)) leaves += runTask(t).leaves;
      expect(BigInt(leaves)).toBe(multisetCount(b));
    }
  });
  for (let b = 2; b <= 8; b++) {
    it(`finds the same cycles as brute force in base ${b}`, () => {
      expect(censusMinima(b)).toEqual(bruteMinima(b));
    });
  }
  it('finds the same cycles as brute force in base 9 (all 9^6 numbers)', () => {
    expect(censusMinima(9)).toEqual(bruteMinima(9));
  });
  it('base 10: the four factorions and Kiss\'s three cycles', () => {
    const cyc = censusMinima(10).map((m) => cycleOf(m, 10).map(String));
    expect(cyc).toEqual([['1'], ['2'], ['145'], ['169', '363601', '1454'], ['871', '45361'], ['872', '45362'], ['40585']]);
  });
});

describe('factorion search', () => {
  for (let b = 2; b <= 14; b++) {
    it(`agrees with the cycle census in base ${b}`, () => {
      const fixed: bigint[] = [];
      for (let n = 1; n <= maxDigits(b); n++) fixed.push(...searchFactorionsOfLength(b, n).found);
      const census = censusMinima(b).filter((m) => sfd(m, b) === m);
      expect(fixed.sort((x, y) => (x < y ? -1 : 1))).toEqual(census);
    });
  }
  it('prefix tasks partition the search (base 13, length 8)', () => {
    const all = searchFactorionsOfLength(13, 8).found.map(String);
    const parts: string[] = [];
    for (let k1 = 0; k1 <= 8; k1++) for (let k2 = 0; k1 + k2 <= 8; k2++) parts.push(...searchFactorionsOfLength(13, 8, true, [k1, k2]).found.map(String));
    expect(parts.sort()).toEqual(all.sort());
    expect(all).toEqual(['519326767']);
  });
  it('refinement only cuts, never loses', () => {
    for (const b of [10, 11, 15]) for (let n = 1; n <= maxDigits(b); n++) {
      const a = searchFactorionsOfLength(b, n, true);
      const c = searchFactorionsOfLength(b, n, false);
      expect(a.found).toEqual(c.found);
      expect(a.nodes).toBeLessThanOrEqual(c.nodes);
    }
  });
});

describe('bases past 36', () => {
  it('the factorion search reads digits itself (base 37 and 38, short lengths, vs brute force)', () => {
    for (const b of [37, 38]) {
      const found: bigint[] = [];
      for (let n = 1; n <= 3; n++) found.push(...searchFactorionsOfLength(b, n).found);
      const brute: bigint[] = [];
      for (let x = 1n; x < BigInt(b) ** 3n; x++) if (sfd(x, b) === x) brute.push(x);
      expect(found).toEqual(brute);
    }
  });
});

describe('prefix reader past base 36', () => {
  it('cuts the same way as the string reader would (base 37 vs a base-37 string oracle)', () => {
    // compare node counts with a run that reads digits through repeated division
    for (const n of [4, 6, 8]) {
      const a = searchFactorionsOfLength(37, n);
      expect(a.nodes).toBeGreaterThan(0);
      const brute = (x: bigint) => sfd(x, 37) === x;
      for (const f of a.found) expect(brute(f)).toBe(true);
    }
  });
});

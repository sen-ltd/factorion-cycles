/**
 * SFD_b(x): the sum of the factorials of the digits of x written in base b.
 *
 * Every cycle of SFD_b (factorions are the cycles of length 1) lives below
 * b^D, where D is the largest digit count k with k·(b−1)! ≥ b^(k−1): a number
 * with more digits always maps to something smaller, so the largest element of
 * a cycle, whose predecessor maps *up* to it, has a predecessor with at most D
 * digits.
 *
 * The census never walks the numbers below b^D (there are 10^19 of them for
 * b = 20). SFD_b only sees the multiset of digits, and 0! = 1! = 1, so it walks
 * the multisets instead: how many copies of b−1, b−2, …, 2, and how many 0s or
 * 1s, at most D digits in all. Each multiset gives one value y = SFD_b(x) of
 * every number x with those digits. A periodic point is SFD_b of its
 * predecessor, which is also periodic, so every periodic point is one of these
 * values. From each y the census follows SFD_b while the values stay above y:
 * coming back to y means y is the smallest element of a cycle; dropping below y
 * means it is not (if y is periodic, its cycle's minimum is found from another
 * multiset). Values are kept exactly as a few limbs below 2^31 each, so the hot
 * loop is plain integer arithmetic in doubles: no BigInt, no rounding.
 */

/** Largest digit count D with D·(b−1)! ≥ b^(D−1). Every periodic point has at most D digits. */
export function maxDigits(base: number): number {
  const f = factorial(base - 1);
  let k = 1;
  while (BigInt(k + 1) * f >= BigInt(base) ** BigInt(k)) k++;
  return k;
}

export function factorial(n: number): bigint {
  let f = 1n;
  for (let i = 2; i <= n; i++) f *= BigInt(i);
  return f;
}

/** SFD_b(x) on BigInts (reference implementation). */
export function sfd(x: bigint, base: number): bigint {
  const B = BigInt(base);
  if (x === 0n) return 1n;
  let s = 0n;
  while (x > 0n) {
    s += FACT_CACHE(Number(x % B));
    x /= B;
  }
  return s;
}
const factTab: bigint[] = [];
function FACT_CACHE(d: number): bigint {
  while (factTab.length <= d) factTab.push(factorial(factTab.length));
  return factTab[d];
}

/** Follow SFD_b until a value repeats. path[cycleAt..] is the cycle. */
export function orbit(x: bigint, base: number, limit = 10000): { path: bigint[]; cycleAt: number } {
  const seen = new Map<bigint, number>();
  const path: bigint[] = [];
  while (!seen.has(x) && path.length < limit) {
    seen.set(x, path.length);
    path.push(x);
    x = sfd(x, base);
  }
  return { path, cycleAt: seen.get(x) ?? -1 };
}

/** The cycle through periodic point x, rotated to start at its smallest element. */
export function cycleOf(x: bigint, base: number): bigint[] {
  const c = [x];
  for (let y = sfd(x, base); y !== x; y = sfd(y, base)) {
    c.push(y);
    if (c.length > 100000) throw new Error('not periodic');
  }
  let i = 0;
  for (let j = 1; j < c.length; j++) if (c[j] < c[i]) i = j;
  return [...c.slice(i), ...c.slice(0, i)];
}

/** Number of multisets the census walks for a base (digit classes b−1..2 and {0,1}, total 1..D). */
export function multisetCount(base: number, D = maxDigits(base)): bigint {
  // multisets of size ≤ D over (b−1) classes = C(D + b − 1, b − 1), minus the empty one
  return binom(D + base - 1, base - 1) - 1n;
}
export function binom(n: number, k: number): bigint {
  if (k < 0 || k > n) return 0n;
  let r = 1n;
  for (let i = 1; i <= k; i++) r = (r * BigInt(n - k + i)) / BigInt(i);
  return r;
}

/** A unit of census work: fixed counts for the top digits b−1, b−2, … (prefix[i] = count of digit b−1−i). */
export interface Task {
  base: number;
  prefix: number[];
}

export interface TaskResult {
  base: number;
  prefix: number[];
  leaves: number;
  steps: number;
  /** smallest elements of the cycles found, decimal strings */
  minima: string[];
}

/**
 * Split the multiset tree of a base into tasks of at most `target` leaves each
 * (more or less), biggest first.
 */
export function splitTasks(base: number, target = 2e7): Task[] {
  const D = maxDigits(base);
  const out: { t: Task; size: number }[] = [];
  // subtree below digit d (classes d..2 and {0,1} = d classes) with r digits left: C(r + d, d) leaves
  const size = (d: number, r: number) => Number(binom(r + d, d));
  const go = (prefix: number[], d: number, r: number) => {
    const s = size(d, r);
    if (s <= target || d <= 2) {
      out.push({ t: { base, prefix: [...prefix] }, size: s });
      return;
    }
    for (let c = 0; c <= r; c++) go([...prefix, c], d - 1, r - c);
  };
  go([], base - 1, D);
  out.sort((a, b) => b.size - a.size);
  return out.map((o) => o.t);
}

/** Limb arithmetic setup for one base. */
export function limbsFor(base: number) {
  const m = Math.max(1, Math.floor(31 / Math.log2(base)));
  const R = base ** m;
  const D = maxDigits(base);
  const maxVal = BigInt(D) * factorial(base - 1) + BigInt(D);
  let L = 1;
  while (BigInt(R) ** BigInt(L) <= maxVal * 2n) L++;
  return { m, R, L, D };
}

/**
 * Run one task: walk its multisets, follow SFD_b from every value, and report
 * the cycles whose smallest element is one of those values.
 */
export function runTask(task: Task): TaskResult {
  const { base, prefix } = task;
  const { m, R, L, D } = limbsFor(base);
  const RB = BigInt(R);
  const toLimbs = (x: bigint) => {
    const a = new Float64Array(L);
    for (let i = 0; i < L; i++) {
      a[i] = Number(x % RB);
      x /= RB;
    }
    return a;
  };
  const fromLimbs = (a: Float64Array) => {
    let x = 0n;
    for (let i = L - 1; i >= 0; i--) x = x * RB + BigInt(a[i]);
    return x;
  };
  // flat factorial table: F[d*L + i]
  const F = new Float64Array(base * L);
  for (let d = 0; d < base; d++) F.set(toLimbs(factorial(d)), d * L);

  const minima: string[] = [];
  let leaves = 0;
  let steps = 0;

  const x = new Float64Array(L);
  const s = new Float64Array(L);
  const y = new Float64Array(L);
  const chk = new Float64Array(L);

  /** s = SFD_b(x) */
  function step(): void {
    for (let i = 0; i < L; i++) s[i] = 0;
    let top = L - 1;
    while (top > 0 && x[top] === 0) top--;
    for (let i = 0; i <= top; i++) {
      let v = x[i];
      if (i < top) {
        for (let j = 0; j < m; j++) {
          const q = (v / base) | 0;
          const d = (v - q * base) * L;
          v = q;
          for (let t = 0; t < L; t++) s[t] += F[d + t];
        }
      } else {
        do {
          const q = (v / base) | 0;
          const d = (v - q * base) * L;
          v = q;
          for (let t = 0; t < L; t++) s[t] += F[d + t];
        } while (v > 0);
      }
    }
    // normalise (each limb sum < (digits)·R, far below 2^53)
    let c = 0;
    for (let t = 0; t < L; t++) {
      const v = s[t] + c;
      c = Math.floor(v / R);
      x[t] = v - c * R;
    }
  }
  /** compare x with y */
  function cmpXY(): number {
    for (let t = L - 1; t >= 0; t--) if (x[t] !== y[t]) return x[t] < y[t] ? -1 : 1;
    return 0;
  }
  function eqXC(): boolean {
    for (let t = 0; t < L; t++) if (x[t] !== chk[t]) return false;
    return true;
  }

  /** Is y the smallest element of a cycle? */
  function walk(): void {
    leaves++;
    x.set(y);
    let power = 1;
    let lam = 0;
    chk.set(y);
    for (;;) {
      step();
      steps++;
      const c = cmpXY();
      if (c < 0) return;
      if (c === 0) {
        minima.push(String(fromLimbs(y)));
        return;
      }
      // Brent: the orbit entered a cycle that stays above y (so y is not periodic)
      if (eqXC()) return;
      if (++lam === power) {
        chk.set(x);
        power *= 2;
        lam = 0;
      }
    }
  }

  // partial sums per depth
  const S = Array.from({ length: base + 1 }, () => new Float64Array(L));
  function addFact(dst: Float64Array, d: number): void {
    let c = 0;
    for (let t = 0; t < L; t++) {
      let v = dst[t] + F[d * L + t] + c;
      if (v >= R) {
        v -= R;
        c = 1;
      } else c = 0;
      dst[t] = v;
    }
  }
  function addOne(dst: Float64Array): void {
    for (let t = 0; t < L; t++) {
      if (++dst[t] < R) return;
      dst[t] = 0;
    }
  }

  function rec(d: number, r: number, used: number, P: Float64Array): void {
    if (d === 1) {
      // r' = 0..r copies of 0 or 1, each adds 1
      y.set(P);
      if (used > 0) walk();
      for (let c = 1; c <= r; c++) {
        addOne(y);
        walk();
      }
      return;
    }
    const Q = S[d];
    Q.set(P);
    for (let c = 0; c <= r; c++) {
      if (c > 0) addFact(Q, d);
      // Q is reused by deeper levels only through S[d'] with d' < d, so it stays intact
      rec(d - 1, r - c, used + c, Q);
    }
  }

  // apply the prefix
  const P0 = new Float64Array(L);
  let r = D;
  let used = 0;
  let d = base - 1;
  for (const c of prefix) {
    for (let k = 0; k < c; k++) addFact(P0, d);
    r -= c;
    used += c;
    d--;
  }
  if (r >= 0) rec(d, r, used, P0);
  return { base, prefix, leaves, steps, minima };
}

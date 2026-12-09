/**
 * Factorions only (fixed points of SFD_b), for bases too big for the cycle
 * census. For each length n the search chooses how many copies of each digit,
 * from b−1 down to 2; the r digits still open are smaller than the current one,
 * so the final sum lies in [P + r, P + r·(d−1)!]. When the two ends of that
 * interval share leading digits, those digits must be in the multiset: if they
 * ask for more copies of a digit than were chosen, or more small digits than r,
 * the subtree is cut. At the bottom only 0s and 1s are left, and 0! = 1! = 1,
 * so the sum is exact and one comparison of digit counts decides.
 */
import { factorial } from './sfd.ts';

export interface FixedStats {
  base: number;
  length: number;
  nodes: number;
  found: bigint[];
}

/** Largest n with n·(b−1)! ≥ b^(n−1): same as maxDigits. */
export function searchFactorionsOfLength(base: number, n: number, refine = true, prefix: number[] = []): FixedStats {
  const B = BigInt(base);
  const N = BigInt(n);
  const fact: bigint[] = [];
  for (let d = 0; d < base; d++) fact.push(factorial(d));
  const low = n === 1 ? 1n : B ** (N - 1n);
  const high = B ** N - 1n;
  const counts = new Int32Array(base);
  const pref = new Int32Array(base);
  const found: bigint[] = [];
  let nodes = 0;

  const smallSeen = new Int32Array(base);
  let smallTotal = 0;
  /** Read the shared leading digits of lo..hi; false = cut. */
  // Shared leading digits of lo and hi. Bases up to 36 use toString; past that, the
  // top k digits of each come out of one BigInt division (k digits < 2^52), and the
  // next k only if all of those agree.
  const k = Math.floor(52 / Math.log2(base));
  const pw: bigint[] = [1n];
  for (let i = 1; i <= n + k; i++) pw.push(pw[i - 1] * B);
  const da = new Int32Array(k);
  const db = new Int32Array(k);
  /** number of base-b digits of x > 0 */
  function len(x: bigint): number {
    let l = 1;
    while (l < pw.length && pw[l] <= x) l++;
    return l;
  }
  function chunk(v: number, out: Int32Array, m: number): void {
    for (let j = m - 1; j >= 0; j--) {
      const q = Math.floor(v / base);
      out[j] = v - q * base;
      v = q;
    }
  }
  /** Read the shared leading digits of lo..hi; false = cut. */
  function digitsOK(lo: bigint, hi: bigint, d: number, r2: number): boolean {
    pref.fill(0);
    smallSeen.fill(0);
    smallTotal = 0;
    const seen = (a: number): boolean => {
      if (a >= d) return ++pref[a] <= counts[a];
      smallSeen[a]++;
      return ++smallTotal <= r2;
    };
    if (base <= 36) {
      const sl = lo.toString(base);
      const sh = hi.toString(base);
      if (sl.length !== sh.length) return true;
      for (let i = 0; i < sl.length && sl.charCodeAt(i) === sh.charCodeAt(i); i++) if (!seen(parseInt(sl[i], base))) return false;
      return true;
    }
    const L = len(hi);
    if (len(lo) !== L) return true;
    for (let top = L; top > 0; top -= k) {
      const m = Math.min(k, top);
      const sh = pw[top - m];
      chunk(Number((lo / sh) % pw[m]), da, m);
      chunk(Number((hi / sh) % pw[m]), db, m);
      for (let j = 0; j < m; j++) {
        if (da[j] !== db[j]) return true;
        if (!seen(da[j])) return false;
      }
    }
    return true;
  }

  /**
   * Bounds for the node, refined: small digits (< d) that the shared prefix
   * shows must be among the r2 open digits, so their factorials join the lower
   * bound and as many (d−1)! leave the upper bound; repeat until the prefix
   * stops growing.
   */
  function check(P2: bigint, d: number, r2: number): boolean {
    let fixedSum = 0n;
    let fixed = 0;
    for (;;) {
      let lo = P2 + fixedSum + BigInt(r2 - fixed);
      let hi = P2 + fixedSum + fact[d - 1] * BigInt(r2 - fixed);
      if (hi < low || lo > high) return false;
      if (lo < low) lo = low;
      if (hi > high) hi = high;
      if (!digitsOK(lo, hi, d, r2)) return false;
      if (!refine || smallTotal === fixed) return true;
      fixed = smallTotal;
      fixedSum = 0n;
      for (let a = 0; a < d; a++) if (smallSeen[a]) fixedSum += fact[a] * BigInt(smallSeen[a]);
    }
  }

  function leaf(P: bigint, r: number): void {
    // r digits that are 0 or 1
    const v = P + BigInt(r);
    if (v < low || v > high) return;
    const c = new Int32Array(base);
    let x = v;
    while (x > 0n) {
      c[Number(x % B)]++;
      x /= B;
    }
    if (c[0] + c[1] !== r) return;
    for (let e = 2; e < base; e++) if (c[e] !== counts[e]) return;
    found.push(v);
  }

  function rec(d: number, r: number, P: bigint): void {
    nodes++;
    const depth = base - 1 - d;
    if (d <= 1 || r === 0) {
      // a prefix that asks for copies of digits never reached belongs to another task
      for (let j = Math.max(0, depth); j < prefix.length; j++) if (prefix[j] !== 0) return;
      return leaf(P, r);
    }
    const below = fact[d - 1];
    const fixedK = depth < prefix.length ? prefix[depth] : -1;
    for (let k = r; k >= 0; k--) {
      if (fixedK >= 0 && k !== fixedK) continue;
      const P2 = P + fact[d] * BigInt(k);
      const r2 = r - k;
      if (P2 + below * BigInt(r2) < low) break; // fewer copies only lowers both ends
      if (P2 + BigInt(r2) > high) continue;
      counts[d] = k;
      if (check(P2, d, r2)) rec(d - 1, r2, P2);
      counts[d] = 0;
    }
  }
  rec(base - 1, n, 0n);
  found.sort((a, b) => (a < b ? -1 : 1));
  return { base, length: n, nodes, found };
}

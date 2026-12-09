/** Page helpers: parse a number written in any base, and show one. */
export const DIG = '0123456789abcdefghijklmnopqrstuvwxyz';

export function parseIn(s: string, base: number): bigint | null {
  const t = s.trim().toLowerCase().replace(/[,_\s]/g, '');
  if (!t) return null;
  let x = 0n;
  for (const ch of t) {
    const v = DIG.indexOf(ch);
    if (v < 0 || v >= base) return null;
    x = x * BigInt(base) + BigInt(v);
  }
  return x;
}

const SUB = '₀₁₂₃₄₅₆₇₈₉';
export const sub = (b: number) => (b === 10 ? '' : String(b).replace(/\d/g, (d) => SUB[+d]));
export const fmt = (x: number | bigint | string) => BigInt(x).toLocaleString('en-US');
/** x written in base b; past base 36 there are no digit letters, so decimal (marked) instead. */
export const show = (x: bigint, b: number) =>
  b === 10 ? fmt(x) : b > 36 ? `${fmt(x)} (decimal)` : x.toString(b).toUpperCase() + sub(b);

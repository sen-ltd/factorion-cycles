// Recheck published factorion tables against runs/census.json (cycles) and
// runs/fixed.json (factorions). Writes runs/verify.json.
// Usage: node tools/verify.mts
import { readFileSync, writeFileSync } from 'node:fs';
import { sfd, orbit, maxDigits, cycleOf } from '../src/sfd.ts';

const root = new URL('..', import.meta.url).pathname;
const census = JSON.parse(readFileSync(root + 'runs/census.json', 'utf8'));
const fixed = JSON.parse(readFileSync(root + 'runs/fixed.json', 'utf8'));
const bfile = (a: string) =>
  readFileSync(`${root}ref/b${a}.txt`, 'utf8')
    .split('\n')
    .filter((l) => l.trim() && !l.startsWith('#'))
    .map((l) => l.trim().split(/\s+/).map((x) => BigInt(x)) as [bigint, bigint]);

interface Check { source: string; claim: string; ours: string; ok: boolean | null }
const checks: Check[] = [];
const add = (source: string, claim: string, ours: string, ok: boolean | null) => {
  checks.push({ source, claim, ours, ok });
  console.log(`${ok === true ? '✓' : ok === false ? '≠' : '?'} ${source}: ${claim} | ${ours}`);
};
const cbases = Object.keys(census.bases).map(Number).sort((a, b) => a - b);
const fbases = Object.keys(fixed.bases).map(Number).sort((a, b) => a - b);
const topC = cbases[cbases.length - 1];
const topF = fbases[fbases.length - 1];
const factorionsOf = (b: number): bigint[] => (fixed.bases[b] ?? census.bases[b]).factorions.map(BigInt);
const cyclesOf = (b: number): bigint[][] => census.bases[b].cycles.map((c: string[]) => c.map(BigInt));
const inB = (x: bigint, b: number) => x.toString(b).toUpperCase();
const cyc = (c: bigint[], b: number) => [...c, c[0]].map((x) => inB(x, b)).join(' → ');

// ---------- the two searches agree where both ran ----------
{
  const both = cbases.filter((b) => fixed.bases[b]);
  const bad = both.filter((b) => census.bases[b].factorions.join() !== fixed.bases[b].factorions.join());
  add('this repo', `factorion search and cycle census, bases ${both[0]}–${both[both.length - 1]}`, bad.length ? `differ in base ${bad}` : 'same factorions in every base', bad.length === 0);
}

// ---------- Wikipedia table (bases 2..10, written in base b) ----------
{
  const w = readFileSync(root + 'ref/wiki-factorion.txt', 'utf8');
  const sec = w.slice(w.indexOf('=== Table of factorions and cycles'), w.indexOf('==See also=='));
  const clean = sec.replace(/<ref[^>]*\/>/g, '').replace(/<ref[\s\S]*?<\/ref>/g, '');
  const rows = clean.split('|-').map((r) => r.trim()).filter((r) => r.startsWith('||'));
  for (const r of rows) {
    const cells = r.split('||').map((c) => c.trim()).filter((_, i) => i > 0);
    const b = Number(cells[0]);
    const empty = (c: string) => c.includes('varnothing') || c === '';
    const wf = empty(cells[1]) ? [] : cells[1].split(',').map((s) => s.trim().toLowerCase());
    const wc = empty(cells[2] ?? '') ? [] : cells[2].split('\n').map((l) => l.trim()).filter((l) => /^[0-9a-z]/i.test(l))
      .map((l) => l.split('→').map((s) => s.trim().toLowerCase()).slice(0, -1));
    const of = factorionsOf(b).filter((x) => x > 2n).map((x) => x.toString(b));
    const oc = cyclesOf(b);
    const okF = wf.join() === of.join();
    const norm = (c: string[]) => { const v = c.map((s) => BigInt(parseInt(s, b))); return cycleOf(v[0], b).join(); };
    const wcN = new Set(wc.map(norm));
    const okC = wc.length === oc.length && oc.every((c) => wcN.has(c.join()));
    // also: every listed cycle really is a cycle
    const real = wc.every((c) => { const v = c.map((s) => BigInt(parseInt(s, b))); return v.every((x, i) => sfd(x, b) === v[(i + 1) % v.length]); });
    const claim = `base ${b}: factorions ${wf.length ? wf.join(', ') : '∅'}; cycles ${wc.length ? wc.map((c) => c.join(' → ') + ' → ' + c[0]).join('; ') : '∅'}`;
    const ours = `factorions ${of.length ? of.join(', ') : '∅'}; ${oc.length ? oc.map((c) => c.length > 6 ? `a ${c.length}-cycle through ${inB(c[0], b)}` : cyc(c, b)).join('; ') : 'no cycles'}`;
    add('Wikipedia table', claim, ours + (real ? '' : ' (a listed cycle is not a cycle)'), okF && okC && real);
  }
}

// ---------- Wikipedia families ----------
{
  // b = (m−1)!: m·b + 1 and m·b + 2 are factorions (m ≥ 4)
  for (let m = 4; ; m++) {
    let b = 1; for (let i = 2; i < m; i++) b *= i;
    if (b > topF) break;
    const f = factorionsOf(b);
    const want = [BigInt(m * b + 1), BigInt(m * b + 2)];
    add('Wikipedia, b = (m−1)!', `m = ${m}, b = ${b}: ${want.join(' and ')} are factorions`, `base ${b} factorions: ${f.join(', ')}`, want.every((x) => f.includes(x)));
  }
  // b = m! − m + 1: b + m is a factorion (m ≥ 3)
  for (let m = 3; ; m++) {
    let mf = 1; for (let i = 2; i <= m; i++) mf *= i;
    const b = mf - m + 1;
    if (b > topF) break;
    const f = factorionsOf(b);
    add('Wikipedia, b = m! − m + 1', `m = ${m}, b = ${b}: ${b + m} is a factorion`, `base ${b} factorions: ${f.join(', ')}`, f.includes(BigInt(b + m)));
  }
  const over = fbases.filter((b) => b > 2 && maxDigits(b) >= b);
  add('Wikipedia', 'for b > 2, numbers with k ≥ b digits always map down (so cycles live below b^b)', `largest digit count that can map up: D_b ≤ b − 1 in every base 3–${topF}${over.length ? ', except ' + over : ''}`, over.length === 0);
}

// ---------- OEIS A193163: factorions by base ----------
{
  const rows: bigint[][] = [];
  for (const [, v] of bfile('193163')) {
    if (v === 1n) rows.push([v]);
    else rows[rows.length - 1].push(v);
  }
  const bad: number[] = [];
  let n = 0;
  rows.forEach((r, i) => {
    const b = i + 2;
    if (!fixed.bases[b]) return;
    n++;
    if (r.join() !== factorionsOf(b).join()) bad.push(b);
  });
  add('OEIS A193163 (b-file, rows 2–' + (rows.length + 1) + ')', `factorions in bases 2–${rows.length + 1}, ${rows.flat().length} terms`, bad.length ? `rows ${bad} differ` : `same in all ${n} rows searched (bases 2–${topF}; row 39 not searched)`, bad.length === 0);
}

// ---------- base 10 sequences ----------
{
  const per10 = [...factorionsOf(10), ...cyclesOf(10).flat()].sort((a, b) => (a < b ? -1 : 1));
  const two = per10.filter((x) => sfd(sfd(x, 10), 10) === x);
  const three = per10.filter((x) => sfd(sfd(sfd(x, 10), 10), 10) === x);
  const seq = (a: string) => bfile(a).map(([, v]) => v);
  const cmp = (a: string, name: string, ours: bigint[]) => {
    const s = seq(a);
    add(`OEIS A${a}`, `${name}: ${s.join(', ')}`, ours.join(', '), s.join() === ours.join());
  };
  cmp('014080', 'factorions in base 10', factorionsOf(10));
  cmp('254499', 'f(f(k)) = k', two);
  cmp('214285', 'amicable pairs', cyclesOf(10).filter((c) => c.length === 2).flat());
  cmp('306955', 'f(f(f(k))) = k', three);
  cmp('188284', 'every periodic point', per10);
}
{
  const s = bfile('061602');
  const bad = s.filter(([n, v]) => sfd(n, 10) !== v);
  add('OEIS A061602 (b-file)', `sum of digit factorials, n = 0..${s[s.length - 1][0]}`, bad.length ? `${bad.length} differ` : 'all the same', bad.length === 0);
}
{
  const s = bfile('303935');
  const bad = s.filter(([n, v]) => BigInt(orbit(n, 10).path.length) !== v);
  add('OEIS A303935 (b-file)', `size of the orbit of n, n = 0..${s[s.length - 1][0]}`, bad.length ? `${bad.length} differ, first n = ${bad[0][0]}` : 'all the same', bad.length === 0);
}
{
  const s = bfile('173447');
  const bad = s.filter(([n, v]) => BigInt(orbit(n, 10).path.length - 1) !== v);
  add('OEIS A173447 (b-file)', `steps to the end of the first cycle, n = ${s[0][0]}..${s[s.length - 1][0]}`, bad.length ? `${bad.length} differ, first n = ${bad[0][0]}` : 'all the same (= orbit size − 1)', bad.length === 0);
}
{
  const s = bfile('188283').map(([, v]) => v);
  const top = s[s.length - 1];
  const fx = new Set(factorionsOf(10).map(String));
  const ours: bigint[] = [];
  for (let k = 0n; k <= top; k++) {
    const o = orbit(k, 10);
    const c = o.path.slice(o.cycleAt);
    if (c.length === 1 && fx.has(String(c[0]))) ours.push(k);
  }
  add('OEIS A188283 (b-file)', `${s.length} numbers ≤ ${top} whose orbit ends at a factorion`, ours.join() === s.join() ? 'the same list, none missing' : `ours has ${ours.length}`, ours.join() === s.join());
}

// ---------- Kiss 1977 / A303935 comment ----------
{
  const c = cyclesOf(10);
  add('Kiss (1977), via OEIS A303935 / A306955', 'base 10: apart from the factorions, only the cycles 169 → 363601 → 1454 and 871 ↔ 45361, 872 ↔ 45362', c.map((x) => x.join(' → ')).join('; '), c.length === 3 && c.map((x) => x.join()).join(';') === '169,363601,1454;871,45361;872,45362');
}

// ---------- what this census adds ----------
const summary = cbases.map((b) => {
  const o = census.bases[b];
  const lens = o.cycles.map((c: string[]) => c.length);
  return { base: b, factorions: o.factorions.length, cycles: lens.length, periodic: o.factorions.length + lens.reduce((s: number, x: number) => s + x, 0), longest: Math.max(1, ...lens) };
});
console.log('cycles (length > 1) per base:', summary.map((s) => s.cycles).join(','));
console.log('periodic points per base:', summary.map((s) => s.periodic).join(','));
console.log('longest cycle per base:', summary.map((s) => s.longest).join(','));

writeFileSync(root + 'runs/verify.json', JSON.stringify({ topCensus: topC, topFixed: topF, checks, summary }, null, 1));
console.log(`${checks.filter((c) => c.ok).length}/${checks.length} agree`);

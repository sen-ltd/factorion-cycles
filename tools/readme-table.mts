// Print the README results tables from runs/page.json and runs/verify.json.
import { readFileSync } from 'node:fs';
const root = new URL('..', import.meta.url).pathname;
const page = JSON.parse(readFileSync(root + 'runs/page.json', 'utf8'));
const fixed = JSON.parse(readFileSync(root + 'runs/fixed.json', 'utf8'));
const verify = JSON.parse(readFileSync(root + 'runs/verify.json', 'utf8'));
const B = Object.keys(page.bases).map(Number).sort((a, b) => a - b);
const f = (x: number | string) => BigInt(x).toLocaleString('en-US');
const up = (x: string, b: number) => BigInt(x).toString(b).toUpperCase();
console.log('| base | D | multisets walked | CPU time | nontrivial factorions (in base b) | cycle lengths | numbers on cycles |');
console.log('|---:|---:|---:|---:|---|---|---:|');
for (const b of B) {
  const r = page.bases[b];
  if (!r.census) continue;
  const nt = r.factorions.filter((x: string) => BigInt(x) > 2n).map((x: string) => up(x, b));
  const per = r.factorions.length + r.cycles.reduce((s: number, c: string[]) => s + c.length, 0);
  const t = r.seconds < 60 ? `${r.seconds.toFixed(1)} s` : `${(r.seconds / 60).toFixed(1)} min`;
  console.log(`| ${b} | ${r.maxDigits} | ${f(r.leaves)} | ${t} | ${nt.join(', ') || '—'} | ${r.cycles.map((c: string[]) => c.length).join(', ') || '—'} | ${f(per)} |`);
}
console.log('\n| base | D | search nodes | CPU time | nontrivial factorions (decimal) |');
console.log('|---:|---:|---:|---:|---|');
for (const b of B) {
  const r = fixed.bases[b];
  if (b <= 20) continue;
  const nt = r.factorions.filter((x: string) => BigInt(x) > 2n);
  const t = r.seconds < 60 ? `${r.seconds.toFixed(1)} s` : `${(r.seconds / 60).toFixed(1)} min`;
  console.log(`| ${b} | ${r.maxDigits} | ${f(r.nodes)} | ${t} | ${nt.map(f).join(', ') || '—'} |`);
}
console.log('\n| | source | claim | ours |\n|---|---|---|---|');
for (const c of verify.checks) console.log(`| ${c.ok ? '✓' : c.ok === false ? '≠' : '?'} | ${c.source} | ${c.claim.replace(/\|/g, '\\|')} | ${c.ours.replace(/\|/g, '\\|')} |`);

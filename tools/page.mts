// Slice runs/census.json + runs/fixed.json into the small runs/page.json the page imports.
import { readFileSync, writeFileSync } from 'node:fs';
const root = new URL('..', import.meta.url).pathname;
const census = JSON.parse(readFileSync(root + 'runs/census.json', 'utf8'));
const fixed = JSON.parse(readFileSync(root + 'runs/fixed.json', 'utf8'));
const bases: Record<number, unknown> = {};
for (const k of Object.keys(fixed.bases).map(Number).sort((a, b) => a - b)) {
  const c = census.bases[k];
  const f = fixed.bases[k];
  bases[k] = c
    ? { base: k, maxDigits: c.maxDigits, multisets: c.multisets, leaves: c.leaves, seconds: c.seconds, factorions: c.factorions, cycles: c.cycles, census: true }
    : { base: k, maxDigits: f.maxDigits, multisets: '0', leaves: 0, seconds: 0, factorions: f.factorions, cycles: [], census: false };
}
writeFileSync(root + 'runs/page.json', JSON.stringify({ threads: census.threads, bases }));
console.log('page.json', readFileSync(root + 'runs/page.json').length, 'bytes');

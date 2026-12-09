// Factorions (fixed points of SFD_b) for bases past the cycle census, on a
// worker pool. Usage: node tools/fixed.mts 21-38 [threads]
// Each (base, length) is split by the counts of the two largest digits.
// Finished tasks are cached in runs/.fixed/<base>/<n>-<k1>.<k2>.json.
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { cpus } from 'node:os';
import { mkdirSync, existsSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { searchFactorionsOfLength } from '../src/fixed.ts';
import { maxDigits } from '../src/sfd.ts';

interface FTask { base: number; n: number; prefix: number[] }
const here = fileURLToPath(import.meta.url);
const root = new URL('..', import.meta.url).pathname;
const cache = root + 'runs/.fixed/';

if (!isMainThread) {
  parentPort!.on('message', (t: FTask | null) => {
    if (!t) return process.exit(0);
    const t0 = performance.now();
    const s = searchFactorionsOfLength(t.base, t.n, true, t.prefix);
    parentPort!.postMessage({ ...t, nodes: s.nodes, found: s.found.map(String), seconds: (performance.now() - t0) / 1000 });
  });
} else {
  const [a, b] = (process.argv[2] ?? '21-30').split('-').map(Number);
  const threads = Number(process.argv[3]) || Math.max(1, cpus().length - 1);
  const file = (t: FTask) => `${cache}${t.base}/${t.n}-${t.prefix.join('.')}.json`;
  const tasks: FTask[] = [];
  for (let base = a; base <= (b || a); base++) {
    mkdirSync(`${cache}${base}`, { recursive: true });
    const D = maxDigits(base);
    for (let n = 1; n <= D; n++)
      if (base < 4) tasks.push({ base, n, prefix: [] });
      else for (let k1 = 0; k1 <= n; k1++) for (let k2 = 0; k1 + k2 <= n; k2++) tasks.push({ base, n, prefix: [k1, k2] });
  }
  const todo = tasks.filter((t) => !existsSync(file(t)));
  // costly lengths first within each base, bases in order
  todo.sort((x, y) => x.base - y.base || y.n - x.n);
  console.log(`${tasks.length} tasks, ${todo.length} to do, ${threads} threads`);
  const t0 = Date.now();
  let next = 0;
  let done = 0;
  await new Promise<void>((resolve) => {
    let alive = 0;
    if (todo.length === 0) return resolve();
    for (let i = 0; i < Math.min(threads, todo.length); i++) {
      const w = new Worker(here);
      alive++;
      const feed = () => w.postMessage(next < todo.length ? todo[next++] : null);
      w.on('message', (r: FTask & { nodes: number; found: string[]; seconds: number }) => {
        writeFileSync(file(r), JSON.stringify(r));
        done++;
        if (r.seconds > 20 || r.found.length || done % 500 === 0)
          console.log(`[${((Date.now() - t0) / 1000).toFixed(0)}s] ${done}/${todo.length} base ${r.base} n=${r.n} [${r.prefix}] nodes=${r.nodes} ${r.seconds.toFixed(1)}s${r.found.length ? ' found ' + r.found.join(',') : ''}`);
        feed();
      });
      w.on('exit', () => {
        if (--alive === 0) resolve();
      });
      feed();
    }
  });
  const outFile = root + 'runs/fixed.json';
  const out = existsSync(outFile) ? JSON.parse(readFileSync(outFile, 'utf8')) : { bases: {} };
  for (let base = a; base <= (b || a); base++) {
    const D = maxDigits(base);
    const rows = readdirSync(`${cache}${base}`).map((f) => JSON.parse(readFileSync(`${cache}${base}/${f}`, 'utf8')));
    const expected = tasks.filter((t) => t.base === base).length;
    if (rows.length !== expected) { console.log(`base ${base}: incomplete ${rows.length}/${expected}`); continue; }
    const lengths = Array.from({ length: D }, (_, i) => {
      const rs = rows.filter((r) => r.n === i + 1);
      return { n: i + 1, nodes: rs.reduce((s, r) => s + r.nodes, 0), seconds: +rs.reduce((s, r) => s + r.seconds, 0).toFixed(2) };
    });
    const found = rows.flatMap((r) => r.found).map(BigInt).sort((x, y) => (x < y ? -1 : 1)).map(String);
    out.bases[base] = {
      base,
      maxDigits: D,
      nodes: lengths.reduce((s, l) => s + l.nodes, 0),
      seconds: +lengths.reduce((s, l) => s + l.seconds, 0).toFixed(1),
      factorions: found,
      lengths,
    };
    console.log(`base ${base}: nodes=${out.bases[base].nodes} ${out.bases[base].seconds}s factorions=${found.join(',')}`);
  }
  out.threads = threads;
  out.updated = new Date().toISOString();
  writeFileSync(outFile, JSON.stringify(out, null, 1));
  console.log(`done in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
}

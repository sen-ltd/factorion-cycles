// Census of every cycle of SFD_b (factorions included) for a range of bases,
// on a worker_threads pool. Usage: node tools/census.mts 2-20 [threads]
// Finished tasks are cached in runs/.cache/<base>/<prefix>.json, so a run resumes.
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { cpus } from 'node:os';
import { mkdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { runTask, splitTasks, maxDigits, multisetCount, cycleOf, type Task, type TaskResult } from '../src/sfd.ts';

const here = fileURLToPath(import.meta.url);
const root = new URL('..', import.meta.url).pathname;
const cache = root + 'runs/.cache/';

if (!isMainThread) {
  parentPort!.on('message', (task: Task | null) => {
    if (!task) return process.exit(0);
    const t0 = performance.now();
    const r = runTask(task);
    parentPort!.postMessage({ ...r, seconds: (performance.now() - t0) / 1000 });
  });
} else {
  const [a, b] = (process.argv[2] ?? '2-12').split('-').map(Number);
  const threads = Number(process.argv[3]) || Math.max(1, cpus().length - 1);
  const file = (t: Task) => `${cache}${t.base}/${t.prefix.join('.') || 'all'}.json`;
  const tasks: Task[] = [];
  for (let base = b || a; base >= a; base--) {
    mkdirSync(`${cache}${base}`, { recursive: true });
    tasks.push(...splitTasks(base));
  }
  const todo = tasks.filter((t) => !existsSync(file(t)));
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
      w.on('message', (r: TaskResult & { seconds: number }) => {
        writeFileSync(file(r), JSON.stringify(r));
        done++;
        if (done % 20 === 0 || r.seconds > 30 || r.minima.length)
          console.log(`[${((Date.now() - t0) / 1000).toFixed(0)}s] ${done}/${todo.length} base ${r.base} [${r.prefix}] leaves=${r.leaves} ${r.seconds.toFixed(1)}s${r.minima.length ? ' minima ' + r.minima.join(',') : ''}`);
        feed();
      });
      w.on('exit', () => {
        if (--alive === 0) resolve();
      });
      feed();
    }
  });
  const out = existsSync(root + 'runs/census.json') ? JSON.parse(readFileSync(root + 'runs/census.json', 'utf8')) : { bases: {} };
  for (let base = a; base <= (b || a); base++) {
    const rows: (TaskResult & { seconds: number })[] = splitTasks(base).map((t) => JSON.parse(readFileSync(file(t), 'utf8')));
    const mins = [...new Set(rows.flatMap((r) => r.minima))].map(BigInt).sort((x, y) => (x < y ? -1 : 1));
    const cycles = mins.map((m) => cycleOf(m, base).map(String));
    out.bases[base] = {
      base,
      maxDigits: maxDigits(base),
      multisets: String(multisetCount(base)),
      leaves: rows.reduce((s, r) => s + r.leaves, 0),
      steps: rows.reduce((s, r) => s + r.steps, 0),
      seconds: +rows.reduce((s, r) => s + r.seconds, 0).toFixed(2),
      tasks: rows.length,
      factorions: cycles.filter((c) => c.length === 1).map((c) => c[0]),
      cycles: cycles.filter((c) => c.length > 1),
    };
    const o = out.bases[base];
    console.log(`base ${base}: D=${o.maxDigits} leaves=${o.leaves} ${o.seconds}s factorions=${o.factorions.join(',')} cycles=${o.cycles.map((c: string[]) => c.length).join(',')}`);
  }
  out.threads = threads;
  out.updated = new Date().toISOString();
  writeFileSync(root + 'runs/census.json', JSON.stringify(out, null, 1));
  console.log(`done in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
}

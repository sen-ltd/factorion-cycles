import { runTask, splitTasks, cycleOf } from './sfd.ts';

self.onmessage = (e: MessageEvent<{ base: number }>) => {
  const { base } = e.data;
  const t0 = performance.now();
  const tasks = splitTasks(base, 2e5);
  let leaves = 0;
  let steps = 0;
  const mins = new Set<string>();
  tasks.forEach((t, i) => {
    const r = runTask(t);
    leaves += r.leaves;
    steps += r.steps;
    r.minima.forEach((m) => mins.add(m));
    if (i % 8 === 0) self.postMessage({ progress: (i + 1) / tasks.length, leaves });
  });
  const cycles = [...mins].map(BigInt).sort((a, b) => (a < b ? -1 : 1)).map((m) => cycleOf(m, base).map(String));
  self.postMessage({ done: true, base, leaves, steps, cycles, ms: performance.now() - t0 });
};

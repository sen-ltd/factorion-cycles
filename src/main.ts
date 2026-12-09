import './style.css';
import { DIG, parseIn, fmt, show, sub } from './digits.ts';
import { sfd, orbit } from './sfd.ts';
import page from '../runs/page.json';
import verify from '../runs/verify.json';

interface BaseRow {
  base: number;
  maxDigits: number;
  multisets: string;
  leaves: number;
  seconds: number;
  factorions: string[];
  cycles: string[][];
  census: boolean;
}
const rows = page.bases as unknown as Record<string, BaseRow>;
const bases = Object.keys(rows).map(Number).sort((a, b) => a - b);
const cBases = bases.filter((b) => rows[b].census);
const topC = cBases[cBases.length - 1];
const topF = bases[bases.length - 1];

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

const SERIES = '#338ced';
const MARK = '#d9b45a';
const GRID = '#2c2f35';
const AXIS = '#9c9fa6';
const INK = '#ecebe7';

// ---------- lede ----------
{
  const leaves = cBases.reduce((s, b) => s + rows[b].leaves, 0);
  const secs = cBases.reduce((s, b) => s + rows[b].seconds, 0);
  const nCyc = cBases.reduce((s, b) => s + rows[b].cycles.length, 0);
  const nFac = bases.reduce((s, b) => s + rows[b].factorions.length - 2, 0);
  const c = verify.checks as { ok: boolean | null }[];
  const longest = cBases.reduce((m, b) => Math.max(m, ...rows[b].cycles.map((x) => x.length)), 0);
  const lb = cBases.find((b) => rows[b].cycles.some((x) => x.length === longest))!;
  $('lede').innerHTML =
    `The census walked <b>${fmt(leaves)}</b> digit multisets (${Math.round(secs / 60)} CPU-minutes, ${page.threads} worker threads) ` +
    `and found every cycle in bases 2 to ${topC}: <b>${nCyc}</b> cycles longer than one, the longest ${longest} numbers long (base ${lb}). ` +
    `A second, pruned search found every factorion up to base ${topF}: <b>${nFac}</b> nontrivial ones (1 and 2 are factorions in every base). ` +
    `${c.filter((x) => x.ok === true).length} of the ${c.length} published tables and claims checked came out the same. ` +
    `The one that did not is Wikipedia's table, whose base-9 row says “no cycles”: base 9 has a cycle of 15 numbers, starting at 308₉.`;
}

function fill(sel: HTMLSelectElement, list: number[], value: number) {
  sel.innerHTML = list.map((b) => `<option value="${b}"${b === value ? ' selected' : ''}>${b}</option>`).join('');
}
fill($('base'), Array.from({ length: 35 }, (_, i) => i + 2), 10);
fill($('ringBase'), cBases, 10);
fill($('runBase'), cBases.filter((b) => b <= 16), 13);

// ---------- follow a number ----------
function follow(xs: string, b: number) {
  const out = $('check');
  const x = parseIn(xs, b);
  const inp = $<HTMLInputElement>('inp');
  inp.classList.toggle('bad', x === null);
  if (x === null) {
    out.innerHTML = `<p class="small dim">Type a number written in base ${b} (digits ${DIG.slice(0, b)}).</p>`;
    return;
  }
  const s = x.toString(b);
  const terms = [...s].map((ch) => `${ch.toUpperCase()}!`);
  const y = sfd(x, b);
  const o = orbit(x, b, 5000);
  const cyc = o.path.slice(o.cycleAt);
  const shown = o.path.slice(0, 24);
  const chain = shown
    .map((v, i) => (i === o.cycleAt ? '<b>[</b> ' : '') + `<a data-v="${v.toString(b)}">${esc(show(v, b))}</a>`)
    .join(' → ');
  let fate: string;
  if (o.cycleAt < 0) fate = 'no repeat within 5000 steps';
  else if (cyc.length === 1 && o.cycleAt === 0) fate = `<span class="ok">a factorion: it maps to itself</span>`;
  else if (o.cycleAt === 0) fate = `<span class="warn">on a cycle of length ${cyc.length}</span>`;
  else if (cyc.length === 1) fate = `reaches the factorion ${show(cyc[0], b)} after ${o.cycleAt} step${o.cycleAt === 1 ? '' : 's'}`;
  else fate = `falls into a cycle of length ${cyc.length} (smallest ${show(cyc.reduce((m, v) => (v < m ? v : m)), b)}) after ${o.cycleAt} step${o.cycleAt === 1 ? '' : 's'}`;
  out.innerHTML =
    `<div class="sum">${terms.join(' + ')}<br>= ${esc(show(y, b))}${b === 10 ? '' : ` <span class="pw">(= ${fmt(y)} in decimal)</span>`}</div>` +
    `<div class="verdict">${fate}</div>` +
    `<div class="chain">${chain}${o.path.length > 24 ? ' → … (' + o.path.length + ' numbers before the repeat)' : o.cycleAt >= 0 ? ' <b>]</b>' : ''}</div>`;
  out.querySelectorAll<HTMLElement>('a[data-v]').forEach((a) =>
    a.addEventListener('click', () => {
      inp.value = a.dataset.v!;
      follow(a.dataset.v!, b);
    }),
  );
  history.replaceState(null, '', `#${b}:${s}`);
}
const go = () => follow($<HTMLInputElement>('inp').value, Number($<HTMLSelectElement>('base').value));
$('go').addEventListener('click', go);
$('inp').addEventListener('keydown', (e) => e.key === 'Enter' && go());
$('base').addEventListener('change', go);
document.querySelectorAll<HTMLButtonElement>('button[data-x]').forEach((btn) =>
  btn.addEventListener('click', () => {
    $<HTMLInputElement>('inp').value = btn.dataset.x!;
    $<HTMLSelectElement>('base').value = btn.dataset.b!;
    go();
  }),
);
function followValue(v: bigint, b: number) {
  $<HTMLInputElement>('inp').value = v.toString(b);
  $<HTMLSelectElement>('base').value = String(b);
  follow(v.toString(b), b);
  $('check').scrollIntoView({ behavior: 'smooth', block: 'center' });
}

// ---------- rings ----------
const rc = $<HTMLCanvasElement>('rings');
const rx = rc.getContext('2d')!;
let dots: { x: number; y: number; v: bigint; len: number }[] = [];
function drawRings(base: number, hover = -1) {
  const row = rows[base];
  const groups: bigint[][] = [...row.factorions.map((f) => [BigInt(f)]), ...row.cycles.map((c) => c.map(BigInt))];
  const w = rc.width;
  const H = rc.height;
  rx.clearRect(0, 0, w, H);
  rx.font = '20px ui-sans-serif, system-ui, sans-serif';
  rx.textAlign = 'center';
  dots = [];
  // each group gets a square cell of side k·(√len + 1.2) (+ a label strip); find the largest k that shelf-packs
  const weights = groups.map((g) => (g.length === 1 ? 1.2 : Math.sqrt(g.length) + 1.2));
  const LABEL = 30;
  const pack = (k: number) => {
    const lines: number[][] = [[]];
    let used = 0;
    weights.forEach((wt, i) => {
      const c = Math.max(56, wt * k);
      if (used + c > w - 20 && lines[lines.length - 1].length) {
        lines.push([]);
        used = 0;
      }
      lines[lines.length - 1].push(i);
      used += c;
    });
    const heights = lines.map((l) => Math.max(...l.map((i) => Math.max(56, weights[i] * k))) + LABEL);
    return { lines, heights, total: heights.reduce((x, y) => x + y, 0) };
  };
  let lo = 1;
  let hi = 400;
  for (let it = 0; it < 30; it++) {
    const mid = (lo + hi) / 2;
    if (pack(mid).total <= H - 10) lo = mid;
    else hi = mid;
  }
  const k = lo;
  const { lines, heights, total } = pack(k);
  let y0 = (H - total) / 2;
  lines.forEach((l, li) => {
    const cellW = (i: number) => Math.max(56, weights[i] * k);
    const lw = l.reduce((x, i) => x + cellW(i), 0);
    let x0 = (w - lw) / 2;
    const rowH = heights[li] - LABEL;
    l.forEach((i) => {
      const g = groups[i];
      const c = cellW(i);
      const cx = x0 + c / 2;
      const cy = y0 + rowH / 2;
      const r = g.length === 1 ? 0 : Math.max(10, c / 2 - 14);
      if (g.length > 1) {
        rx.strokeStyle = GRID;
        rx.lineWidth = 2;
        rx.beginPath();
        rx.arc(cx, cy, r, 0, Math.PI * 2);
        rx.stroke();
      }
      const dr = g.length > 1000 ? 2 : g.length > 200 ? 3 : g.length > 60 ? 4 : 6;
      g.forEach((v, j) => {
        const ang = -Math.PI / 2 + (2 * Math.PI * j) / g.length;
        const px = cx + r * Math.cos(ang);
        const py = cy + r * Math.sin(ang);
        const on = dots.length === hover;
        rx.fillStyle = g.length === 1 ? MARK : SERIES;
        rx.beginPath();
        rx.arc(px, py, on ? dr + 4 : j === 0 && g.length > 1 ? dr + 2 : dr, 0, Math.PI * 2);
        rx.fill();
        if (on) {
          rx.strokeStyle = INK;
          rx.lineWidth = 2;
          rx.stroke();
        }
        dots.push({ x: px, y: py, v, len: g.length });
      });
      rx.fillStyle = AXIS;
      const label = g.length === 1 ? show(g[0], base) : `${g.length}`;
      rx.fillText(label.length > 14 ? label.slice(0, 12) + '…' : label, cx, cy + r + 26);
      x0 += c;
    });
    y0 += heights[li];
  });
  if (!groups.length) {
    rx.fillStyle = AXIS;
    rx.fillText('nothing', w / 2, H / 2);
  }
  const nf = row.factorions.length;
  $('ringNote').textContent =
    `${nf} factorion${nf === 1 ? '' : 's'} (gold) and ${row.cycles.length} cycle${row.cycles.length === 1 ? '' : 's'} (blue, labelled with the length; the larger dot is the smallest number). ` +
    `All of them have at most ${row.maxDigits} digits.`;
  $('cycList').innerHTML =
    row.factorions.map((f) => `<div><b>factorion</b> <a data-v="${f}">${esc(show(BigInt(f), base))}</a></div>`).join('') +
    row.cycles
      .map(
        (c) =>
          `<div><b>${c.length}-cycle</b> ` +
          c.slice(0, 12).map((v) => `<a data-v="${v}">${esc(show(BigInt(v), base))}</a>`).join(' → ') +
          (c.length > 12 ? ' → …' : ' → ↺') +
          '</div>',
      )
      .join('');
  $('cycList').querySelectorAll<HTMLElement>('a[data-v]').forEach((a) => a.addEventListener('click', () => followValue(BigInt(a.dataset.v!), base)));
}
const ringBase = () => Number($<HTMLSelectElement>('ringBase').value);
$('ringBase').addEventListener('change', () => {
  drawRings(ringBase());
  drawBars();
  markRow(ringBase());
});
function nearest(e: MouseEvent): number {
  const r = rc.getBoundingClientRect();
  const sx = ((e.clientX - r.left) * rc.width) / r.width;
  const sy = ((e.clientY - r.top) * rc.height) / r.height;
  let best = -1;
  let bd = 18 * 18;
  dots.forEach((d, i) => {
    const q = (d.x - sx) ** 2 + (d.y - sy) ** 2;
    if (q < bd) {
      bd = q;
      best = i;
    }
  });
  return best;
}
rc.addEventListener('mousemove', (e) => {
  const i = nearest(e);
  drawRings(ringBase(), i);
  const tip = $('tip');
  if (i < 0) return void (tip.hidden = true);
  const d = dots[i];
  const b = ringBase();
  tip.hidden = false;
  tip.innerHTML = `${esc(show(d.v, b))}${b === 10 ? '' : `<br><span class="dim">${fmt(d.v)}</span>`}<br><span class="dim">→ ${esc(show(sfd(d.v, b), b))}</span>`;
  const r = rc.getBoundingClientRect();
  const pr = rc.parentElement!.getBoundingClientRect();
  tip.style.left = `${Math.min(r.left - pr.left + (d.x * r.width) / rc.width + 12, pr.width - 230)}px`;
  tip.style.top = `${r.top - pr.top + (d.y * r.height) / rc.height + 12}px`;
});
rc.addEventListener('mouseleave', () => {
  $('tip').hidden = true;
  drawRings(ringBase());
});
rc.addEventListener('click', (e) => {
  const i = nearest(e);
  if (i >= 0) followValue(dots[i].v, ringBase());
});

// ---------- bars: periodic points per base ----------
const bc = $<HTMLCanvasElement>('bars');
const bx = bc.getContext('2d')!;
const PAD = { l: 96, r: 16, t: 16, b: 44 };
const periodic = (b: number) => rows[b].factorions.length + rows[b].cycles.reduce((s, c) => s + c.length, 0);
function drawBars(hover = -1) {
  const w = bc.width;
  const h = bc.height;
  bx.clearRect(0, 0, w, h);
  const vals = cBases.map(periodic);
  const ymax = Math.ceil(Math.log10(Math.max(...vals)) + 0.1);
  const bw = (w - PAD.l - PAD.r) / cBases.length;
  const Y = (v: number) => h - PAD.b - ((h - PAD.t - PAD.b) * Math.log10(v)) / ymax;
  bx.font = '20px ui-sans-serif, system-ui, sans-serif';
  bx.textAlign = 'right';
  for (let e = 0; e <= ymax; e++) {
    const y = Y(10 ** e);
    bx.strokeStyle = GRID;
    bx.lineWidth = 1;
    bx.beginPath();
    bx.moveTo(PAD.l, y);
    bx.lineTo(w - PAD.r, y);
    bx.stroke();
    bx.fillStyle = AXIS;
    bx.fillText(fmt(10 ** e), PAD.l - 8, y + 7);
  }
  bx.textAlign = 'center';
  cBases.forEach((b, i) => {
    const x = PAD.l + i * bw + 2;
    const top = Y(vals[i]);
    const base0 = Y(1) + 0.01;
    const hh = Math.max(3, base0 - top + (vals[i] === 1 ? 3 : 0));
    bx.fillStyle = i === hover || b === ringBase() ? MARK : SERIES;
    const rr = Math.min(4, (bw - 4) / 2);
    bx.beginPath();
    bx.roundRect(x, base0 - hh, bw - 4, hh, [rr, rr, 0, 0]);
    bx.fill();
    bx.fillStyle = AXIS;
    bx.fillText(String(b), x + (bw - 4) / 2, h - PAD.b + 26);
  });
  bx.textAlign = 'left';
  bx.fillText('base', 4, h - PAD.b + 26);
  return bw;
}
const barAt = (e: MouseEvent) => {
  const r = bc.getBoundingClientRect();
  const sx = ((e.clientX - r.left) * bc.width) / r.width;
  const bw = (bc.width - PAD.l - PAD.r) / cBases.length;
  const i = Math.floor((sx - PAD.l) / bw);
  return i >= 0 && i < cBases.length ? i : -1;
};
bc.addEventListener('mousemove', (e) => {
  const i = barAt(e);
  drawBars(i);
  const tip = $('tip2');
  if (i < 0) return void (tip.hidden = true);
  const b = cBases[i];
  const row = rows[b];
  tip.hidden = false;
  tip.innerHTML =
    `base ${b}<br><span class="dim">${periodic(b)} numbers on a cycle<br>${row.factorions.length} factorions, ${row.cycles.length} cycles` +
    (row.cycles.length ? `<br>longest ${Math.max(...row.cycles.map((c) => c.length))}` : '') +
    '</span>';
  const r = bc.getBoundingClientRect();
  const pr = bc.parentElement!.getBoundingClientRect();
  tip.style.left = `${Math.min(e.clientX - pr.left + 12, pr.width - 230)}px`;
  tip.style.top = `${r.top - pr.top + 20}px`;
});
bc.addEventListener('mouseleave', () => {
  $('tip2').hidden = true;
  drawBars();
});
bc.addEventListener('click', (e) => {
  const i = barAt(e);
  if (i < 0) return;
  $<HTMLSelectElement>('ringBase').value = String(cBases[i]);
  drawRings(cBases[i]);
  drawBars();
  markRow(cBases[i]);
});
$('barNote').textContent =
  `Log scale. Base ${cBases.reduce((m, b) => (periodic(b) > periodic(m) ? b : m))} has the most: ${fmt(Math.max(...cBases.map(periodic)))} numbers on cycles. ` +
  `Click a bar to see its cycles above.`;

// ---------- base table ----------
function markRow(b: number) {
  document.querySelectorAll('#baseTable tr[data-b]').forEach((tr) => tr.classList.toggle('on', (tr as HTMLElement).dataset.b === String(b)));
}
$('baseTable').innerHTML =
  `<tr><th class="r">b</th><th class="r">D</th><th>nontrivial factorions</th><th class="r">cycles</th></tr>` +
  bases
    .map((b) => {
      const r = rows[b];
      const f = r.factorions.filter((x) => BigInt(x) > 2n);
      const fs = f.length ? f.map((x) => esc(show(BigInt(x), b))).join(', ') : '—';
      const cs = r.census ? (r.cycles.length ? r.cycles.map((c) => c.length).join(', ') : '—') : '<span class="dim">not run</span>';
      return `<tr data-b="${b}"><td class="num">${b}</td><td class="num">${r.maxDigits}</td><td class="num" style="text-align:left;word-break:break-all">${fs}</td><td class="num">${cs}</td></tr>`;
    })
    .join('');
document.querySelectorAll<HTMLElement>('#baseTable tr[data-b]').forEach((tr) =>
  tr.addEventListener('click', () => {
    const b = Number(tr.dataset.b);
    if (rows[b].census) {
      $<HTMLSelectElement>('ringBase').value = String(b);
      drawRings(b);
      drawBars();
      markRow(b);
    } else if (b <= 36 && rows[b].factorions.length > 2) followValue(BigInt(rows[b].factorions[2]), b);
  }),
);

// ---------- checks ----------
$('checks').innerHTML = (verify.checks as { source: string; claim: string; ours: string; ok: boolean | null }[])
  .map(
    (c) =>
      `<div class="chk-row"><span class="${c.ok ? 'ok' : c.ok === false ? 'ng' : 'warn'}">${c.ok ? '✓' : c.ok === false ? '≠' : '?'}</span> ` +
      `<b>${esc(c.source)}</b><br><span class="dim">claim:</span> ${esc(c.claim)}<br><span class="dim">ours:</span> ${esc(c.ours)}</div>`,
  )
  .join('');

// ---------- run here ----------
let worker: Worker | null = null;
$('run').addEventListener('click', () => {
  const b = Number($<HTMLSelectElement>('runBase').value);
  worker?.terminate();
  worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  const out = $('runOut');
  out.textContent = `base ${b}: walking ${fmt(rows[b].multisets)} multisets…`;
  worker.onmessage = (e) => {
    const m = e.data;
    if (!m.done) {
      out.textContent = `base ${b}: ${Math.round(m.progress * 100)}% (${fmt(m.leaves)} multisets)`;
      return;
    }
    const cyc = m.cycles as string[][];
    const same = JSON.stringify(cyc.filter((c) => c.length > 1)) === JSON.stringify(rows[b].cycles);
    out.innerHTML =
      `base ${b}: ${fmt(m.leaves)} multisets, ${fmt(m.steps)} steps of SFD${sub(b)}, ${(m.ms / 1000).toFixed(2)} s\n` +
      `factorions: ${cyc.filter((c) => c.length === 1).map((c) => show(BigInt(c[0]), b)).join(', ')}\n` +
      `cycles: ${cyc.filter((c) => c.length > 1).map((c) => c.length).join(', ') || 'none'}\n` +
      `<span class="${same ? 'ok' : 'ng'}">${same ? 'same as the census ✓' : 'differs from the census'}</span>`;
  };
  worker.postMessage({ base: b });
});

// ---------- start ----------
{
  const m = /^#(\d+):([0-9a-z]+)$/i.exec(location.hash);
  if (m && +m[1] >= 2 && +m[1] <= 36) {
    $<HTMLSelectElement>('base').value = m[1];
    $<HTMLInputElement>('inp').value = m[2];
    if (rows[m[1]]?.census) $<HTMLSelectElement>('ringBase').value = m[1];
  }
  go();
  drawRings(ringBase());
  drawBars();
  markRow(ringBase());
}

// 1,000 people without AFib. The heavy marks are the ones the model got wrong.
import { $, $$, fit, loop, clamp, lerp, ease, dice, calm, once } from './core.js';

const N = 1000;
const SETS = [
  [9, '0.9%', 'Across all ages, 9 in every 1,000 people without AFib got a false alarm.'],
  [29, '2.9%', 'From age 75 it was 29 in every 1,000. Fast and early beats are more common then, and some of them look like AFib.'],
];

export function alarms() {
  const c = $('#alarms');
  if (!c) return;
  const r = dice(11);
  const rank = [];
  Array.from({ length: N }, (_, i) => [r(), i])
    .sort((a, b) => a[0] - b[0])
    .forEach(([, i], k) => (rank[i] = k));
  let from = 0;
  let to = calm ? SETS[0][0] : 0;
  let t0 = null;
  let chosen = false;
  const l = loop(c, (t) => {
    const f = fit(c);
    if (!f) return;
    t0 ??= t;
    const { x, w, h } = f;
    const cols = w < 700 ? 40 : 100;
    const s = w / cols;
    const rh = h / (N / cols);
    const k = calm ? 1 : clamp((t - t0) / 0.9);
    for (let i = 0; i < N; i++) {
      const q = lerp(rank[i] < from ? 1 : 0, rank[i] < to ? 1 : 0, ease(clamp(k * 1.6 - (rank[i] / 29) * 0.6)));
      const W = lerp(1, s * 0.8, q);
      x.fillRect(((i % cols) + 0.5) * s - W / 2, Math.floor(i / cols) * rh + rh * 0.14, W, rh * 0.72);
    }
    l.moving = k < 1;
  });
  const buttons = $$('#alarmseg button');
  const set = (i) => {
    from = to;
    to = SETS[i][0];
    t0 = null;
    l.moving = l.dirty = true;
    $('#alarmpc').textContent = SETS[i][1];
    $('#alarmsay').textContent = SETS[i][2];
    buttons.forEach((b, j) => b.setAttribute('aria-pressed', String(i === j)));
  };
  buttons.forEach((b, i) => (b.onclick = () => {
    chosen = true;
    set(i);
  }));
  if (!calm) once(c, () => chosen || set(0));
}

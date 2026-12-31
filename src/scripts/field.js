// 365 lines that rearrange themselves into each statistic as you scroll.
import { $, $$, fit, scrub, clamp, ease, lerp, dice, calm } from './core.js';

const N = 365;
const PEOPLE = 346; // CIRCA-DOSE
const RETURNED = 164; // 47% of them
const EPISODES = 47;
const FELT = 10; // 37 / 10 = the study's 3.7 to 1
const TESTS = [45, 137, 228, 319];
const YEAR = [
  [23, 2],
  [58, 1],
  [121, 3],
  [149, 1],
  [204, 2],
  [251, 4],
  [318, 1],
];

const r = dice(7);
const jitter = Array.from({ length: N }, () => r());
const returned = new Set(
  Array.from({ length: PEOPLE }, (_, i) => [r(), i])
    .sort((a, b) => a[0] - b[0])
    .slice(0, RETURNED)
    .map(([, i]) => i),
);

/* A layout takes the box and returns a function: line number -> [centre x, top, width, height, opacity]. */

/** Up to 1 in 3: three equal groups, one heavy. */
function thirds(w, h) {
  const gap = w * 0.035;
  const block = (w - 2 * gap) / 3;
  const n = Math.ceil(N / 3);
  const s = block / n;
  return (i) => {
    const b = Math.floor(i / n);
    return [b * (block + gap) + ((i % n) + 0.5) * s, 0, b === 0 ? s + 0.7 : Math.min(1, s * 0.4), h, 1];
  };
}

/** 47%: one line for each person in the study. */
function people(w, h) {
  const rows = w < 700 ? 8 : 4;
  const per = Math.ceil(PEOPLE / rows);
  const s = w / per;
  const gap = h * 0.05;
  const rh = (h - gap * (rows - 1)) / rows;
  return (i) => {
    const k = Math.min(i, PEOPLE - 1);
    return [((k % per) + 0.5) * s, Math.floor(k / per) * (rh + gap), returned.has(i) ? Math.min(s * 0.62, 9) : 1, rh, i < PEOPLE ? 1 : 0];
  };
}

/** 79%: 47 episodes, 10 felt. */
function episodes(w, h) {
  const s = w / EPISODES;
  return (i) => {
    const b = Math.floor((i * EPISODES) / N);
    return [(b + 0.5) * s, 0, b < FELT ? s * 0.62 : 1, h, 1];
  };
}

/** A year of days. Heavy days stand full height, the rest stand at `rest`. */
function year(heavy, rest) {
  return (w, h) => {
    const rows = w < 700 ? 4 : 1;
    const per = Math.ceil(N / rows);
    const s = w / per;
    const gap = 26;
    const rh = (h - gap * (rows - 1)) / rows;
    return (i) => {
      const on = heavy(i);
      const H = on ? rh : rh * rest;
      return [((i % per) + 0.5) * s, Math.floor(i / per) * (rh + gap) + rh - H, on ? Math.max(4, s * 1.05) : Math.min(1, s * 0.45), H, 1];
    };
  };
}

const LAYOUTS = [
  thirds,
  people,
  episodes,
  year((i) => TESTS.includes(i), 0.32),
  year((i) => YEAR.some(([a, n]) => i >= a && i < a + n), 1),
];

export function field() {
  const sec = $('#field');
  if (!sec) return;
  const c = $('canvas', sec);
  const steps = $$('.step', sec);
  const marks = $$('.marks>*', sec);
  const last = LAYOUTS.length - 1;
  let was = '';
  scrub(sec, (k) => {
    const p = k * last;
    const i = Math.min(last - 1, Math.floor(p));
    const f = p - i;
    // Hold each picture, move to the next, hold again.
    const m = calm ? Math.round(f) : clamp((f - 0.3) / 0.5);
    const id = [i, m.toFixed(4), c.clientWidth, c.clientHeight].join();
    if (id === was) return;
    const g = fit(c);
    if (!g) return;
    was = id;
    const { x, w, h } = g;
    const from = LAYOUTS[i](w, h);
    const to = LAYOUTS[i + 1](w, h);
    for (let n = 0; n < N; n++) {
      const a = from(n);
      const b = to(n);
      const q = ease(clamp(m * 1.5 - (n / N) * 0.35 - jitter[n] * 0.15));
      const W = lerp(a[2], b[2], q);
      x.globalAlpha = lerp(a[4], b[4], q);
      x.fillRect(lerp(a[0], b[0], q) - W / 2, lerp(a[1], b[1], q), W, lerp(a[3], b[3], q));
    }
    x.globalAlpha = 1;
    const at = m > 0.5 ? i + 1 : i;
    steps.forEach((s, j) => {
      s.classList.toggle('on', j === at);
      s.classList.toggle('past', j < at);
    });
    marks.forEach((s, j) => s.classList.toggle('on', j === at && (m < 0.1 || m > 0.9)));
  });
}

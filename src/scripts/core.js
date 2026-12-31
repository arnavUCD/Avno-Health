// Shared drawing and timing helpers.
// D = one real minute of ECG: e (samples at 125 Hz), b (beat times), rr (spacing), p (AFib probability per second).
import D from '../data/minute.json';

export const { e: ECG, b: BEATS, rr: SPACING, p: PROB } = D;
export const HZ = 125;
export const ONSET = 30; // AFib begins at this second, in the expert's label
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const base = document.documentElement.dataset.base ?? '/';

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const lerp = (a, b, k) => a + (b - a) * k;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const ease = (k) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2);
export const out = (k) => 1 - (1 - k) ** 4;

/** Repeatable pseudo-random numbers, so every visit draws the same picture. */
export function dice(seed) {
  let q = seed;
  return () => (q = (q * 16807) % 2147483647) / 2147483647;
}

/** Sizes a canvas to its box. Returns a context in CSS pixels, or null while hidden. */
export function fit(c) {
  const w = c.clientWidth,
    h = c.clientHeight;
  if (!w || !h) return null;
  const d = Math.min(devicePixelRatio || 1, 2),
    W = Math.round(w * d),
    H = Math.round(h * d);
  if (c.width !== W || c.height !== H) {
    c.width = W;
    c.height = H;
  }
  const x = c.getContext('2d');
  x.setTransform(d, 0, 0, d, 0, 0);
  x.clearRect(0, 0, w, h);
  x.lineJoin = x.lineCap = 'round';
  x.strokeStyle = x.fillStyle = getComputedStyle(c).color;
  return { x, w, h };
}

/** Draws ECG seconds t0..t1 across the box. The line turns heavy from second 30. */
export function trace(x, w, h, t0, t1, { thin = 1.4, thick = 5, pad = 0.1, top = 1.16, bot = -0.32 } = {}) {
  const Y = (v) => h * pad + ((top - v) / (top - bot)) * h * (1 - 2 * pad);
  const step = Math.max(1, Math.floor(((t1 - t0) * HZ) / w / 1.5));
  const seg = (a, b, lw) => {
    x.lineWidth = lw;
    x.beginPath();
    for (let i = Math.floor(a * HZ), first = true; i <= b * HZ; i += step, first = false) {
      const v = ECG[((i % 7500) + 7500) % 7500] / 100,
        X = ((i / HZ - t0) / (t1 - t0)) * w;
      first ? x.moveTo(X, Y(v)) : x.lineTo(X, Y(v));
    }
    x.stroke();
  };
  for (let a = t0; a < t1;) {
    const m = ((a % 60) + 60) % 60,
      heavy = m >= ONSET - 1e-6;
    const b = Math.min(t1, a - m + (heavy ? 60 : ONSET));
    if (b > a) seg(a, b, heavy ? thick : thin);
    a = b + 1e-6;
  }
}

/* One animation frame for the whole page. A loop only runs while its element is on screen. */
const loops = [];
const seen = new IntersectionObserver(
  (es) =>
    es.forEach((e) => {
      const l = loops.find((l) => l.el === e.target);
      if (l) {
        l.on = e.isIntersecting;
        l.dirty = true;
      }
    }),
  { rootMargin: '80px' },
);

export function loop(el, draw, moving = true) {
  if (!el) return null;
  const l = { el, draw, moving, on: false, dirty: true };
  loops.push(l);
  seen.observe(el);
  return l;
}
export const redraw = () => loops.forEach((l) => (l.dirty = true));

let last = 0;
function tick(n) {
  const dt = Math.min(0.05, (n - last) / 1000);
  last = n;
  for (const l of loops)
    if (l.on && (l.dirty || (l.moving && (!calm || l.always)))) {
      l.dirty = false;
      l.draw(n / 1000, dt);
    }
  requestAnimationFrame(tick);
}
export function start() {
  requestAnimationFrame(tick);
  addEventListener('resize', redraw);
  document.fonts?.ready.then(redraw);
}

/** 0..1 through a tall section with a pinned child, smoothed so scrubbing glides. */
export function scrub(sec, draw, rate = 11) {
  let k = null;
  const l = loop(sec, (t, dt) => {
    const b = sec.getBoundingClientRect();
    if (!b.height) return;
    const to = clamp(-b.top / (b.height - innerHeight));
    k = k === null || calm ? to : lerp(k, to, 1 - Math.exp(-dt * rate));
    if (Math.abs(k - to) < 0.00002) k = to;
    draw(k, t, dt);
  });
  if (l) l.always = true;
  return l;
}

/** Runs once when an element first comes into view. */
export function once(el, fn, opt = { threshold: 0.35 }) {
  if (!el) return;
  new IntersectionObserver((es, o) => {
    if (es.some((e) => e.isIntersecting)) {
      o.disconnect();
      fn();
    }
  }, opt).observe(el);
}

/** Loads a numbered image sequence and returns the nearest frame that has arrived. */
export function frames(dir, n, on) {
  const im = [];
  let begun = false;
  return {
    start() {
      if (begun) return;
      begun = true;
      for (const i of [0, n - 1, ...Array(n).keys()]) {
        if (im[i]) continue;
        const m = (im[i] = new Image());
        m.decoding = 'async';
        m.onload = on;
        m.src = `${base}a/${dir}/${String(i).padStart(2, '0')}.webp`;
      }
    },
    best(i) {
      for (let d = 0; d < n; d++) for (const j of [i - d, i + d]) if (im[j]?.complete && im[j].naturalWidth) return im[j];
      return null;
    },
  };
}

// Patch page: drag to turn, and the battery's twenty days.
import { $, clamp, loop, frames, once, calm } from './core.js';

export function spin() {
  const box = $('#spin');
  if (!box) return;
  const c = $('#spincv');
  const x = c.getContext('2d');
  let a = 0;
  let v = 0;
  let drag = null;
  let held = false;
  let shown = null;
  const seq = frames('spin', 48, () => {});
  once(box, () => seq.start(), { rootMargin: '1200px' });
  const l = loop(box, (t, dt) => {
    const f = dt * 60;
    if (drag === null) {
      a += v * f;
      v *= 0.95 ** f;
      if (!held && !calm) a += 0.14 * f;
    }
    // Blend the two nearest frames, so a slow turn has no steps.
    const p = (((a / 7.5) % 48) + 48) % 48;
    const i = Math.floor(p);
    const k = p - i;
    const m = seq.best(i);
    const n = seq.best((i + 1) % 48);
    const id = p.toFixed(2) + (m?.src ?? '') + (n?.src ?? '');
    if (!m || id === shown) return;
    shown = id;
    x.clearRect(0, 0, 1200, 720);
    x.drawImage(m, 0, 0);
    if (n && n !== m && k > 0.02) {
      x.globalAlpha = k;
      x.drawImage(n, 0, 0);
      x.globalAlpha = 1;
    }
    c.setAttribute('aria-valuenow', String(Math.floor(i * 7.5)));
  });
  l.always = true;
  c.addEventListener('pointerdown', (e) => {
    drag = e.clientX;
    held = true;
    v = 0;
    c.setPointerCapture(e.pointerId);
  });
  c.addEventListener('pointermove', (e) => {
    if (drag === null) return;
    v = clamp((e.clientX - drag) * 0.4, -14, 14);
    a += v;
    drag = e.clientX;
  });
  for (const n of ['pointerup', 'pointercancel']) c.addEventListener(n, () => (drag = null));
  c.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: -7.5, ArrowRight: 7.5 }[e.key];
    if (!d) return;
    e.preventDefault();
    held = true;
    a = Math.round(a / 7.5) * 7.5 + d;
  });
}

export function battery() {
  const d = $('#days');
  if (!d) return;
  const day = (_, i) => `<i style="--h:${100 - i * 5}%;--d:${i * 45}ms"></i>`;
  d.innerHTML = Array.from({ length: 20 }, day).join('') + '<i></i>';
  once(d, () => d.classList.add('in'));
}

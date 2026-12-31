// The patch opens: a live camera move, driven by scroll, with labels pinned to the moving parts.
import { $, $$, base, clamp, once, scrub } from './core.js';
import { lenis } from './motion.js';
import { HOLD, PART, EDGE, camera, lifts, spot } from './shot.js';

const SLOW = 2.4; // a rest takes this much more scrolling than a move
const REST = 56; // pictures averaged once the camera stops

/* Scroll position <-> film time: moves pass at one speed, rests are stretched. */
const MAP = [[0, 0]];
for (const [a, b] of [...HOLD, [100, 100]]) {
  const [t, s] = MAP.at(-1);
  MAP.push([a, s + a - t]);
  if (b > a) MAP.push([b, s + a - t + (b - a) * SLOW]);
}
const TOTAL = MAP.at(-1)[1];
function across(v, from, to) {
  let i = 1;
  while (i < MAP.length - 1 && MAP[i][from] < v) i++;
  const a = MAP[i - 1];
  const b = MAP[i];
  return a[to] + (b[to] - a[to]) * clamp((v - a[from]) / (b[from] - a[from] || 1));
}
const timeAt = (k) => across(k * TOTAL, 1, 0);
const scrollAt = (t) => across(t, 0, 1) / TOTAL;

export function film() {
  const sec = $('#ex');
  const html = document.documentElement;
  // without motion or WebGL, the page shows a still and the list
  if (!sec || !html.classList.contains('gl')) return;
  const pin = $('.pin', sec);
  const c = $('#film');
  const title = $('#ex-h');
  const shut = $('#shut');
  const labels = $$('#lay li');
  const all = $('#all');
  const names = $$('li', all);
  const stack = $$('#stack button');
  const svg = $('#lead');
  const NS = 'http://www.w3.org/2000/svg';
  const make = (tag, cls) => {
    const e = document.createElementNS(NS, tag);
    e.setAttribute('class', cls);
    if (tag === 'path') e.setAttribute('pathLength', '1');
    svg.append(e);
    return e;
  };
  const lines = labels.map(() => [make('path', 'ln'), make('circle', 'dot')]);
  const six = names.map((_, i) => {
    const p = make('path', 'ln six');
    p.style.setProperty('--d', `${i * 70}ms`);
    return p;
  });

  const views = { land: camera(false), port: camera(true) };
  let kind = 'land';
  let room = null; // the renderer, once it has loaded
  let W = 0;
  let H = 0;
  let boxes = [];
  let was = -1;
  let still = 0; // pictures drawn since the last move
  let quality = 1; // share of full resolution, lowered on slower devices
  let floor = 1; // and never below this
  let slow = 0;
  let placed = false;

  function size() {
    W = pin.clientWidth;
    H = pin.clientHeight;
    if (!W || !H) return;
    kind = W / H < 0.95 ? 'port' : 'land';
    sec.classList.toggle('port', kind === 'port');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    // at least twice as fine as the page, up to 4K
    const own = devicePixelRatio || 1;
    const most = Math.sqrt((matchMedia('(pointer:coarse)').matches ? 3.7e6 : 3840 * 2160) / (W * H));
    const d = Math.min(Math.max(2, Math.min(own, 3)), most);
    floor = Math.min(1, Math.max(0.5, (Math.min(own, 2) * 0.8) / d));
    quality = Math.max(quality, floor);
    room?.resize(Math.round(W * d), Math.round(H * d));
    // labels never move, so they are measured once
    boxes = labels.map((l) => [l.offsetLeft, l.offsetTop, l.offsetWidth, l.offsetHeight]);
    was = -1;
    placed = false;
  }
  async function open() {
    try {
      const { studio } = await import('./studio.js');
      room = await studio(c, `${base}a/model/patch.bin`);
      size();
      c.classList.add('on');
    } catch (e) {
      console.warn('3D view unavailable', e);
      html.classList.remove('gl');
    }
  }
  c.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    room = null;
  });
  c.addEventListener('webglcontextrestored', open);
  new ResizeObserver(size).observe(pin);
  document.fonts?.ready.then(size);
  size();
  once(sec, open, { rootMargin: '2400px' });

  function paint(k, v, up, dt) {
    if (!room) {
      was = k;
      return;
    }
    if (k !== was) {
      still = 0;
      // two dozen slow frames in a row: draw fewer pixels
      slow = dt > 0.021 ? slow + 1 : Math.max(0, slow - 2);
      const least = dt > 0.045 ? floor / 2 : floor; // only a device without a graphics card gets here
      if (slow > 24 && quality > least) {
        quality = Math.max(least, quality * 0.85);
        slow = 0;
      }
    } else still++;
    was = k;
    if (still < REST) room.draw(v, up, still, still ? 1 : quality, still === REST - 1 ? 1 : 0.16);
  }

  function draw(k, now, dt) {
    if (!W) return;
    const moved = k !== was;
    if (!moved && still >= REST) return;
    const t = timeAt(k);
    const v = views[kind](t, W, H);
    const up = lifts(t);
    paint(k, v, up, dt);
    if (!moved && placed) return; // the labels are already in place
    placed = true;
    const pin3 = ([x, y, z], i) => spot(v, [x, y, z + up[i]], W, H);

    title.classList.toggle('on', t < 8);
    shut.classList.toggle('on', t > 98.6);
    const part = HOLD.findIndex(([a, b]) => t > a - 1.6 && t < b + 1.1);
    labels.forEach((l, i) => {
      const on = i === part;
      l.classList.toggle('on', on);
      const [ln, dot] = lines[i];
      ln.classList.toggle('on', on);
      dot.classList.toggle('on', on);
      const [lx, ly, lw] = boxes[i];
      const [ax, ay] = pin3(PART[kind][i], i);
      dot.setAttribute('cx', ax);
      dot.setAttribute('cy', ay);
      if (kind === 'port') {
        ln.setAttribute('d', `M${ax} ${ay + 7}L${ax} ${ly}`);
        return;
      }
      // from the part, at an angle, then level into the label's own rule
      const end = lx + lw / 2 < ax ? lx + lw : lx;
      const s = Math.sign(end - ax);
      const bend = ax + s * Math.min(Math.abs(ly - ay) * 0.6, Math.abs(end - ax) * 0.85);
      const g = Math.hypot(bend - ax, ly - ay) || 1;
      ln.setAttribute('d', `M${ax + ((bend - ax) / g) * 7} ${ay + ((ly - ay) / g) * 7}L${bend} ${ly}L${end} ${ly}`);
    });
    all.classList.toggle('on', part === 6);
    six.forEach((s, i) => {
      s.classList.toggle('on', part === 6 && kind === 'land');
      if (kind === 'port') return;
      const q = pin3(EDGE[i], i);
      const n = names[i];
      const left = i % 2 === 1;
      const edge = left ? n.offsetLeft : n.offsetLeft + n.offsetWidth;
      n.style.transform = `translateY(${q[1].toFixed(1)}px)`;
      s.setAttribute('d', `M${q[0] + (left ? -6 : 6)} ${q[1]}L${edge} ${q[1]}`);
    });
    stack.forEach((b, i) => b.classList.toggle('on', i === part || part === 6));
  }
  scrub(sec, draw, 7);

  stack.forEach((b, i) =>
    b.addEventListener('click', () => {
      const [a, z] = HOLD[i];
      const y = sec.getBoundingClientRect().top + scrollY + scrollAt((a + z) / 2) * (sec.offsetHeight - innerHeight);
      if (lenis) lenis.scrollTo(y, { duration: 2 });
      else scrollTo(0, y);
    }),
  );
}

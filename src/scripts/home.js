// Hero, the day you can drag through, and the patch that comes apart.
import { $, $$, fit, trace, loop, scrub, clamp, lerp, calm, frames, once, out } from './core.js';

export function hero() {
  const c = $('#live');
  if (!c) return;
  const lab = $('#livelabel'),
    h = $('.hero h1'),
    img = $('.stage img'),
    sec = $('.hero');
  let was = null,
    t0 = null,
    mx = 0,
    my = 0,
    ax = 0,
    ay = 0;
  if (!calm && matchMedia('(pointer:fine)').matches)
    sec.addEventListener('pointermove', (e) => {
      mx = e.clientX / innerWidth - 0.5;
      my = e.clientY / innerHeight - 0.5;
    });
  loop(c, (t) => {
    const f = fit(c);
    if (!f) return;
    t0 ??= t;
    const span = clamp(f.w / 150, 3.6, 10),
      s0 = calm ? 30 - span * 0.5 : 26.2 - span * 0.55 + (t - t0),
      age = t - t0;
    f.x.save();
    if (!calm && age < 1.6) {
      f.x.beginPath();
      f.x.rect(0, 0, f.w * out(age / 1.6), f.h);
      f.x.clip();
    }
    trace(f.x, f.w, f.h, s0, s0 + span, { thick: clamp(f.w / 210, 4, 8), thin: 1.5 });
    f.x.restore();
    const af = (((s0 + span * 0.62) % 60) + 60) % 60 >= 30;
    if (af !== was) {
      was = af;
      lab.textContent = af ? 'AFib' : 'Steady rhythm';
      lab.style.fontWeight = af ? 800 : 400;
      h.style.setProperty('--w', af ? 800 : 300);
    }
    if (!calm) {
      ax = lerp(ax, mx, 0.05);
      ay = lerp(ay, my, 0.05);
      const y = Math.min(scrollY, innerHeight);
      img.style.translate = `${(-ax * 26).toFixed(2)}px ${(-ay * 16 - y * 0.16).toFixed(2)}px`;
      img.style.rotate = `${(ax * 1.6 - y * 0.006).toFixed(3)}deg`;
    }
  });
}

export function night() {
  const r = $('#time');
  if (!r) return;
  const clock = $('#clock'),
    hand = $('#hand'),
    say = $('#saying'),
    what = $('#saywhat'),
    c = $('#nightecg'),
    svg = $('#ticks');
  let touched = false,
    s = '';
  for (let i = 0; i <= 288; i++) {
    const m = i * 5,
      a = m >= 134 && m <= 176,
      h = m % 60 === 0;
    s += `<rect x="${(i / 288) * 1000 - (a ? 1.45 : 0.35)}" y="${a ? 0 : h ? 16 : 26}" width="${a ? 2.9 : 0.7}" height="${a ? 46 : h ? 30 : 20}" fill="#fff" opacity="${a ? 1 : h ? 0.9 : 0.5}"/>`;
  }
  svg.setAttribute('viewBox', '0 0 1000 46');
  svg.innerHTML = s;
  const inEp = (m) => m >= 134 && m < 176;
  const fmt = (m) => {
    const h = Math.floor(m / 60) % 24;
    return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
  };
  const words = (m) =>
    inEp(m)
      ? ['You slept through this', 'AFib began at 2:14 AM and lasted 42 minutes. You’d have woken up feeling fine.']
      : m < 134
        ? ['Asleep, heart steady', 'The patch has been recording since you got into bed.']
        : m < 480
          ? ['Over by 2:56', 'It stopped on its own, hours before the alarm went off.']
          : m < 1050
            ? ['A clean ECG, all day', 'This is when appointments happen. A test now would find nothing.']
            : ['Home for the evening', 'Last night’s 42 minutes are still in the record, ready to show someone.'];
  const l = loop(
    c,
    () => {
      const f = fit(c);
      if (!f) return;
      const m = +r.value,
        sp = clamp(f.w / 150, 3, 9),
        a = inEp(m) ? 32 + (m - 134) * 0.4 : 4 + ((m * 0.7) % Math.max(1, 24 - sp));
      trace(f.x, f.w, f.h, a, a + sp, { thick: clamp(f.w / 230, 4, 7), thin: 1.4 });
    },
    false,
  );
  const put = () => {
    const m = +r.value,
      w = words(m);
    clock.textContent = fmt(m);
    clock.style.fontWeight = inEp(m) ? 700 : 300;
    hand.style.left = (m / 1439) * 100 + '%';
    if (say.textContent !== w[0]) {
      say.textContent = w[0];
      what.textContent = w[1];
      if (!calm)
        for (const e of [say, what])
          e.animate(
            [
              { opacity: 0, transform: 'translateY(14px)' },
              { opacity: 1, transform: 'none' },
            ],
            { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' },
          );
    }
    r.setAttribute('aria-valuetext', fmt(m) + (inEp(m) ? ', AFib' : ', steady'));
    l.dirty = true;
  };
  r.addEventListener('input', () => {
    touched = true;
    put();
  });
  r.addEventListener('pointerdown', () => (touched = true));
  put();
  // The first time it's on screen, the clock runs from midnight to 2:14.
  if (!calm) {
    r.value = 0;
    put();
    once(
      clock,
      () => {
        const s = performance.now(),
          D = 2600;
        (function go(n) {
          if (touched) return;
          const k = clamp((n - s) / D);
          r.value = Math.round(134 * (1 - (1 - k) ** 3));
          put();
          if (k < 1) requestAnimationFrame(go);
        })(s);
      },
      { threshold: 0.6 },
    );
  }
}

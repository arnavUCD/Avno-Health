// Science: one real minute, second by second, and the false-alarm field.
import { $, $$, fit, trace, loop, clamp, lerp, ease, dice, calm, once, BEATS, SPACING, PROB } from './core.js';

export function lab() {
  if (!$('#labcv')) return;
  {
    const c = $('#labcv'),
      r = $('#sec'),
      pv = $('#pv'),
      pl = $('#pl'),
      pt = $('#pt'),
      pb = $('#play');
    let playing = null;
    const l = loop(
      c,
      () => {
        const f = fit(c);
        if (!f) return;
        const { x, w, h } = f,
          s = +r.value,
          small = w < 700,
          fs = small ? 13 : 15,
          X = (t) => (t / 60) * w,
          a = h * 0.44,
          b0 = h * 0.5,
          b1 = h * 0.72,
          p0 = h * 0.79,
          p1 = h - 2;
        x.globalAlpha = 0.1;
        x.fillRect(X(s), 0, Math.max(w / 60, 3), h);
        x.globalAlpha = 1;
        x.save();
        x.beginPath();
        x.rect(0, 0, w, a);
        x.clip();
        trace(x, w, a, 0, 59.9, { thin: 1, thick: small ? 1.3 : 2, pad: 0.12 });
        x.restore();
        BEATS.forEach((b, i) => {
          const y = b1 - ((SPACING[i] - 0.4) / 1.2) * (b1 - b0);
          x.beginPath();
          x.arc(X(b), y, b >= 30 ? (small ? 3 : 5) : small ? 1.6 : 2.4, 0, 7);
          x.fill();
        });
        PROB.forEach((p, i) => {
          const H = Math.max(1.5, p * (p1 - p0));
          x.globalAlpha = i === s ? 1 : 0.82;
          x.fillRect(X(i) + 0.5, p1 - H, w / 60 - 1.5, H);
        });
        x.globalAlpha = 1;
        x.font = `500 ${fs}px Geist,sans-serif`;
        x.textBaseline = 'top';
        const tag = (t, y) => {
          const W = x.measureText(t).width;
          const k = x.fillStyle;
          x.fillStyle = '#fff';
          x.fillRect(0, y - 3, W + 10, fs + 7);
          x.fillStyle = k;
          x.fillText(t, 0, y);
        };
        tag('ECG', 2);
        tag('Time between beats', b0 - 14);
        tag('AFib probability', p0 - 12);
      },
      false,
    );
    const put = () => {
      const s = +r.value,
        p = Math.round(PROB[s] * 100);
      pv.firstChild.data = p;
      pl.textContent = p >= 50 ? 'AFib' : 'Steady rhythm';
      pl.style.fontWeight = p >= 50 ? 800 : 400;
      pv.style.fontWeight = p >= 50 ? 700 : 300;
      pt.textContent = `Second ${s + 1} of 60`;
      r.setAttribute('aria-valuetext', `Second ${s + 1}, ${p}% AFib`);
      l.dirty = true;
    };
    const stop = () => {
      clearInterval(playing);
      playing = null;
      pb.textContent = 'Play the minute';
    };
    r.addEventListener('input', () => {
      stop();
      put();
    });
    const at = (e) => {
      stop();
      const b = c.getBoundingClientRect();
      r.value = clamp(Math.floor(((e.clientX - b.left) / b.width) * 60), 0, 59);
      put();
    };
    c.addEventListener('pointerdown', (e) => {
      c.setPointerCapture(e.pointerId);
      at(e);
    });
    c.addEventListener('pointermove', (e) => {
      if (e.buttons) at(e);
    });
    pb.onclick = () => {
      if (playing) return stop();
      if (+r.value >= 59) r.value = 0;
      pb.textContent = 'Pause';
      playing = setInterval(() => {
        if (+r.value >= 59) return stop();
        r.value = +r.value + 1;
        put();
      }, 180);
    };
    put();
  }
}

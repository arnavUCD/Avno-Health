// The app's ring: one line per heartbeat. The longer the wait before a beat, the longer its line.
import { $, $$, fit, trace, loop, clamp, calm, BEATS, SPACING, PROB } from './core.js';

function beats(mode) {
  if (mode === 'live') return BEATS.map((t, i) => [t, SPACING[i]]);
  const o = [];
  let t = 0,
    i = mode === 'afib' ? 33 : 1;
  while (t < 60) {
    const r = SPACING[i];
    if (mode === 'pause' && t > 21 && t < 22) {
      t += 3.7;
      o.push([t, 3.7]);
      i++;
      continue;
    }
    if (mode === 'lost' && t > 14 && t < 46) {
      t += r;
      continue;
    }
    o.push([t, r]);
    t += r;
    i++;
    if (mode === 'afib' ? i >= SPACING.length : i > 30) i = mode === 'afib' ? 33 : 1;
  }
  return o;
}
function ring(c) {
  let mode = c.dataset.mode,
    bt = beats(mode),
    t0 = null;
  const big = c.dataset.big,
    l = loop(c, (t) => {
      const f = fit(c);
      if (!f) return;
      t0 ??= t;
      const { x, w } = f,
        R = w / 2,
        now = calm ? 59.9 : mode === 'live' ? (t + 27) % 60 : Math.min(59.9, (t - t0) * 18),
        turn = mode === 'live' && !calm;
      const r0 = R * 0.6;
      for (const [b, r] of bt) {
        let age = now - b;
        if (turn && age < 0) age += 60;
        if (age < 0) continue;
        const g = (b / 60) * Math.PI * 2 - Math.PI / 2,
          L = clamp((r - 0.38) / 1.1, 0.07, 1) * R * 0.36,
          heavy = mode === 'afib' || (mode === 'live' && b >= 30);
        x.globalAlpha = turn ? clamp(1.12 - age / 62, 0.12, 1) : 1;
        x.lineCap = 'butt';
        x.lineWidth = heavy ? w * 0.0115 : w * 0.005;
        x.beginPath();
        x.moveTo(R + Math.cos(g) * r0, R + Math.sin(g) * r0);
        x.lineTo(R + Math.cos(g) * (r0 + L), R + Math.sin(g) * (r0 + L));
        x.stroke();
      }
      x.globalAlpha = 1;
      if (mode === 'lost') {
        x.lineWidth = w * 0.004;
        x.setLineDash([1, w * 0.016]);
        x.beginPath();
        x.arc(R, R, r0 + 4, (14 / 60) * Math.PI * 2 - Math.PI / 2, (46.5 / 60) * Math.PI * 2 - Math.PI / 2);
        x.stroke();
        x.setLineDash([]);
      }
      if (turn) {
        const g = (now / 60) * Math.PI * 2 - Math.PI / 2;
        x.beginPath();
        x.arc(R + Math.cos(g) * (r0 - w * 0.03), R + Math.sin(g) * (r0 - w * 0.03), w * 0.009, 0, 7);
        x.fill();
      }
      const af = mode === 'afib' || (mode === 'live' && now >= 30),
        near_ = bt.filter((b) => b[0] <= now && b[0] > now - 8),
        hr = near_.length > 2 ? Math.round(60 / (near_.reduce((s, b) => s + b[1], 0) / near_.length)) : null;
      x.textAlign = 'center';
      x.textBaseline = 'alphabetic';
      x.font = `500 ${w * 0.24}px Geist,sans-serif`;
      try {
        x.letterSpacing = -w * 0.013 + 'px';
      } catch (e) {}
      x.fillText(mode === 'lost' ? '?' : mode === 'pause' ? '3.7 s' : (hr ?? 72), R - w * 0.006, R + w * 0.075);
      try {
        x.letterSpacing = '0px';
      } catch (e) {}
      x.font = `500 ${Math.max(12, w * 0.047)}px Geist,sans-serif`;
      x.fillText(mode === 'lost' ? 'Press the patch down' : mode === 'pause' ? 'without a beat' : 'beats a minute', R, R + w * 0.155);
      const say = c.closest('.ph')?.querySelector('[data-say]');
      if (say) {
        const s = af ? 'Possible AFib' : 'Sinus rhythm, no AF found';
        if (say.textContent !== s) {
          say.textContent = s;
          say.style.fontWeight = af ? 700 : 400;
          c.closest('.ph').querySelector('[data-sub]').textContent = af ? 'A doctor has to confirm it on the ECG' : 'In the last minute';
        }
      }
      l.moving = mode === 'live' || now < 59.9;
    });
  return (m) => {
    mode = m;
    bt = beats(m);
    t0 = null;
    l.moving = true;
    l.dirty = true;
  };
}

export function rings() {
  const rings = new Map($$('canvas.ring').map((c) => [c, ring(c)]));
  if ($('#modes')) {
    const say = {
      steady: 'Every line is close to the same length. The heart is keeping time.',
      afib: 'No two waits are alike. That unevenness is what AFib looks like, and you can see it without knowing what an ECG is.',
      pause: 'One long line after an empty stretch. The heart waited 3.7 seconds before this beat.',
      lost: 'The patch moved or came loose. The app leaves the space empty instead of guessing.',
    };
    $$('#modes button').forEach(
      (b) =>
        (b.onclick = () => {
          $$('#modes button').forEach((o) => o.setAttribute('aria-pressed', o === b));
          rings.get($('#bigring'))(b.dataset.m);
          $('#ringsay').textContent = say[b.dataset.m];
        }),
    );
  }
}

/** Small still strips and the four steps of the model. */
export function strips() {
  $$('canvas[data-strip]').forEach((c) =>
    loop(
      c,
      () => {
        const f = fit(c);
        if (!f) return;
        const [a, b] = c.dataset.strip.split(',').map(Number);
        trace(f.x, f.w, f.h, a, b, { thin: 1.2, thick: +c.dataset.w || 2.4 });
      },
      false,
    ),
  );
  $$('canvas[data-flow]').forEach((c) =>
    loop(
      c,
      () => {
        const f = fit(c);
        if (!f) return;
        const { x, w, h } = f,
          k = c.dataset.flow,
          T = (t) => ((t - 24) / 12) * w;
        if (k === 'raw') trace(x, w, h, 24, 36, { thin: 1.2, thick: 1.2 });
        if (k === 'beats') {
          x.globalAlpha = 0.25;
          trace(x, w, h, 24, 36, { thin: 1.2, thick: 1.2 });
          x.globalAlpha = 1;
          BEATS.filter((b) => b > 24 && b < 36).forEach((b) => {
            x.beginPath();
            x.arc(T(b), h * 0.18, 4.5, 0, 7);
            x.fill();
          });
        }
        if (k === 'space')
          BEATS.forEach((b, i) => {
            if (b > 24 && b < 36) {
              const H = (SPACING[i] / 1.6) * h * 0.8;
              x.fillRect(T(b) - 1, h * 0.9 - H, b >= 30 ? 5 : 1.5, H);
            }
          });
        if (k === 'prob')
          PROB.slice(24, 36).forEach((p, i) => {
            const H = Math.max(1.5, p * h * 0.8);
            x.fillRect((i / 12) * w + 1, h * 0.9 - H, w / 12 - 3, H);
          });
      },
      false,
    ),
  );
}

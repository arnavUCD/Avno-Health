// Page-wide motion: smooth scrolling, headline reveals, rules that draw themselves, numbers that gain weight.
import Lenis from 'lenis';
import { $, $$, calm, once, out, clamp, BEATS, loop } from './core.js';

export let lenis = null;

/** Wraps each word so it can rise out of a mask. Text stays whole for screen readers and search. */
function split(h) {
  const walk = (n) =>
    [...n.childNodes].forEach((c) => {
      if (c.nodeType === 1) return c.tagName === 'BR' ? null : walk(c);
      if (c.nodeType !== 3 || !c.data.trim()) return;
      const f = document.createDocumentFragment();
      c.data.split(/(\s+)/).forEach((t) => {
        if (!t.trim()) return f.append(t);
        const o = document.createElement('span'),
          i = document.createElement('span');
        o.className = 'wd';
        i.textContent = t;
        o.append(i);
        f.append(o);
      });
      c.replaceWith(f);
    });
  walk(h);
}

/** Staggers by line, so each line rises as one. */
function rise(h) {
  let y = null,
    line = -1;
  for (const w of $$('.wd', h)) {
    if (y === null || Math.abs(w.offsetTop - y) > 12) {
      line++;
      y = w.offsetTop;
    }
    w.style.setProperty('--d', line * 90 + 'ms');
  }
  h.classList.add('in');
}

function count(el) {
  const to = +el.dataset.count,
    n = el.firstChild,
    dec = +(el.dataset.dec || 0),
    s = performance.now(),
    D = 1500;
  (function go(t) {
    const k = clamp((t - s) / D),
      e = out(k);
    n.data = (to * e).toFixed(dec);
    el.style.fontWeight = Math.round(120 + 380 * e);
    if (k < 1) requestAnimationFrame(go);
  })(s);
}

export function motion() {
  if (calm) return;
  lenis = new Lenis({ lerp: 0.115, wheelMultiplier: 1, autoRaf: true, anchors: false });

  const heads = $$('main .xxl, main .xl, main .l').filter((h) => !h.closest('[data-still]'));
  heads.forEach((h) => {
    split(h);
    once(h, () => document.fonts.ready.then(() => rise(h)), { threshold: 0.12 });
  });
  $$('.ls>li, .team>li, .facts>div, .two .c, .plan>li, .spec>div, .up').forEach((e) =>
    once(e, () => e.classList.add('in'), { threshold: 0.15 }),
  );
  $$('[data-count]').forEach((e) => {
    e.style.fontWeight = 120;
    once(e, () => count(e), { threshold: 0.3 });
  });

  // Pictures drift a little slower than the page.
  $$('[data-drift]').forEach((e) =>
    loop(e.parentElement, () => {
      const b = e.parentElement.getBoundingClientRect(),
        k = clamp((b.top + b.height / 2) / innerHeight, -0.5, 1.5) - 0.5;
      e.style.transform = `translate3d(0,${(k * +e.dataset.drift).toFixed(1)}px,0) scale(1.08)`;
    }),
  );

  // The wordmark in the footer beats: each letter thickens with the real heartbeats, one after another.
  const word = $('footer .word');
  if (word) {
    const ls = [...word.textContent].map((c) => {
      const s = document.createElement('span');
      s.textContent = c;
      return s;
    });
    word.replaceChildren(...ls);
    loop(word, (t) =>
      ls.forEach((s, i) => {
        const m = (t - i * 0.07) % 28,
          b = BEATS.findLast((b) => b <= m) ?? 0;
        s.style.fontWeight = Math.round(420 + 480 * Math.exp(-(m - b) * 5));
      }),
    );
  }
}

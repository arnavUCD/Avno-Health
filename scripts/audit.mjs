// node scripts/audit.mjs WIDTH : contrast, overflow, stuck-hidden text and script errors on every page
import { createRequire } from 'module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const W = +process.argv[2], b = await chromium.launch(), root = process.argv[3] || 'http://localhost:4321';
await Promise.all(['/', '/patch/', '/app/', '/science/', '/clinicians/', '/about/', '/follow/', '/404.html'].map(async (p) => {
  const pg = await b.newPage({ viewport: { width: W, height: W < 600 ? 800 : 900 }, isMobile: W < 600, hasTouch: W < 600 });
  pg.on('pageerror', (e) => console.log(p, 'ERR', e.message));
  pg.on('response', (r) => r.status() >= 400 && console.log(p, r.status(), r.url()));
  await pg.goto(root + p);
  await pg.waitForTimeout(1500);
  const H = await pg.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < H; y += 450) { await pg.evaluate((y) => scrollTo(0, y), y); await pg.waitForTimeout(110); }
  await pg.waitForTimeout(1800);
  const r = await pg.evaluate(() => {
    const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const px = (c) => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); return [...cv.getImageData(0, 0, 1, 1).data]; };
    const lum = (c) => { const g = c.slice(0, 3).map((x) => ((x /= 255) <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * g[0] + 0.7152 * g[1] + 0.0722 * g[2]; };
    const low = [], over = [], hid = [];
    for (const e of document.querySelectorAll('body *')) {
      const bx = e.getBoundingClientRect(), t = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.data.trim()).join('');
      if (!t || !bx.width || e.closest('svg,script,.skip')) continue;
      const s = getComputedStyle(e);
      if (s.visibility === 'hidden') continue;
      if (bx.right > innerWidth + 1 && !e.closest('.word')) over.push(t.slice(0, 24));
      if (!e.closest('.step,.marks,.parts')) for (let q = e; q; q = q.parentElement) if (+getComputedStyle(q).opacity < 0.9) { hid.push(t.slice(0, 24)); break; }
      if (e.parentElement.classList.contains('wd') && Math.abs(new DOMMatrix(s.transform).f) > 2) hid.push(t);
      let q = e, g; while (q) { g = px(getComputedStyle(q).backgroundColor); if (g[3] > 250) break; q = q.parentElement; } g ??= [255, 255, 255];
      const a = lum(px(s.color)), c = lum(g), k = (Math.max(a, c) + 0.05) / (Math.min(a, c) + 0.05);
      if (k < (parseFloat(s.fontSize) >= 24 ? 3 : 4.5)) low.push(t.slice(0, 24) + ' ' + k.toFixed(2));
    }
    return { sw: document.documentElement.scrollWidth - innerWidth, low, over, hid, broken: [...document.images].filter((i) => i.complete && !i.naturalWidth).map((i) => i.src) };
  });
  console.log(W, p, JSON.stringify(r));
}));
await b.close();

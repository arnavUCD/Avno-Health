// node scripts/look.mjs WIDTH HEIGHT /path "selector+px|fraction,..." out-prefix   (needs `npm run serve`)
// "field@0.25" scrolls a quarter of the way through a tall pinned section.
import { createRequire } from 'module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const [, , W, H, path, spots, pre] = process.argv;
const b = await chromium.launch();
const pg = await b.newPage({ viewport: { width: +W, height: +H }, isMobile: +W < 600, hasTouch: +W < 600 });
pg.on('pageerror', (e) => console.log('ERR', e.message));
pg.on('console', (m) => m.type() === 'error' && console.log(m.text()));
await pg.goto('http://localhost:4321' + path);
await pg.waitForTimeout(1800);
let i = 0;
for (const s of spots.split(',')) {
  await pg.evaluate((s) => {
    const [q, f] = s.split('@'), [sel, d] = q.split('+'), e = document.querySelector(sel), t = e.getBoundingClientRect().top + scrollY;
    scrollTo(0, f ? t + (e.offsetHeight - innerHeight) * +f : t + (+d || 0));
  }, s);
  await pg.waitForTimeout(1700);
  await pg.screenshot({ path: `/tmp/${pre}-${i++}.png` });
}
await b.close();

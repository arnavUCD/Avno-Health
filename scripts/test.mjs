// node scripts/test.mjs : interaction tests on the real site (4321) and the single-file preview (8124)
import { createRequire } from 'module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), wait = (p, t) => p.waitForTimeout(t);
async function run(tag, url) {
  const ok = (n, c) => console.log(tag, c ? 'pass' : 'FAIL', n);
  const open = async (o = {}) => { const p = await b.newPage({ viewport: { width: 1280, height: 800 }, ...o }); p.on('pageerror', (e) => console.log(tag, 'ERR', e.message)); return p; };
  const p = await open(), T = (s) => p.textContent(s);
  await p.goto(url('home')); await wait(p, 900);
  const steps = [];
  for (const f of [0, 0.25, 0.5, 0.75, 1]) { await p.evaluate((f) => { const e = document.querySelector('#field'); scrollTo(0, e.offsetTop + (e.offsetHeight - innerHeight) * f); }, f); await wait(p, 1300); steps.push(await T('.step.on .num')); }
  ok('five statistics in order ' + steps.join(' | '), steps.join() === '1 in 3,47%,79%,Half,365');
  await p.evaluate(() => document.querySelector('.night').scrollIntoView()); await wait(p, 3300);
  ok('clock settles at 2:14, heavy', (await T('#clock')) === '2:14 AM' && (await p.evaluate(() => document.querySelector('#clock').style.fontWeight)) === '700');
  await p.focus('#time'); await p.keyboard.press('ArrowRight'); ok('dial by keyboard', (await T('#clock')) === '2:15 AM');
  await p.evaluate(() => { const r = document.querySelector('#time'); r.value = 720; r.dispatchEvent(new Event('input')); }); ok('noon', (await T('#clock')) === '12:00 PM' && (await T('#saying')).startsWith('A clean'));
  await p.locator('nav.top a', { hasText: 'The app' }).click(); await wait(p, 1200);
  ok('go to app', (await p.isVisible('#p-app')) && (await p.evaluate(() => scrollY)) === 0 && (await p.locator('nav.top a[aria-current]').textContent()) === 'The app');
  for (const m of ['afib', 'pause', 'lost', 'steady']) { await p.click(`[data-m=${m}]`); await wait(p, 120); } ok('ring modes', (await T('#ringsay')).startsWith('Every line'));
  await p.goBack(); await wait(p, 1100); ok('back button', await p.isVisible('#p-home'));
  await p.goto(url('science')); await wait(p, 900); await p.click('#play'); await wait(p, 1200); ok('minute plays', !(await T('#pt')).startsWith('Second 13 ')); await p.click('#play');
  await p.evaluate(() => document.querySelector('#lab').scrollIntoView()); await wait(p, 700); const bx = await p.locator('#labcv').boundingBox(); await p.mouse.click(bx.x + bx.width * 0.75, bx.y + 60); ok('click chart to AFib', (await T('#pl')) === 'AFib');
  await p.locator('#alarmseg button').nth(1).click(); await wait(p, 200); ok('age toggle', (await T('#alarmpc')) === '2.9%');
  await p.locator('#p-science .two').scrollIntoViewIfNeeded(); await wait(p, 2300); ok('count ends on the figure', (await p.evaluate(() => [...document.querySelectorAll('#p-science .two .big')].map((e) => e.textContent).join())) === '92%,94%');
  await p.goto(url('patch')); await wait(p, 1500); const s0 = await p.getAttribute('#spincv', 'aria-valuenow'); const sb = await p.locator('#spincv').boundingBox(); await p.mouse.move(sb.x + 300, sb.y + 200); await p.mouse.down(); await p.mouse.move(sb.x + 520, sb.y + 200, { steps: 8 }); await p.mouse.up(); await wait(p, 200); ok('drag turns patch', s0 !== (await p.getAttribute('#spincv', 'aria-valuenow')));
  await p.goto(url('follow')); await wait(p, 900); await p.click('#join button[type=submit]'); ok('empty email flagged', (await T('#f-err')).startsWith('Add your email') && (await p.evaluate(() => document.activeElement.id)) === 'f-email');
  await p.check('#who-clin', { force: true }); ok('question follows role', (await T('#f-lab')).startsWith('What should a useful')); await p.fill('#f-email', 'sam@example.com'); await p.keyboard.press('Enter'); await wait(p, 100); ok('form ends honestly', (await p.isVisible('#done')) && !(await p.isVisible('#join'))); await p.click('#again'); ok('back to form', await p.isVisible('#join'));
  const m = await open({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); await m.goto(url('home')); await wait(m, 700); await m.tap('.menu'); await wait(m, 100); await m.locator('#sheet a', { hasText: 'About' }).tap(); await wait(m, 1200); ok('menu navigates and closes', (await m.isVisible('#p-about')) && !(await m.isVisible('#sheet')));
  const x = await open(); await x.goto(url('home')); await wait(x, 800); await x.evaluate(() => { const e = document.querySelector('#ex'); scrollTo(0, e.getBoundingClientRect().top + scrollY + 200); }); await wait(x, 2500);
  ok('3D model drawn', await x.evaluate(() => document.querySelector('#film').classList.contains('on')));
  await x.evaluate(() => document.querySelectorAll('#stack button')[2].click()); await x.waitForFunction(() => document.querySelector('#lay li:nth-child(3).on'), null, { timeout: 40000 }).catch(() => {}); ok('layer button moves to the circuit', (await x.locator('#lay li.on').allTextContents()).join().startsWith('Flexible circuit')); await x.close();
  const c = await open({ reducedMotion: 'reduce' }); await c.goto(url('about')); await wait(c, 500); ok('reduced motion shows text at once', await c.evaluate(() => !document.querySelector('.wd') && [...document.querySelectorAll('main .up')].every((e) => getComputedStyle(e).opacity === '1')));
  // smoothness: frame times while scrolling the statistics
  const f = await open({ viewport: { width: 1440, height: 900 } }); await f.goto(url('home')); await wait(f, 1500);
  const fr = await f.evaluate(async () => { const e = document.querySelector('#field'), a = e.offsetTop, z = a + e.offsetHeight * 0.8, d = []; let l = performance.now(); const s = l; while (l - s < 4000) { scrollTo(0, a + ((z - a) * (l - s)) / 4000); const n = await new Promise(requestAnimationFrame); d.push(n - l); l = n; } d.sort((x, y) => x - y); return [d[d.length >> 1], d[Math.floor(d.length * 0.95)]].map((v) => v.toFixed(1)); });
  console.log(tag, 'frame ms, median and 95th:', fr.join(', '));
}
const only = process.argv[2]; // site or single, to run one of them
await Promise.all([(!only || only === 'site') && run('site', (p) => 'http://localhost:4321/' + (p === 'home' ? '' : p + '/')), (!only || only === 'single') && run('single', (p) => 'http://localhost:8124/index.html#' + p)]);
await b.close();

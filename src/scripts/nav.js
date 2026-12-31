// Header colour follows the section beneath it. Menu for small screens.
import { $, $$, redraw } from './core.js';
import { lenis } from './motion.js';

export function nav() {
  const head = $('header');
  const sheet = $('#sheet');
  const mb = $('.menu');
  const tint = (s) => (s?.classList.contains('k') ? 'k' : s?.classList.contains('g') ? 'g' : 'w');
  function tone() {
    const open = !sheet.hidden;
    const all = $$('main section, footer')
      .map((s) => [s, s.getBoundingClientRect()])
      .filter(([, b]) => b.height);
    const under = scrollY < 4 ? all[0] : all.findLast(([, b]) => b.top <= 32 && b.bottom > 32);
    const t = tint(under?.[0]);
    head.className = (open ? 'on-k' : t === 'w' ? '' : 'on-' + t) + (scrollY > 8 && !open ? ' moved' : '');
  }
  const menu = (o) => {
    sheet.hidden = !o;
    mb.setAttribute('aria-expanded', String(o));
    mb.textContent = o ? 'Close' : 'Menu';
    document.body.style.overflow = o ? 'hidden' : '';
    $('main').inert = $('footer').inert = o;
    if (o) lenis?.stop();
    else lenis?.start();
    tone();
  };
  mb.onclick = () => menu(sheet.hidden);
  addEventListener('scroll', tone, { passive: true });
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !sheet.hidden) {
      menu(false);
      mb.focus();
    }
  });
  // The single-file preview swaps pages in place and announces it with this event.
  document.addEventListener('avno:page', () => {
    menu(false);
    lenis?.resize();
    lenis?.scrollTo(0, { immediate: true, force: true });
    scrollTo(0, 0);
    redraw();
    tone();
  });
  tone();
}

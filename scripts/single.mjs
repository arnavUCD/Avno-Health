// Folds the built pages into one index.html (pages switch on the #hash), for sharing a private preview as a single artifact.
import { readFileSync, writeFileSync, readdirSync, mkdirSync, cpSync, rmSync } from 'node:fs';
const pages = ['home', 'patch', 'app', 'science', 'clinicians', 'about', 'follow'];
const read = (p) => readFileSync(`dist/${p === 'home' ? '' : p + '/'}index.html`, 'utf8');
const links = (h) => h.replace(/href="\/(patch|app|science|clinicians|about|follow)"/g, 'href="#$1"').replace(/href="\/"/g, 'href="#home"').replace(/(src|href)="\/a\//g, '$1="a/');
const home = read('home');
const titles = {}, arts = pages.map((p) => {
  const h = read(p);
  titles[p] = h.match(/<title>(.*?)<\/title>/s)[1];
  return h.match(/<article[\s\S]*<\/article>/)[0].replace('<article', p === 'home' ? '<article' : '<article hidden').replace('<h1 ', '<h1 tabindex="-1" ');
});
const header = home.match(/<header[\s\S]*?<main/)[0].replace(/<main$/, ''), footer = home.match(/<footer[\s\S]*<\/footer>/)[0];
const router = `const T=${JSON.stringify(titles)};let cur;const all=s=>[...document.querySelectorAll(s)];
function show(first){const k=location.hash.slice(1),n=T[k]?k:'home';const go=()=>{cur=n;all('main>article').forEach(a=>a.hidden=a.id!=='p-'+n);all('nav a').forEach(a=>a.getAttribute('href')==='#'+n?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));if(!first)document.dispatchEvent(new Event('avno:page'))};
if(first||n===cur||!document.startViewTransition||matchMedia('(prefers-reduced-motion: reduce)').matches)go();else document.startViewTransition(go);if(!first)document.querySelector('#p-'+n+' h1').focus({preventScroll:true})}
addEventListener('hashchange',()=>show());document.addEventListener('click',e=>{const a=e.target.closest('a[href^="#"]');if(!a)return;if(a.hash==='#main'){e.preventDefault();document.querySelector('main').focus()}else if(a.hash===location.hash||(a.hash==='#home'&&!location.hash)){e.preventDefault();show()}});show(true);`;
rmSync('dist-single', { recursive: true, force: true });
mkdirSync('dist-single', { recursive: true });
cpSync('dist/a', 'dist-single/a', { recursive: true });
const built = readdirSync('dist/_astro');
writeFileSync('dist-single/site.css', readFileSync('dist/_astro/' + built.find((f) => f.endsWith('.css')), 'utf8').replaceAll('/a/geist', 'a/geist').replace('@view-transition{navigation:auto}', ''));
const scripts = built.filter((f) => f.endsWith('.js')), studio = scripts.find((f) => f.startsWith('studio'));
writeFileSync('dist-single/studio.js', readFileSync('dist/_astro/' + studio));
writeFileSync('dist-single/site.js', readFileSync('dist/_astro/' + scripts.find((f) => f !== studio), 'utf8').replaceAll(studio, 'studio.js').replaceAll('model/patch.bin', 'model/patch.txt'));
writeFileSync('dist-single/a/model/patch.txt', readFileSync('dist/a/model/patch.bin').toString('base64'));
rmSync('dist-single/a/model/patch.bin');
writeFileSync('dist-single/index.html', `<!DOCTYPE html>
<html lang="en" data-base="">
<head>
<meta charset="utf-8">
<title>Avno website</title>
<meta name="claude:search" content="Avno's website in black and white: seven pages with a live ECG, statistics on AFib after ablation told by 365 moving lines, a patch that comes apart as you scroll, test results for the AI, a report for clinicians and a sign-up form.">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="description" content="${home.match(/name="description" content="(.*?)"/)[1]}">
<link rel="preload" href="a/geist.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="site.css">
<script>if(!matchMedia('(prefers-reduced-motion: reduce)').matches)document.documentElement.classList.add('js')</script>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
${links(header)}<main id="main" tabindex="-1" style="outline:0">
${links(arts.join('\n'))}
</main>
${links(footer)}
<script>${router}</script>
<script type="module" src="site.js"></script>
${readFileSync('scripts/keep.txt', 'utf8')}
</body>
</html>
`);
console.log('dist-single ready');

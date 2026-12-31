import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

// SITE_URL is the address, BASE_PATH the folder the site lives in ("/" on its own domain,
// "/Avno-Health/" on GitHub Pages).
const base = `/${(process.env.BASE_PATH || '').replace(/^\/+|\/+$/g, '')}/`.replace('//', '/');

/** Pages link to each other as "/app". In a folder, put the folder in front of those links after the build. */
const folder = {
  name: 'links-in-a-folder',
  hooks: {
    'astro:build:done': async ({ dir }) => {
      if (base === '/') return;
      const root = fileURLToPath(dir);
      for (const f of await readdir(root, { recursive: true })) {
        if (!f.endsWith('.html')) continue;
        const html = await readFile(root + f, 'utf8');
        await writeFile(root + f, html.replace(/\b(href|src)="\/(?!\/)([^"]*)"/g, (all, attr, path) => (`/${path}`.startsWith(base) ? all : `${attr}="${base}${path}"`)));
      }
    },
  },
};

export default defineConfig({
  site: process.env.SITE_URL || 'https://example.com',
  base,
  integrations: [sitemap(), folder],
  build: { inlineStylesheets: 'never' },
  vite: { build: { assetsInlineLimit: 0 } },
});

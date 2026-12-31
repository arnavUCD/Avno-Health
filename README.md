# Avno website

Built with [Astro](https://astro.build). Static pages, one small script, no framework in the browser.

    npm install
    npm run dev      # work on it at localhost:4321
    npm run build    # finished site in dist/
    npm run serve    # look at the finished site

## Where things are
- `src/pages/` one file per page, with its words in it
- `src/data/sources.ts` every outside statistic's source, and how 47% and 79% are worked out
- `src/components/` `Devices.astro` lists what the app connects to (logos in `public/a/logos/`); also report, phone screens, dimensions, closing block
- `src/scripts/` `field.js` is the 365-line statistics sequence, `motion.js` the page-wide motion
- `src/scripts/shot.js` is the patch opening: every camera stop and layer height is a row in a table. `film.js` ties it to scrolling and places the labels, `studio.js` draws the 3D model
- `src/styles/` `site.css` is the design, `motion.css` the movement. Motion is off for people who ask their device for less.
- `public/a/` product pictures, and the 3D model in `public/a/model/` (packed by `scripts/pack-model.mjs`)

## Going live
Every push to `main` builds the site and puts it on GitHub Pages (`.github/workflows/pages.yml`). In the repository's Settings, Pages, the source has to be "GitHub Actions".
1. The address comes from the Pages settings. Elsewhere, set `SITE_URL` (the address) and `BASE_PATH` (the folder, if any) when building.
2. The public site hides the sign-up form until there is somewhere to send it. Add a repository variable named `PUBLIC_FORM_ENDPOINT` with a form service's address to show it.
3. Add a privacy page once the form collects emails.

## Checks
With `npm run serve` running: `node scripts/audit.mjs 1440` (contrast, overflow, errors) and `node scripts/test.mjs` (interactions; also needs `npm run preview:single` served on 8124). They use Playwright.

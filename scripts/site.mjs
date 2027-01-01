// npm run site: builds seedkin.dev into dist-site/ (Vercel runs this). Every index.html
// under site/ is a page, filled in from site/partials/. Each page's module scripts are bundled
// with the package build (dist/) by scripts/bundle.mjs, so the playground always runs exactly what
// npm ships, and with the preview styles from lab/, since they aren't in the package yet. Docs pages also get
// their sidebar, contents and previous/next links from scripts/docs.mjs, and style pages
// their playground and "Use it" section from scripts/styles.mjs.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { buildSync } from 'esbuild';
import { tipjar } from 'tipjar';
import { highlightPage } from '../site/highlight.js';
import { bundleSite } from './bundle.mjs';
import { changelog } from './changelog.mjs';
import { crumb, DOCS, docsNav, docsSlug, pager, toc } from './docs.mjs';
import { ogImage, styleOgImage } from './og.mjs';
import { searchEntries } from './search.mjs';
import { jsonLd, llms, pageInfo, robots, sitemap } from './seo.mjs';
import { playground, STYLES, styleGuide, styleOf, styleTabs } from './styles.mjs';
import { labelCells } from './tables.mjs';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const out = path.join(ROOT, 'dist-site');
const dist = path.join(ROOT, 'dist');
if (!fs.existsSync(path.join(dist, 'index.js'))) throw new Error('Run npm run build first: dist/index.js is missing');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'fonts'), { recursive: true });

const lib = await import(path.join(dist, 'styles/botling/index.js'));
const { botling, PALETTES } = lib;
// The mark and favicon are a botling: this seed, square cells, Ice palette.
const LOGO_SEED = 'jolly-sprocket-65';
const LOGO = { shape: 'square', palette: PALETTES.findIndex((p) => p.name === 'Ice'), title: null };
const logo = botling(LOGO_SEED, { ...LOGO, size: 32 });
const icon = botling(LOGO_SEED, { ...LOGO, size: 64, detail: 'small' });

// Figures the pages quote, measured here so they can't drift: the package version, and what
// one style costs an app (its entry point bundled, minified and gzipped).
const { version } = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const kb = (entry) => {
  const { outputFiles } = buildSync({ entryPoints: [entry], bundle: true, minify: true, format: 'esm', write: false });
  return (gzipSync(outputFiles[0].contents).length / 1024).toFixed(1);
};
const styleKb = Object.fromEntries(STYLES.map(({ name }) => [name, kb(path.join(dist, `styles/${name}/index.js`))]));
const figures = { version, 'botling-kb': styleKb.botling };
const styleLibs = Object.fromEntries(
  await Promise.all(STYLES.map(async ({ name }) => [name, await import(path.join(dist, `styles/${name}/index.js`))])),
);

// The floating Support button (the tipjar package), bottom right on every page. It opens tipjar's
// own popover menu of ways to support, so it needs no script. The footer keeps its own Support
// link; site/chrome.js tucks the button away while the footer shows. Docs pages get the icon-only
// button at every width, so it covers less of the code blocks' Copy buttons.
const tipOptions = {
  iconStyle: 'pixel',
  links: [
    { href: 'https://ko-fi.com/mtblck', label: 'Buy me a coffee', icon: 'coffee', description: 'on Ko-fi' },
    { href: 'https://github.com/mtblck/seedkin', label: 'Star on GitHub', icon: 'star' },
  ],
};
const tip = tipjar(tipOptions);
const docsTip = tipjar({ ...tipOptions, compact: 'always' });

const partials = Object.fromEntries(
  ['head', 'header', 'footer', 'playground'].map((name) => [
    name,
    fs.readFileSync(path.join(ROOT, `site/partials/${name}.html`), 'utf8').trim(),
  ]),
);
const site = path.join(ROOT, 'site');
const pages = fs
  .readdirSync(site, { recursive: true })
  .filter((f) => path.basename(f) === 'index.html' || f === '404.html')
  .sort();
const sources = [partials.head, ...pages.map((f) => fs.readFileSync(path.join(site, f), 'utf8'))];
const scripts = await bundleSite({ root: ROOT, out, pages: sources });
const info = new Map(); // each page's canonical URL, title and description
const search = []; // /search.json, for the site search
const built = new Map(); // each page's final HTML, to check its scripts exist
for (const file of pages) {
  let page = fs
    .readFileSync(path.join(site, file), 'utf8')
    .replace(/{{(head|header|footer)}}/g, (_, name) => partials[name])
    .replaceAll('{{tipjar}}', docsSlug(file) !== undefined ? docsTip : tip)
    .replaceAll('{{logo}}', logo)
    .replace(/{{(version|botling-kb)}}/g, (_, name) => figures[name]);
  if (file.split(path.sep).join('/') === 'changelog/index.html') {
    page = page.replace(
      '{{changelog}}',
      () => changelog(fs.readFileSync(path.join(ROOT, 'CHANGELOG.md'), 'utf8')).html,
    );
  }
  if (file === 'index.html') {
    page = page.replace('{{jsonld}}', () => jsonLd({ version, description: pageInfo(page).description ?? '' }));
  }
  const style = styleOf(file);
  if (style) {
    const title = STYLES.find((s) => s.name === style)?.title;
    page = page
      .replace('https://seedkin.dev/og.png', `https://seedkin.dev/og-${style}.png`)
      .replace(/(og:image:alt" content=")[^"]*/, `$1Five ${title} avatars in different colours above the word seedkin`)
      .replace('{{style-tabs}}', () => styleTabs(style))
      .replace('{{playground}}', () => playground(partials.playground, style))
      .replace('{{style-guide}}', () => styleGuide(style, styleLibs[style], styleKb[style]));
  }
  const slug = docsSlug(file);
  if (slug !== undefined) {
    page = page
      .replace('{{docsnav}}', () => docsNav(slug))
      .replace('{{pager}}', () => pager(slug))
      .replace('{{toc}}', () => toc(page))
      .replace(/<h1[\s>]/, (h1) => crumb(slug) + h1);
  }
  if (page.includes('{{')) throw new Error(`site/${file} has a placeholder the build doesn't fill`);
  // After the placeholder check: highlighting decodes the {&#123; that keeps samples from looking like one.
  page = highlightPage(labelCells(scripts(page)));
  fs.mkdirSync(path.dirname(path.join(out, file)), { recursive: true });
  fs.writeFileSync(path.join(out, file), page);
  built.set(file, page);
  const about = pageInfo(page);
  info.set(file.split(path.sep).join('/'), about);
  if (about.url && !about.noindex && about.title) {
    const [from, to] = [page.indexOf('<main'), page.indexOf('</main>')];
    if (from === -1 || to < from) throw new Error(`site/${file} needs one <main> for the search index`);
    const main = page.slice(from, to);
    search.push(
      ...searchEntries({
        path: new URL(about.url).pathname,
        title: about.title.replace(/ · Seedkin( docs)?$/, ''),
        description: about.description ?? '',
        html: main,
      }),
    );
  }
}
fs.writeFileSync(path.join(out, 'search.json'), JSON.stringify(search));
for (const { name } of STYLES) fs.writeFileSync(path.join(out, `og-${name}.png`), styleOgImage(styleLibs[name]));

// For search engines and AI assistants: every page that asks to be indexed, and the docs.
const indexed = [...info.values()].filter((p) => p.url && !p.noindex);
fs.writeFileSync(path.join(out, 'sitemap.xml'), sitemap(indexed.map((p) => p.url)));
fs.writeFileSync(path.join(out, 'robots.txt'), robots());
const listed = (files, titles = []) =>
  files.map((f, i) => {
    const p = info.get(f);
    if (!p?.url || !p.title || !p.description)
      throw new Error(`site/${f} needs a canonical URL, title and description`);
    return { url: p.url, title: titles[i] ?? p.title.replace(/ · Seedkin( docs)?$/, ''), description: p.description };
  });
const sections = [
  ...DOCS.map(({ group, pages: docs }) => ({
    name: group,
    pages: listed(
      docs.map(([slug]) => (slug ? `docs/${slug}/index.html` : 'docs/index.html')),
      docs.map(([, title]) => title),
    ),
  })),
  {
    name: 'Optional',
    pages: listed([...STYLES.map((s) => `styles/${s.name}/index.html`), 'about/index.html', 'changelog/index.html']),
  },
];
fs.writeFileSync(path.join(out, 'llms.txt'), llms({ version, sections }));
fs.writeFileSync(path.join(out, 'icon.svg'), icon);
fs.writeFileSync(path.join(out, 'og.png'), ogImage(lib));
// One stylesheet for every page, joined from site/css/ in this order: later files build on and
// override earlier ones, so the order is the cascade. Every file there must be listed.
// Biome's rule-order lint sees one file at a time, so a rule moved between files needs checking
// in the browser: compare every element's computed style before and after.
const CSS = [
  'base',
  'header',
  'hero',
  'footer',
  'code',
  'search',
  'shared',
  'families',
  'landing',
  'docs',
  'about',
  'playground-controls',
  'playground',
  'playground-portrait',
  'use',
  'prose',
];
const cssDir = path.join(site, 'css');
const unlisted = fs.readdirSync(cssDir).filter((f) => f.endsWith('.css') && !CSS.includes(f.slice(0, -4)));
if (unlisted.length) throw new Error(`site/css/ files missing from CSS in scripts/site.mjs: ${unlisted.join(', ')}`);
fs.writeFileSync(
  path.join(out, 'site.css'),
  CSS.map((name) => fs.readFileSync(path.join(cssDir, `${name}.css`), 'utf8')).join('\n'),
);
// The classic (non-module) scripts run as they are: theme.js must run before first paint.
for (const f of ['theme.js', 'analytics.js']) fs.copyFileSync(path.join(site, f), path.join(out, f));
fs.copyFileSync(createRequire(import.meta.url).resolve('tipjar/style.css'), path.join(out, 'tipjar.css'));
// peepless's drop-in counter, from the npm package (a devDependency), so it updates with npm, not by hand.
fs.copyFileSync(createRequire(import.meta.url).resolve('peepless/peepless.js'), path.join(out, 'peepless.js'));

// Fonts, self-hosted: the CSP allows font-src 'self' only.
const req = createRequire(import.meta.url);
const font = (pkg, file, as) =>
  fs.copyFileSync(
    path.join(path.dirname(req.resolve(`${pkg}/package.json`)), 'files', file),
    path.join(out, 'fonts', as),
  );
font('@fontsource/silkscreen', 'silkscreen-latin-400-normal.woff2', 'silkscreen.woff2');

// Every script a page loads must have been built or copied above; a miss would only show as a 404.
for (const [file, html] of built) {
  for (const [, src] of html.matchAll(/<(?:script\b[^>]*\bsrc|link rel="modulepreload" href)="(\/[^"]*)"/g))
    if (!fs.existsSync(path.join(out, src))) throw new Error(`site/${file} loads ${src}, which the build didn't write`);
}

console.log(`built ${path.relative(ROOT, out)}/`);

// The site's own scripts, bundled for seedkin.dev. Every module script a page loads
// (<script type="module" src="/x.js">) is an entry; esbuild follows its imports through site/,
// the package build (/lib, so the pages still run exactly what npm ships) and lab/preview.ts
// (/preview.js), splits what pages share into chunks, minifies, and names every file by a hash
// of its content, so vercel.json can cache /assets/ for a year.
import path from 'node:path';
import { build } from 'esbuild';

const MODULE = /<script type="module" src="(\/[\w-]+\.js)"><\/script>/g;
// A module worker a page's script starts, named on an element as data-worker="/x.js".
const WORKER = /data-worker="(\/[\w-]+\.js)"/g;

/**
 * Bundles the module scripts the given pages load into `<out>/assets/`.
 * @param {{ root: string, out: string, pages: string[] }} options - The repo root, the site's
 *   output directory, and the HTML of every page
 * @returns {Promise<(html: string) => string>} Rewrites a page's module scripts to their bundles,
 *   each followed by modulepreloads for the chunks it imports, so they load together, and its
 *   data-worker attributes to theirs
 */
export async function bundleSite({ root, out, pages }) {
  const sources = (html) => [...html.matchAll(MODULE), ...html.matchAll(WORKER)].map((m) => m[1]);
  const entries = [...new Set(pages.flatMap(sources))].sort();
  const dist = path.join(root, 'dist');
  const site = path.join(root, 'site');
  const { metafile } = await build({
    entryPoints: entries.map((src) => path.join(site, src)),
    outdir: path.join(out, 'assets'),
    entryNames: '[name]-[hash]',
    chunkNames: 'chunk-[hash]',
    bundle: true,
    splitting: true,
    format: 'esm',
    minify: true,
    legalComments: 'none',
    metafile: true,
    absWorkingDir: root,
    logLevel: 'warning',
    plugins: [
      {
        name: 'site-paths',
        setup(b) {
          // The site imports by root path, as the browser would: map each to its source.
          b.onResolve({ filter: /^\// }, ({ path: p, kind }) => {
            if (kind === 'entry-point') return undefined;
            if (p.startsWith('/lib/')) return { path: path.join(dist, p.slice(5)) };
            if (p === '/preview.js') return { path: path.join(root, 'lab/preview.ts') };
            return { path: path.join(site, p) };
          });
        },
      },
    ],
  });

  const url = (file) => `/${path.relative(out, path.resolve(root, file)).split(path.sep).join('/')}`;
  const outputs = Object.entries(metafile.outputs).filter(([file]) => file.endsWith('.js'));
  const bySource = new Map(); // /x.js -> its bundle's URL and the chunks it imports up front
  for (const [file, meta] of outputs) {
    if (!meta.entryPoint) continue;
    const src = `/${path.relative(site, path.resolve(root, meta.entryPoint)).split(path.sep).join('/')}`;
    const chunks = new Set();
    const walk = (f) => {
      for (const i of metafile.outputs[f].imports)
        if (i.kind === 'import-statement' && !chunks.has(url(i.path))) {
          chunks.add(url(i.path));
          walk(i.path);
        }
    };
    walk(file);
    bySource.set(src, { url: url(file), chunks: [...chunks].sort() });
  }

  return (html) => {
    for (const tag of html.match(/<script\b[^>]*type="module"[^>]*>/g) ?? [])
      if (!tag.match(/^<script type="module" src="\/[\w-]+\.js">$/))
        throw new Error(`write module scripts as <script type="module" src="/name.js">, not ${tag}`);
    for (const [attr] of html.matchAll(/data-worker=\S*/g))
      if (!attr.match(/^data-worker="\/[\w-]+\.js"/))
        throw new Error(`write workers as data-worker="/name.js", not ${attr}`);
    const preloaded = new Set();
    const bundle = (src) => {
      const entry = bySource.get(src);
      if (!entry) throw new Error(`no bundle for ${src}`);
      return entry;
    };
    // A worker's chunks load when it starts, so the page doesn't preload them.
    const page = html.replace(WORKER, (_, src) => `data-worker="${bundle(src).url}"`);
    return page.replace(MODULE, (_, src) => {
      const entry = bundle(src);
      const links = entry.chunks
        .filter((c) => !preloaded.has(c) && preloaded.add(c))
        .map((c) => `\n  <link rel="modulepreload" href="${c}" />`);
      return `<script type="module" src="${entry.url}"></script>${links.join('')}`;
    });
  };
}

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bundleSite } from '../scripts/bundle.mjs';

// Two pages that share a module; a.js also imports the package build and loads lazy.js on demand.
const root = path.resolve('test/fixtures/bundle');
const tag = (src: string) => `<script type="module" src="${src}"></script>`;
const pageA = `<head>${tag('/a.js')}</head>`;
const pageB = `<head>${tag('/b.js')}</head>`;
const pageW = `<ul data-worker="/worker.js"></ul>${tag('/b.js')}`;
let out: string;
let rewrite: (html: string) => string;

beforeAll(async () => {
  out = fs.mkdtempSync(path.join(os.tmpdir(), 'seedkin-bundle-'));
  rewrite = await bundleSite({ root, out, pages: [pageA, pageB, pageW] });
});
afterAll(() => fs.rmSync(out, { recursive: true, force: true }));

const loads = (html: string) => [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1] ?? '');
const code = (urls: string[]) => urls.map((u) => fs.readFileSync(path.join(out, u), 'utf8')).join('\n');

describe('bundleSite', () => {
  it('points each module script at its hashed bundle and preloads the chunks it imports', () => {
    const urls = loads(rewrite(pageA));
    expect(urls[0]).toMatch(/^\/assets\/a-[A-Z0-9]+\.js$/);
    expect(urls.slice(1).every((u) => /^\/assets\/chunk-[A-Z0-9]+\.js$/.test(u))).toBe(true);
    expect(code(urls)).toContain('shared by');
    expect(code(urls)).toContain('from the package build');
  });

  it('leaves code loaded on demand out of the preloads', () => {
    const urls = loads(rewrite(pageA));
    expect(code(urls)).not.toContain('loaded on demand');
    const lazy = fs.readdirSync(path.join(out, 'assets')).map((f) => `/assets/${f}`);
    expect(code(lazy)).toContain('loaded on demand');
  });

  it('gives a page only the code its own scripts use', () => {
    expect(code(loads(rewrite(pageB)))).not.toContain('from the package build');
  });

  it('preloads a chunk once when two scripts on a page share it', () => {
    const urls = loads(rewrite(pageA + pageB));
    expect(new Set(urls).size).toBe(urls.length);
  });

  it('bundles a data-worker script and points the attribute at it, without preloading its chunks', () => {
    const html = rewrite(pageW);
    const src = html.match(/data-worker="([^"]+)"/)?.[1] ?? '';
    expect(src).toMatch(/^\/assets\/worker-[A-Z0-9]+\.js$/);
    expect(code([src, ...loads(html).filter((u) => u.includes('chunk-'))])).toContain('a worker');
    expect(loads(html).filter((u) => u !== src)).toEqual(loads(rewrite(pageB)));
  });

  it('refuses a worker it did not bundle, or one written another way', () => {
    expect(() => rewrite('<ul data-worker="/other.js">')).toThrow('no bundle for /other.js');
    expect(() => rewrite("<ul data-worker='/worker.js'>")).toThrow('write workers as');
    expect(() => rewrite('<ul data-worker="/x/worker.js">')).toThrow('write workers as');
  });

  it('refuses a module script it did not bundle, or one written another way', () => {
    expect(() => rewrite(tag('/other.js'))).toThrow('no bundle for /other.js');
    expect(() => rewrite('<script src="/a.js" type="module"></script>')).toThrow('write module scripts as');
  });
});

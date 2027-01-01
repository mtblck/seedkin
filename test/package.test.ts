// What ships: builds the package into a scratch copy, packs it with npm, installs the tarball
// the way a user would and imports every entry in package.json's exports by its public name.
// The other tests import src/, so this is the one that catches a broken exports map, a file
// left out of the tarball or a build that draws differently from the source.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import pkg from '../package.json' with { type: 'json' };

type Entry = { types: string; default: string };
const entries = Object.entries(pkg.exports).filter((e): e is [string, Entry] => typeof e[1] === 'object');
const SEED = 'jolly-sprocket-65';

let tmp: string;
let installed: string;
let files: string[];

beforeAll(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'seedkin-pack-'));
  const src = path.join(tmp, 'src');
  fs.mkdirSync(src);
  for (const f of ['package.json', 'README.md', 'LICENSE']) fs.copyFileSync(f, path.join(src, f));
  // Built into the copy, so the repo's own dist/ is left alone for the other tests.
  execFileSync(process.execPath, [
    'node_modules/typescript/bin/tsc',
    '-p',
    'tsconfig.build.json',
    '--outDir',
    path.join(src, 'dist'),
  ]);
  const out = execFileSync('npm', ['pack', '--json', '--ignore-scripts', '--pack-destination', tmp], { cwd: src });
  const [packed] = JSON.parse(out.toString()) as [{ filename: string; files: { path: string }[] }];
  files = packed.files.map((f) => f.path);
  installed = path.join(tmp, 'app', 'node_modules', 'seedkin');
  fs.mkdirSync(installed, { recursive: true });
  execFileSync('tar', ['-xzf', path.join(tmp, packed.filename), '-C', installed, '--strip-components=1']);
}, 120_000);
afterAll(() => fs.rmSync(tmp, { recursive: true, force: true }));

/** What a script in the app sees for each entry: its export names and, for a style, a picture. */
type Seen = Record<string, { keys: string[]; svg?: string }>;
let seen: Seen;

/** The function an entry draws with: its style's name, or portrait. */
const drawer = (key: string) => (key === '.' ? undefined : key.endsWith('/portrait') ? 'portrait' : key.slice(2));
const publicName = (key: string) => (key === '.' ? 'seedkin' : `seedkin/${key.slice(2)}`);

// A separate Node process, so the names resolve through Node's own exports handling, not Vite's.
beforeAll(() => {
  const script = `const out = {};
for (const [name, fn] of ${JSON.stringify(entries.map(([k]) => [publicName(k), drawer(k)]))}) {
  const m = await import(name);
  out[name] = { keys: Object.keys(m), svg: fn && m[fn](${JSON.stringify(SEED)}, { animate: true }) };
}
process.stdout.write(JSON.stringify(out));`;
  fs.writeFileSync(path.join(tmp, 'app', 'load.mjs'), script);
  seen = JSON.parse(execFileSync(process.execPath, ['load.mjs'], { cwd: path.join(tmp, 'app') }).toString());
}, 60_000);

/** The source module an entry is built from: ./dist/styles/snoot/index.js is src/styles/snoot/index.ts. */
const source = (entry: Entry) =>
  import(/* @vite-ignore */ `../${entry.default.replace(/^\.\/dist\//, 'src/').replace(/\.js$/, '.ts')}`);

describe('the packed npm package', () => {
  it('holds only dist, README, LICENSE and package.json, and every file the exports name', () => {
    expect(files.every((f) => /^(dist\/|README\.md$|LICENSE$|package\.json$)/.test(f))).toBe(true);
    for (const [, entry] of entries)
      for (const f of [entry.types, entry.default]) expect(files).toContain(f.replace(/^\.\//, ''));
  });

  for (const [key, entry] of entries) {
    it(`${publicName(key)} exports what the source does and draws the same picture`, async () => {
      const src = await source(entry);
      const got = seen[publicName(key)];
      expect(got?.keys.sort()).toEqual(Object.keys(src).sort());
      const fn = drawer(key);
      if (fn) expect(got?.svg).toBe((src[fn] as (s: string, o: object) => string)(SEED, { animate: true }));
    });
  }
});

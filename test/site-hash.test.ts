import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { MAX_SEED as API_MAX_SEED } from '../server/query.js';
import { cleanSeed, MAX_SEED, parseHash, toHash } from '../site/hash.js';

// The playground's and home page's links (site/hash.js), and the analytics strip that keeps
// seeds in the hash out of Vercel's page views, as the privacy page promises.

const groups = [
  { name: 'shape', choices: [['auto'], ['square'], ['round']] },
  { name: 'palette', choices: [['auto'], ['0'], ['1']] },
  { name: 'palette', choices: [['halloween'], ['christmas']] },
  { name: 'motion', choices: [['off'], ['on']] },
] as const;
const defaults = { shape: 'auto', palette: 'auto', motion: 'off' };

describe('playground hash', () => {
  it('reads the seed and the options a group offers, from either half of a shared name', () => {
    expect(parseHash('#seed=ada&shape=round&palette=christmas&motion=on', groups, defaults)).toEqual({
      seed: 'ada',
      options: { shape: 'round', palette: 'christmas', motion: 'on' },
    });
    expect(parseHash('seed=ada&palette=1', groups, defaults).options.palette).toBe('1');
  });

  it('falls back to the default for an unknown, empty or missing option', () => {
    const { options } = parseHash('#seed=a&shape=hexagon&palette=&motion=ON&extra=1', groups, defaults);
    expect(options).toEqual(defaults);
    expect(parseHash('#seed=a', groups, defaults).options).toEqual(defaults);
    expect(parseHash('#seed=a&__proto__=x&constructor=y', groups, defaults).options).toEqual(defaults);
  });

  it('gives no seed for a link without one, so the page picks a random one', () => {
    expect(parseHash('', groups, defaults).seed).toBeNull();
    expect(parseHash('#shape=round', groups, defaults).seed).toBeNull();
    expect(parseHash('#seed=', groups, defaults).seed).toBe('');
  });

  it('caps a seed at the length the box and the image API take, and drops line breaks', () => {
    expect(MAX_SEED).toBe(API_MAX_SEED);
    const long = parseHash(`#seed=${'x'.repeat(500)}`, [], {}).seed;
    expect(long).toBe('x'.repeat(MAX_SEED));
    expect(parseHash('#seed=a%0D%0Ab%0Ac', [], {}).seed).toBe('abc');
    expect(cleanSeed('y'.repeat(MAX_SEED))).toHaveLength(MAX_SEED);
  });

  it('never cuts an emoji in half at the cap', () => {
    const seed = cleanSeed(`${'x'.repeat(MAX_SEED - 1)}🌱🌱`);
    expect(seed).toBe('x'.repeat(MAX_SEED - 1));
    expect(cleanSeed(`${'x'.repeat(MAX_SEED - 2)}🌱🌱`)).toBe(`${'x'.repeat(MAX_SEED - 2)}🌱`);
  });

  it('writes the seed and only the options off their defaults, and reads its own output back', () => {
    expect(toHash({ seed: 'ada', ...defaults }, defaults)).toBe('seed=ada');
    expect(toHash({ seed: 'ada' })).toBe('seed=ada');
    const state = { seed: "it's a & b = c #1", shape: 'round', palette: 'halloween', motion: 'off' };
    const hash = toHash(state, defaults);
    expect(hash).toBe('seed=it%27s+a+%26+b+%3D+c+%231&shape=round&palette=halloween');
    const { seed, options } = parseHash(`#${hash}`, groups, defaults);
    expect({ seed, ...options }).toEqual(state);
  });
});

describe('analytics URL strip', () => {
  /** Runs site/analytics.js as a page would, on a given host, and returns what it queued. */
  const load = (hostname: string, ignored = false, gpc = false): { vaq: unknown[][]; scripts: string[] } => {
    const scripts: string[] = [];
    const window: { vaq?: unknown[][] } = {};
    runInNewContext(readFileSync('site/analytics.js', 'utf8'), {
      window,
      location: { hostname },
      navigator: { globalPrivacyControl: gpc },
      localStorage: { getItem: (k: string) => (ignored && k === 'peepless:ignore' ? '1' : null) },
      document: {
        createElement: () => ({}),
        head: { appendChild: (s: { src: string }) => scripts.push(s.src) },
      },
    });
    return { vaq: window.vaq ?? [], scripts };
  };

  it('cuts the query and hash, and any seed in them, off every page view it sends', () => {
    const { vaq, scripts } = load('seedkin.dev');
    expect(scripts).toEqual(['/_vercel/insights/script.js']);
    const [name, beforeSend] = vaq[0] as [string, (e: { url: string }) => { url: string }];
    expect(name).toBe('beforeSend');
    const url = 'https://seedkin.dev/styles/botling/#seed=my-secret-name&palette=halloween';
    const sent = beforeSend({ url });
    expect(sent.url).toBe('https://seedkin.dev/styles/botling/');
    expect(JSON.stringify(sent)).not.toContain('my-secret-name');
    // A hand-made link can carry a seed in the query too, so that goes as well.
    expect(beforeSend({ url: 'https://seedkin.dev/styles/botling/?seed=my-secret-name#x' }).url).toBe(
      'https://seedkin.dev/styles/botling/',
    );
  });

  it('sends nothing on localhost, from a browser that opted out or one that sends GPC', () => {
    for (const run of [
      load('localhost'),
      load('127.0.0.1'),
      load('[::1]'),
      load('seedkin.dev', true),
      load('seedkin.dev', false, true),
    ]) {
      expect(run.vaq).toEqual([]);
      expect(run.scripts).toEqual([]);
    }
  });
});

import { spawnSync } from 'node:child_process';
import { describe, expect, it, vi } from 'vitest';
import { pickAcross } from '../site/pick.js';
import { portraitQueue } from '../site/portrait-queue.js';
import { options, type PlaygroundState, portraitOptions, portraitSnippet, snippet } from '../site/snippet.js';
import { track } from '../site/track.js';
import { botling, HOLIDAY_PALETTES } from '../src/styles/botling/index.js';
import { portrait } from '../src/styles/snoot/portrait/index.js';

const auto = { shape: 'auto', palette: 'auto', grid: 'auto' };

/** Runs a copied snippet the way a developer would paste it. */
const run = (code: string): string =>
  new Function('botling', 'HOLIDAY_PALETTES', `return ${code}`)(botling, HOLIDAY_PALETTES);

describe('playground portrait snippet', () => {
  it('carries over motion, the palette and the character, not the shape', () => {
    expect(portraitSnippet({ seed: 'abc', ...auto }, 'snoot')).toBe(
      "import { portrait } from 'seedkin/snoot/portrait';\n\nportrait('abc')",
    );
    const state = { seed: "it's", ...auto, shape: 'diamond', palette: 'halloween', motion: 'on' };
    expect(portraitOptions(state)).toEqual({ holiday: 'halloween', animate: true });
    expect(portraitSnippet(state, 'snoot')).toContain("portrait('it\\'s', { holiday: 'halloween', animate: true })");
    expect(portraitOptions({ ...auto, palette: '3' })).toEqual({ palette: 3 });
    expect(portraitOptions({ ...auto, element: 'fire', skin: '2' })).toEqual({ element: 'fire', skin: 2 });
    expect(portraitOptions({ ...auto, element: 'auto', look: 'flat' })).toEqual({});
  });

  it('draws the portrait on screen when pasted', () => {
    const state = { seed: 'abc', ...auto, palette: 'christmas' };
    const call = (portraitSnippet(state, 'snoot').split('\n').at(-1) as string).trim();
    expect(new Function('portrait', `return ${call}`)(portrait)).toBe(portrait('abc', portraitOptions(state)));
  });
});

describe('playground snippet', () => {
  it('leaves out options on auto', () => {
    expect(snippet({ seed: 'abc', ...auto })).toBe("botling('abc')");
    expect(options(auto, { size: 24 })).toEqual({ size: 24 });
  });

  it.each(['', "it's", 'a"b', 'back\\slash\\', "'\\'", 'line\nbreak', 'sep arator', 'emoji 🤖', '+&=#%'])(
    'copies code that draws the robot on screen for %j',
    (seed) => {
      const state: PlaygroundState = { seed, shape: 'triangle', palette: '3', grid: 'off' };
      expect(run(snippet(state))).toBe(botling(seed, options(state)));
    },
  );

  it("passes a style's own options through", () => {
    expect(snippet({ seed: 'abc', ...auto, skin: '3' }, 'noggin')).toBe("noggin('abc', { skin: 3 })");
    expect(options({ ...auto, skin: 'auto' })).toEqual({});
  });

  it("names the style's function", () => {
    expect(snippet({ seed: 'abc', ...auto, palette: '2' }, 'snoot')).toBe("snoot('abc', { palette: 2 })");
  });

  it('copies the frame unless it is the default square', () => {
    expect(snippet({ seed: 'abc', ...auto, frame: 'square' })).toBe("botling('abc')");
    const state: PlaygroundState = { seed: 'abc', ...auto, shape: 'diamond', frame: 'circle' };
    expect(snippet(state)).toBe("botling('abc', { shape: 'diamond', frame: 'circle' })");
    expect(run(snippet(state))).toBe(botling('abc', options(state)));
  });

  it('copies animate: true only when the robot is animated', () => {
    expect(snippet({ seed: 'abc', ...auto, motion: 'on' })).toBe("botling('abc', { animate: true })");
    expect(snippet({ seed: 'abc', ...auto, motion: 'off' })).toBe("botling('abc')");
  });
});

describe('playground holiday palettes', () => {
  it.each(Object.keys(HOLIDAY_PALETTES))('copies code for %s that draws the robot on screen', (holiday) => {
    for (const [shape, frame] of [
      ['auto', 'square'],
      ['circle', 'squircle'],
      ['auto', 'circle'],
    ] as const) {
      const state: PlaygroundState = { seed: 'mtblck', shape, frame, palette: holiday, grid: 'auto' };
      const code = snippet(state);
      expect(code).toContain(`palette: HOLIDAY_PALETTES.${holiday}`);
      expect(run(code)).toBe(botling('mtblck', options(state, {}, HOLIDAY_PALETTES)));
    }
  });

  it('passes a look other than gapped, and copies code that draws it', () => {
    expect(options({ ...auto, look: 'gapped' })).toEqual({});
    const state: PlaygroundState = {
      seed: 'mtblck',
      ...auto,
      look: 'soft-inked',
      palette: 'halloween',
      frame: 'circle',
    };
    const code = snippet(state);
    expect(code).toBe(
      "botling('mtblck', { frame: 'circle', palette: HOLIDAY_PALETTES.halloween, look: 'soft-inked' })",
    );
    expect(run(code)).toBe(botling('mtblck', options(state, {}, HOLIDAY_PALETTES)));
  });

  it('leaves an unknown holiday out rather than passing undefined', () => {
    expect(options({ shape: 'auto', palette: 'arbor-day', grid: 'auto' }, {}, HOLIDAY_PALETTES)).toEqual({});
  });
});

describe('hosting:check', () => {
  const check = (dir: string, ...flags: string[]) =>
    spawnSync(process.execPath, ['scripts/check-hosting.mjs', dir, ...flags], { encoding: 'utf8' });

  it('passes on the repo', () => {
    expect(check('.').status).toBe(0);
  });

  it('fails on inline scripts, handlers, style attributes (built pages too), unsafe-inline, a missing events rewrite or asset cache', () => {
    const result = check('test/fixtures/bad-hosting', '--built');
    expect(result.status).toBe(1);
    for (const problem of [
      'unsafe-inline',
      'inline script',
      'inline event handler',
      'style attribute in site/app.js',
      'style attribute in dist-site/built/index.html',
      'rewrite /_mb/events',
      'cache /assets/',
    ]) {
      expect(result.stderr).toContain(problem);
    }
  });
});

describe('playground analytics', () => {
  it('hands actions to peepless, and does nothing when it did not load', () => {
    const send = vi.fn();
    try {
      expect(() => track('copied')).not.toThrow();
      vi.stubGlobal('peepless', { track: send });
      track('downloaded');
      expect(send).toHaveBeenCalledWith('downloaded');
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('pickAcross', () => {
  // A fixed sequence of "random" numbers: the first picks the group, the second the value.
  const seq =
    (...ns: number[]) =>
    () =>
      ns.shift() ?? 0;
  const everyday = { all: ['0', '1', '2', '3', '4', '5'], from: ['4', '5'] };
  const holiday = { all: ['xmas', 'halloween'], from: ['xmas', 'halloween'] };

  it('gives each group its share of all the choices, even when narrowed', () => {
    expect(pickAcross([everyday, holiday], seq(0.74, 0))).toBe('4');
    expect(pickAcross([everyday, holiday], seq(0.76, 0.9))).toBe('halloween');
  });

  it('picks only from the narrowed values', () => {
    expect(pickAcross([everyday], seq(0, 0.99))).toBe('5');
  });

  it('returns undefined with nothing to pick', () => {
    expect(pickAcross([])).toBeUndefined();
  });
});

describe('home page portrait queue', () => {
  /** A fake <img data-portrait> in its <li>. */
  const img = (portrait: string) => {
    const li = {
      removed: false,
      remove: () => {
        li.removed = true;
      },
    };
    return { dataset: { portrait }, src: '', alt: '', li, closest: () => li };
  };
  /** A draw that answers when told to, so a test can type over it. */
  const held = () => {
    const calls: { name: string; seed: string; animate: boolean; answer: (uri?: string) => void }[] = [];
    const draw = (name: string, seed: string, animate: boolean) =>
      new Promise<string>((resolve, reject) => {
        calls.push({ name, seed, animate, answer: (uri) => (uri ? resolve(uri) : reject(new Error('no'))) });
      });
    return { calls, draw };
  };
  const tick = () => new Promise<void>((go) => setTimeout(go, 0));
  const queue = (
    imgs: ReturnType<typeof img>[],
    draw: (n: string, s: string, a: boolean) => Promise<string>,
    everywhere = false,
  ) => portraitQueue({ imgs, draw, nextTask: tick, everywhere: () => everywhere });

  it('draws only the portraits on screen, unless told to draw everywhere', async () => {
    const bot = img('botling');
    const sno = img('snoot');
    const imgs = [bot, sno];
    const q = queue(imgs, async (name, seed) => `${name}:${seed}`);
    await q.see(sno, true);
    await q.paint('abc', false);
    expect(imgs.map((i) => i.src)).toEqual(['', 'snoot:abc']);
    expect(sno?.alt).toBe('The Snoot for this seed as a portrait');
    await q.see(bot, true);
    expect(bot?.src).toBe('botling:abc');

    const all = [img('botling'), img('snoot')];
    await queue(all, async (name, seed) => `${name}:${seed}`, true).paint('abc', true);
    expect(all.map((i) => i.src)).toEqual(['botling:abc', 'snoot:abc']);
  });

  it('throws away a drawing of an older seed and draws the newest', async () => {
    const bot = img('botling');
    const imgs = [bot];
    const { calls, draw } = held();
    const q = queue(imgs, draw, true);
    const done = q.paint('old', true);
    q.paint('new', true);
    calls[0]?.answer('botling:old');
    await tick();
    await tick();
    expect(bot?.src).toBe('');
    expect(calls[1]).toMatchObject({ seed: 'new', animate: true });
    calls[1]?.answer('botling:new');
    await done;
    expect(bot?.src).toBe('botling:new');
    expect(calls).toHaveLength(2);
  });

  it('asks for one portrait at a time, and again when Animate changes', async () => {
    const bot = img('botling');
    const sno = img('snoot');
    const imgs = [bot, sno];
    const { calls, draw } = held();
    const q = queue(imgs, draw, true);
    q.paint('abc', false);
    await tick();
    expect(calls).toHaveLength(1);
    calls[0]?.answer('b');
    await tick();
    await tick();
    expect(calls).toHaveLength(2);
    calls[1]?.answer('s');
    await tick();
    q.paint('abc', true);
    await tick();
    expect(calls[2]).toMatchObject({ name: 'botling', animate: true });
  });

  it("doesn't let an old portrait claim to be the new seed's", async () => {
    const bot = img('botling');
    const imgs = [bot];
    const q = queue(imgs, async (name, seed) => `${name}:${seed}`);
    await q.see(bot, true);
    await q.paint('abc', true);
    await q.see(bot, false);
    q.paint('def', true);
    expect(bot).toMatchObject({ src: 'botling:abc', alt: 'The Botling portrait, being redrawn' });
  });

  it('labels a portrait current again when the seed goes back to it', async () => {
    const bot = img('botling');
    const { calls, draw } = held();
    const q = queue([bot], draw, true);
    q.paint('abc', true);
    calls[0]?.answer('botling:abc');
    await tick();
    await tick();
    q.paint('abcd', true);
    expect(bot.alt).toBe('The Botling portrait, being redrawn');
    await tick();
    const done = q.paint('abc', true);
    calls[1]?.answer('botling:abcd');
    await done;
    expect(bot).toMatchObject({ src: 'botling:abc', alt: 'The Botling for this seed as a portrait' });
  });

  it('yields after every drawing, kept or thrown away', async () => {
    const bot = img('botling');
    const { calls, draw } = held();
    let yields = 0;
    const nextTask = () => {
      yields++;
      return tick();
    };
    const q = portraitQueue({ imgs: [bot], draw, nextTask, everywhere: () => true });
    const done = q.paint('old', true);
    q.paint('new', true);
    calls[0]?.answer('x');
    await tick();
    await tick();
    calls[1]?.answer('y');
    await done;
    expect([calls.length, yields]).toEqual([2, 2]);
  });

  it('removes a portrait whose style fails to load, and carries on', async () => {
    const bot = img('botling');
    const sno = img('snoot');
    const imgs = [bot, sno];
    await queue(
      imgs,
      async (name, seed) => (name === 'botling' ? Promise.reject(new Error('no')) : `${name}:${seed}`),
      true,
    ).paint('abc', true);
    expect(bot.li.removed).toBe(true);
    expect(imgs.map((i) => i.src)).toEqual(['snoot:abc']);
  });
});

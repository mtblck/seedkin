import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import * as beastie from '../src/styles/beastie/index.js';
import * as botling from '../src/styles/botling/index.js';
import * as noggin from '../src/styles/noggin/index.js';
import * as snoot from '../src/styles/snoot/index.js';
import * as sprite from '../src/styles/sprite/index.js';

// Recolouring a holiday palette is a major change (ADR 0015), but seeds never pick one, so the
// golden corpora never draw one. This pins every style's holiday colours, and each holiday's
// markup over a few seeds, so a changed hex fails here even when it still passes contrast.
const SEEDS = Array.from({ length: 50 }, (_, i) => `holiday-${i}`);

const digest = (parts: Iterable<string>): string => {
  const h = createHash('sha256');
  for (const part of parts) h.update(part).update('\n');
  return h.digest('hex').slice(0, 16);
};

type Draw = (seed: string, opts: { palette: object; size: number; animate: boolean }) => string;
const STYLES: [string, { HOLIDAY_PALETTES: Readonly<Record<string, object>>; draw: Draw }][] = [
  ['botling', { HOLIDAY_PALETTES: botling.HOLIDAY_PALETTES, draw: botling.botling as Draw }],
  ['snoot', { HOLIDAY_PALETTES: snoot.HOLIDAY_PALETTES, draw: snoot.snoot as Draw }],
  ['noggin', { HOLIDAY_PALETTES: noggin.HOLIDAY_PALETTES, draw: noggin.noggin as Draw }],
  ['beastie', { HOLIDAY_PALETTES: beastie.HOLIDAY_PALETTES, draw: beastie.beastie as Draw }],
  ['sprite', { HOLIDAY_PALETTES: sprite.HOLIDAY_PALETTES, draw: sprite.sprite as Draw }],
];

describe.each(STYLES)('%s holiday corpus', (_, style) => {
  it('pins the holiday colours', () => {
    expect(digest([JSON.stringify(style.HOLIDAY_PALETTES)])).toMatchSnapshot();
  });

  it.each(Object.entries(style.HOLIDAY_PALETTES))('pins the %s markup, still and animated', (_, palette) => {
    const svg = (size: number, animate: boolean): string =>
      digest(SEEDS.map((seed) => style.draw(seed, { palette, size, animate })));
    expect({ full: svg(96, false), small: svg(24, false), fullAnimated: svg(96, true) }).toMatchSnapshot();
  });
});

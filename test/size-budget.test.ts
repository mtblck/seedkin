import { describe, expect, it } from 'vitest';
import { SHAPES } from '../src/core/options.js';
import type { Shape } from '../src/core/types.js';
import { beastie } from '../src/styles/beastie/index.js';
import { botling } from '../src/styles/botling/index.js';
import { noggin } from '../src/styles/noggin/index.js';
import { snoot } from '../src/styles/snoot/index.js';
import { sprite } from '../src/styles/sprite/index.js';

// Output-size budgets for every style and cell shape (ADR 0002; REVIEW.md asks that a change
// not grow the output by more than 10%). Each is about 10% over the largest avatar of 200
// seeds, measured 2027-01-01: [96px, 24px, 96px animated, 24px animated]. Shapes differ a lot
// (a circle cell is a third of a diamond's), so each has its own. Raising one is a decision:
// say why in the PR.
type Draw = (seed: string, opts: object) => string;
type Budget = Record<Shape, readonly [number, number, number, number]>;
const BUDGETS: Record<string, [Draw, Budget]> = {
  botling: [
    botling as Draw,
    {
      square: [5200, 1900, 9300, 2500],
      circle: [2100, 900, 5400, 1500],
      triangle: [6300, 2200, 10400, 2800],
      diamond: [7800, 2800, 12200, 3500],
    },
  ],
  snoot: [
    snoot as Draw,
    {
      square: [5200, 1800, 6500, 2500],
      circle: [2100, 900, 3200, 1500],
      triangle: [6200, 2000, 7400, 2700],
      diamond: [7700, 2700, 9000, 3400],
    },
  ],
  noggin: [
    noggin as Draw,
    {
      square: [5200, 2100, 6200, 2700],
      circle: [2100, 1000, 3000, 1600],
      triangle: [6300, 2500, 7300, 3100],
      diamond: [7700, 3200, 8800, 3900],
    },
  ],
  beastie: [
    beastie as Draw,
    {
      square: [5200, 1700, 7900, 2400],
      circle: [2100, 900, 4300, 1500],
      triangle: [6300, 1900, 8800, 2600],
      diamond: [7700, 2600, 10500, 3200],
    },
  ],
  sprite: [
    sprite as Draw,
    {
      square: [5200, 1600, 17600, 6300],
      circle: [2100, 800, 7400, 3500],
      triangle: [6200, 1800, 20900, 7000],
      diamond: [7700, 2300, 25900, 9100],
    },
  ],
};
const KINDS = [{}, { size: 24 }, { animate: true }, { size: 24, animate: true }] as const;
const NAMES = ['96px', '24px', '96px animated', '24px animated'];

describe.each(Object.entries(BUDGETS))('%s output size', (_, [draw, budget]) => {
  it.each(SHAPES)('stays within its %s budget, still and animated', (shape) => {
    KINDS.forEach((kind, k) => {
      let largest = 0;
      for (let i = 0; i < 200; i++) largest = Math.max(largest, draw(`b-${i}`, { ...kind, shape }).length);
      expect(largest, `${shape} ${NAMES[k]}`).toBeLessThanOrEqual(budget[shape][k] as number);
    });
  });
});

import { describe, expect, it } from 'vitest';
import { SHAPES } from '../src/core/options.js';
import { beastie } from '../src/styles/beastie/index.js';
import { botling } from '../src/styles/botling/index.js';
import { noggin } from '../src/styles/noggin/index.js';
import { snoot } from '../src/styles/snoot/index.js';
import { sprite } from '../src/styles/sprite/index.js';

// Output-size budgets for every style (ADR 0002; REVIEW.md asks that a change not grow the
// output by more than 10%). Each budget is about 10% over the largest avatar of 200 seeds in
// every shape, measured 2027-01-01, so a change that grows a style past that fails here.
// Raising a budget is a decision: say why in the PR.
type Draw = (seed: string, opts: object) => string;
const BUDGETS: Record<string, [Draw, { full: number; small: number; animFull: number; animSmall: number }]> = {
  botling: [botling as Draw, { full: 7700, small: 2800, animFull: 12200, animSmall: 3500 }],
  snoot: [snoot as Draw, { full: 7700, small: 2700, animFull: 9000, animSmall: 3400 }],
  noggin: [noggin as Draw, { full: 7700, small: 3200, animFull: 8800, animSmall: 3900 }],
  beastie: [beastie as Draw, { full: 7700, small: 2600, animFull: 10500, animSmall: 3200 }],
  sprite: [sprite as Draw, { full: 7700, small: 2300, animFull: 25900, animSmall: 9100 }],
};

describe.each(Object.entries(BUDGETS))('%s output size', (_, [draw, budget]) => {
  it('stays within its budget at 96px and 24px, still and animated', () => {
    const largest = { full: 0, small: 0, animFull: 0, animSmall: 0 };
    for (const shape of SHAPES) {
      for (let i = 0; i < 200; i++) {
        const seed = `b-${i}`;
        largest.full = Math.max(largest.full, draw(seed, { shape }).length);
        largest.small = Math.max(largest.small, draw(seed, { shape, size: 24 }).length);
        largest.animFull = Math.max(largest.animFull, draw(seed, { shape, animate: true }).length);
        largest.animSmall = Math.max(largest.animSmall, draw(seed, { shape, size: 24, animate: true }).length);
      }
    }
    for (const key of Object.keys(budget) as (keyof typeof budget)[]) {
      expect(largest[key], key).toBeLessThanOrEqual(budget[key]);
    }
  });
});

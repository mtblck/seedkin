import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { FRAMES } from '../src/core/render/frame.js';
import { LOOKS } from '../src/core/render/look.js';
import { beastie } from '../src/styles/beastie/index.js';
import { botling } from '../src/styles/botling/index.js';
import { noggin } from '../src/styles/noggin/index.js';
import { snoot } from '../src/styles/snoot/index.js';
import { sprite } from '../src/styles/sprite/index.js';

// Pins every look and frame in every style (look.test.ts and frame.test.ts snapshot Botling and
// Snoot only). A look or frame, once released, keeps drawing the same way (ADR 0001): a changed
// digest here means existing avatars draw differently, so look at the preview and treat it as
// the corpus tests do.
type Draw = (seed: string, opts: object) => string;
const STYLES: Record<string, Draw> = { botling, snoot, noggin, beastie, sprite } as Record<string, Draw>;
const SEEDS = Array.from({ length: 12 }, (_, i) => `look-frame-${i}`);

const digest = (draw: Draw, opts: object): string => {
  const h = createHash('sha256');
  for (const seed of SEEDS) {
    for (const size of [24, 96]) {
      for (const animate of [false, true]) h.update(draw(seed, { ...opts, size, animate })).update('\n');
    }
  }
  return h.digest('hex').slice(0, 16);
};

describe.each(Object.entries(STYLES))('%s looks and frames', (_, draw) => {
  it('draws every look the same as when it was released', () => {
    expect(Object.fromEntries(LOOKS.map((look) => [look, digest(draw, { look })]))).toMatchSnapshot();
  });

  it('draws every frame the same as when it was released', () => {
    expect(Object.fromEntries(FRAMES.map((frame) => [frame, digest(draw, { frame })]))).toMatchSnapshot();
  });
});

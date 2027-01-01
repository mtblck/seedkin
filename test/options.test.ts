import { describe, expect, it } from 'vitest';
import { SHAPES } from '../src/core/options.js';
import * as beastie from '../src/styles/beastie/index.js';
import * as botling from '../src/styles/botling/index.js';
import * as noggin from '../src/styles/noggin/index.js';
import * as snoot from '../src/styles/snoot/index.js';
import * as sprite from '../src/styles/sprite/index.js';

const STYLES = { beastie, botling, noggin, snoot, sprite } as const;

describe('shared option checks', () => {
  for (const [name, style] of Object.entries(STYLES)) {
    const draw = (style as Record<string, unknown>)[name] as (seed: string, opts: object) => string;
    const last = style.PALETTES.length - 1;
    it(`${name} keeps its error messages`, () => {
      expect(() => draw('x', { shape: 'hexagon' })).toThrow(new RangeError(`${name}: unknown shape "hexagon"`));
      for (const palette of [-1, 1.5, last + 1])
        expect(() => draw('x', { palette })).toThrow(
          new RangeError(`${name}: palette must be an integer from 0 to ${last}, or a palette object`),
        );
    });

    it(`${name} refuses a title SVG can't hold with a RangeError`, () => {
      for (const title of [42, {}, 'a\u0001b', 'a\ufffeb', 'a\ud800b', 'a\udc00'])
        expect(() => draw('x', { title })).toThrow(RangeError);
      for (const title of ['Ada 🙂', 'tab\there', null]) expect(() => draw('x', { title })).not.toThrow();
    });

    it(`${name} exports the shared SHAPES, in order`, () => {
      expect(style.SHAPES).toBe(SHAPES);
      expect(SHAPES).toEqual(['square', 'circle', 'triangle', 'diamond']);
    });

    it(`${name}'s data URI is its SVG, encoded`, () => {
      const uri = (style as Record<string, unknown>)[`${name}DataUri`] as (seed: string) => string;
      expect(decodeURIComponent(uri('x').replace('data:image/svg+xml;charset=utf-8,', ''))).toBe(draw('x', {}));
    });
  }
});

import { type CommonOptions, checkIndex, checkPalette, checkShape, settle, toDataUri } from '../../core/options.js';
import { avatarSvg } from '../../core/render/animated.js';
import { drawGrid, drawSmallGrid } from './grid/index.js';
import { PALETTES } from './palettes.js';
import { traits } from './traits.js';
import type { BeastieOptions, BeastieTraits, Palette } from './types.js';

/**
 * Applies the `shape` and numeric `palette` options to a seed's traits,
 * rejecting values that would otherwise fail quietly.
 *
 * @param seed - Any string
 * @param opts - Caller options
 * @returns Traits to draw
 */
export function resolveTraits(seed: string, opts: BeastieOptions = {}): BeastieTraits {
  const t = traits(seed);
  if (opts.shape !== undefined) t.shape = checkShape('beastie', opts.shape);
  if (opts.palette !== undefined && typeof opts.palette !== 'object') {
    t.palette = checkIndex('beastie', 'palette', opts.palette, PALETTES.length, ', or a palette object');
  }
  return t;
}

/**
 * Renders the Beastie for a seed as an SVG string. A seed draws
 * the same Beastie in every 2.x release.
 *
 * @param seed - Any string, such as a user id
 * @param opts - Rendering options
 * @returns A standalone SVG document
 */
export function beastie(seed: string, opts: BeastieOptions = {}): string {
  const t = resolveTraits(seed, opts);
  const palette: Palette =
    typeof opts.palette === 'object' ? checkPalette('beastie', opts.palette) : (PALETTES[t.palette] as Palette);
  const s = settle('beastie', opts as CommonOptions);
  const c = s.isSmall ? drawSmallGrid(t) : drawGrid(t);
  const title = opts.title === undefined ? 'Monster avatar' : opts.title;
  const pic = { shape: t.shape, palette, background: opts.background !== false, title };
  return avatarSvg(c, pic, s, {
    style: 'beastie',
    seed: `beastie:${seed}`,
    moves: { eyes: 'blink', mouth: 'talk', top: 'wobble', sides: 'twitch' },
  });
}

/**
 * Renders the Beastie for a seed as a `data:` URI, for an `<img src>` or CSS `url()`.
 *
 * @param seed - Any string, such as a user id
 * @param opts - Rendering options
 * @returns A `data:image/svg+xml` URI
 */
export function beastieDataUri(seed: string, opts: BeastieOptions = {}): string {
  return toDataUri(beastie(seed, opts));
}

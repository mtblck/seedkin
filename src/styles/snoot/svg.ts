import { type CommonOptions, checkIndex, checkPalette, checkShape, settle, toDataUri } from '../../core/options.js';
import { avatarSvg } from '../../core/render/animated.js';
import { drawGrid, drawSmallGrid } from './grid/index.js';
import { PALETTES } from './palettes.js';
import { traits } from './traits.js';
import { type Palette, Role, type SnootOptions, type SnootTraits } from './types.js';

/**
 * Applies the `shape` and numeric `palette` options to a seed's traits,
 * rejecting values that would otherwise fail quietly.
 *
 * @param seed - Any string
 * @param opts - Caller options
 * @returns Traits to draw
 */
export function resolveTraits(seed: string, opts: SnootOptions = {}): SnootTraits {
  const t = traits(seed);
  if (opts.shape !== undefined) t.shape = checkShape('snoot', opts.shape);
  if (opts.palette !== undefined && typeof opts.palette !== 'object') {
    t.palette = checkIndex('snoot', 'palette', opts.palette, PALETTES.length, ', or a palette object');
  }
  return t;
}

/**
 * Renders the Snoot for a seed as an SVG string. A seed draws
 * the same Snoot in every 2.x release.
 *
 * @param seed - Any string, such as a user id
 * @param opts - Rendering options
 * @returns A standalone SVG document
 */
export function snoot(seed: string, opts: SnootOptions = {}): string {
  const t = resolveTraits(seed, opts);
  const palette: Palette =
    typeof opts.palette === 'object' ? checkPalette('snoot', opts.palette) : (PALETTES[t.palette] as Palette);
  const s = settle('snoot', opts as CommonOptions);
  const c = s.isSmall ? drawSmallGrid(t) : drawGrid(t);
  const title = opts.title === undefined ? 'Animal avatar' : opts.title;
  const pic = { shape: t.shape, palette, background: opts.background !== false, title };
  return avatarSvg(c, pic, s, {
    style: 'snoot',
    seed: `snoot:${seed}`,
    // Ears twitch; eyes already shut don't blink, and an owl's blink shows its disc.
    moves: t.eyes === 'sleepy' ? { top: 'twitch', sides: 'twitch' } : { eyes: 'blink', top: 'twitch', sides: 'twitch' },
    // An owl's eyes sit in discs, so a blink shows the disc.
    ...(t.species === 'owl' ? { lid: Role.Screen } : {}),
  });
}

/**
 * Renders the Snoot for a seed as a `data:` URI, for an `<img src>` or CSS `url()`.
 *
 * @param seed - Any string, such as a user id
 * @param opts - Rendering options
 * @returns A `data:image/svg+xml` URI
 */
export function snootDataUri(seed: string, opts: SnootOptions = {}): string {
  return toDataUri(snoot(seed, opts));
}

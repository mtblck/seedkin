import { checkIndex, checkPalette, checkShape, settle, toDataUri } from '../../core/options.js';
import { animatedSvg } from '../../core/render/animated.js';
import { animation } from './animate.js';
import { drawGrid, drawSmallGrid } from './grid/index.js';
import { PALETTES } from './palettes.js';
import { traits } from './traits.js';
import { type BotlingOptions, type Palette, Role, type Traits } from './types.js';

/**
 * Applies option overrides to a seed's traits, rejecting values that would
 * otherwise fail quietly. With a palette object, `palette` stays the seed's
 * own index: the object is drawn, but it isn't one of {@link PALETTES}.
 *
 * @param seed - Any string
 * @param opts - Caller options
 * @returns Traits to draw
 */
export function resolveTraits(seed: string, opts: BotlingOptions = {}): Traits {
  const t = traits(seed);
  if (opts.shape !== undefined) t.shape = checkShape('botling', opts.shape);
  if (opts.palette !== undefined && typeof opts.palette !== 'object') {
    t.palette = checkIndex('botling', 'palette', opts.palette, PALETTES.length, ', or a palette object');
  }
  return t;
}

/** The palette to paint with: a checked palette object from the options, else the one the traits name. */
const resolvePalette = (t: Traits, opts: BotlingOptions): Palette =>
  typeof opts.palette === 'object' ? checkPalette('botling', opts.palette) : (PALETTES[t.palette] as Palette);

/**
 * Maps each role to its colour. Without a screen, eyes and mouth are cut out
 * in the screen colour instead of glowing.
 */
function roleColours(p: Palette, t: Traits): Record<Exclude<Role, 0>, string> {
  return {
    [Role.Body]: p.body,
    [Role.Screen]: p.screen,
    [Role.Glow]: t.hasScreen ? p.glow : p.screen,
    [Role.Accent]: p.accent,
    [Role.Shade]: p.shade,
  };
}

/**
 * Renders the robot for a seed as an SVG string. Same seed and options, same
 * SVG, for as long as the major version stays the same.
 *
 * @param seed - Any string, such as a user id
 * @param opts - Rendering options
 * @returns A standalone SVG document
 */
export function botling(seed: string, opts: BotlingOptions = {}): string {
  const t = resolveTraits(seed, opts);
  const p = resolvePalette(t, opts);
  const s = settle('botling', opts);

  // One path per colour keeps the picture (cells don't overlap, bar the
  // hairline bleed on solid cells) and saves an element per cell. Animated,
  // the grid and each moving class get paths of their own.
  const c = s.isSmall ? drawSmallGrid(t) : drawGrid(t);
  const pic = {
    cells: c.cells,
    shape: t.shape,
    palette: p,
    background: opts.background !== false,
    title: opts.title === undefined ? 'Robot avatar' : opts.title,
  };
  const anim = opts.animate ? animation(seed, t, s.isSmall) : null;
  return animatedSvg(pic, c.parts, anim, s, roleColours(p, t));
}

/**
 * Renders the robot for a seed as a `data:` URI, ready for an `<img src>` or
 * CSS `url()`.
 *
 * @param seed - Any string, such as a user id
 * @param opts - Rendering options
 * @returns A `data:image/svg+xml` URI
 */
export function botlingDataUri(seed: string, opts: BotlingOptions = {}): string {
  return toDataUri(botling(seed, opts));
}

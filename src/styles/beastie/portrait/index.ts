import { toDataUri } from '../../../core/options.js';
/**
 * seedkin/beastie/portrait: the Beasties as 64x64 game-style portraits, the
 * same Beastie a seed draws as an avatar, drawn fuller in a seeded scene.
 * A Preview: a seed's portrait may change in a minor release (ADR 0018).
 *
 * @packageDocumentation
 */
import {
  type Colours,
  createPix,
  ellipse,
  ink,
  or,
  type Pix,
  rounded,
  shadeRuns,
  tri,
} from '../../../core/portrait/canvas.js';
import { duetOf, type Figure, portraitOf } from '../../../core/portrait/compose.js';
import { motion, tag } from '../../../core/portrait/motion.js';
import { only, type PortraitOptions } from '../../../core/portrait/options.js';

export type { PortraitOptions } from '../../../core/portrait/options.js';
export type { Holiday } from '../../../core/types.js';

import { OUTDOORS, type Scene } from '../../../core/portrait/scene.js';
import { createRng, pick } from '../../../core/random.js';
import type { Holiday } from '../../../core/types.js';
import { HOLIDAY_PALETTES } from '../holidays.js';
import { PALETTES } from '../palettes.js';
import { resolveTraits } from '../svg.js';
import type { Palette } from '../types.js';
import { type Beast, drawBody, feet, layout, limbs, spotShapes, spots, topPiece } from './body.js';
import { eyes, mouth } from './face.js';
import { coverLids, settleSpots, spotCells } from './hide.js';

type Gear = 'bare' | 'bowtie' | 'bandana';
const GEAR: readonly Gear[] = ['bare', 'bare', 'bowtie', 'bandana'];
const FABRICS = ['#c84a4a', '#3a6ab0', '#e0a526', '#4f9a4a', '#7c5cd6', '#2bb3a3', '#e07aa0'];
const SCENES: readonly Scene[] = ['room', 'shelf', 'sky', 'sky', 'plain', ...OUTDOORS];
/** Too small or already dark to ink: eyes, glints, mouth and tongue. */
const FEATURES = ['white', 'pupil', 'shine', 'mouth', 'tongue'];

/**
 * Draws a Beastie as a 64x64 portrait of the whole monster: the avatar's
 * body, eyes, mouth, top, spots and hide, with arms on every one (raised when
 * the avatar has arms) and wings behind when it has wings. What it wears and
 * where it stands come from a second generator salted `beastie-portrait:`,
 * so no avatar changes.
 */
function figure(seed: string, holiday: Holiday | undefined, _animate: boolean, o: PortraitOptions): Figure {
  const t = resolveTraits(seed, only(o, ['palette']));
  const pal = holiday ? HOLIDAY_PALETTES[holiday] : (PALETTES[t.palette] as Palette);
  const rng = createRng(`beastie-portrait:${seed}`);
  const gear = pick(rng, GEAR);
  const fabric = pick(rng, FABRICS);
  const b = layout(t);
  const p = createPix();
  limbs(p, t, b, false);
  tag(p, 'top', () => topPiece(p, t, b));
  feet(p, t, b);
  drawBody(p, b);
  const marks = t.hasSpots ? spotCells(p, spotShapes(b)) : [];
  if (t.hasSpots) spots(p, b);
  tag(p, 'eyes', () => eyes(p, t, b));
  tag(p, 'mouth', () => mouth(p, t, b));
  wear(p, gear, b);
  settleSpots(p, marks);
  shadeRuns(p, ['body', 'shade', 'accent', 'fabric'], 0.22, 0.2);
  ink(p, FEATURES);
  const colours: Colours = {
    body: pal.body,
    shade: pal.shade,
    accent: pal.accent,
    white: pal.glow,
    pupil: pal.screen,
    mouth: pal.screen,
    tongue: pal.accent,
    shine: '#ffffff',
    fabric,
    ink: '#1a1018',
  };
  const moves = motion(
    `beastie:${seed}`,
    {
      eyes: ['blink', 'center'],
      mouth: ['talk', 'center'],
      top: ['wobble', '50% 100%'],
      arms: ['twitch', 'center'],
      wings: ['flap', 'center'],
    },
    // A ghost floats, as the avatar hovers.
    t.body === 'ghost' ? 'hover' : undefined,
  );
  return { p, colours, rng, bg: pal.bg, scenes: holiday ? [holiday] : SCENES, motion: moves, behind: ['wings'] };
}

/** A bow tie or a bandana, just under the mouth. */
function wear(p: Pix, gear: Gear, b: Beast): void {
  const y = Math.min(b.top + 8.4 * b.s, b.bottom - 6);
  if (gear === 'bowtie') {
    p.fill(
      or(tri(b.cx, y, b.cx - 6, y - 3.5, b.cx - 6, y + 3.5), tri(b.cx, y, b.cx + 6, y - 3.5, b.cx + 6, y + 3.5)),
      'fabric',
    );
    p.fill(ellipse(b.cx, y, 1.8, 1.8), 'fabric', -1);
  } else if (gear === 'bandana') {
    const band = rounded(b.cx, y - 1, b.hx, 1.6, 1);
    p.over(band, 'fabric', ['body', 'shade', 'accent']);
    coverLids(p, band, 'fabric', ['body', 'shade', 'accent']);
    p.fill(tri(b.cx - 8, y - 1, b.cx + 8, y - 1, b.cx, y + 8), 'fabric');
  }
}

/**
 * Draws the seed's Beastie as a 64x64 portrait in a seeded scene: the
 * same Beastie as its avatar, drawn fuller. Preview: the picture may still
 * change in a minor release.
 *
 * @param seed - Any string, such as a user id
 * @param opts - Size, motion, holiday, title and palette
 * @returns A standalone SVG document
 */
export function portrait(seed: string, opts: PortraitOptions = {}): string {
  return portraitOf('beastie', 'Monster portrait', figure, seed, opts);
}

/**
 * The seed's portrait as a `data:` URI, for an `<img src>` or CSS `url()`.
 * Preview, as {@link portrait}.
 *
 * @param seed - Any string, such as a user id
 * @param opts - Size, motion, holiday, title and palette
 * @returns A `data:image/svg+xml` URI
 */
export function portraitDataUri(seed: string, opts: PortraitOptions = {}): string {
  return toDataUri(portrait(seed, opts));
}

/**
 * Draws two seeds' Beasties facing each other in one 128x64 scene, the left
 * one's. Preview, as {@link portrait}.
 *
 * @param left - The seed on the left
 * @param right - The seed on the right, turned to face the left
 * @param opts - Size (the height; the width is twice it), motion, holiday, title and palette, for both
 * @returns A standalone SVG document
 */
export function duet(left: string, right: string, opts: PortraitOptions = {}): string {
  return duetOf('beastie', 'Monster portraits', figure, left, right, opts);
}

import { FRAMES } from './render/frame.js';
import { LOOKS } from './render/look.js';
import type { Detail, Frame, Look, Palette, Shape } from './types.js';

/** Options every style's renderer takes, besides its own `shape` and `palette`. */
export interface CommonOptions {
  /** Width and height in pixels. Default 96. */
  size?: number;
  /** `'auto'` draws the simpler 9x9 avatar below 40px. Default `'auto'`. */
  detail?: Detail;
  /**
   * How cells are drawn. `'gapped'` (the default) draws separate cells; the
   * others close the gap so cells merge into flat shapes: `'flat'`,
   * `'inked'` with a dark outline, `'soft'` with rounded corners,
   * `'soft-inked'` and `'sticker'`.
   */
  look?: Look;
  /** Draw the empty grid cells. `'auto'` draws them from 40px up. Only the gapped look has a grid. */
  showGrid?: boolean | 'auto';
  /** The outline of the background. Default `'square'`. */
  frame?: Frame;
  /** Draw the palette's background. Default true. */
  background?: boolean;
  /** Accessible name; `null` marks the image decorative. */
  title?: string | null;
  /**
   * Bring the avatar to life with a small CSS animation inside the SVG. Below
   * 40px it only blinks and hovers. It holds still for anyone who prefers
   * reduced motion, and the still frame is the avatar drawn without it.
   * Default false.
   */
  animate?: boolean;
}

/** {@link CommonOptions} checked and settled for one render. */
export interface Settled {
  size: number;
  isSmall: boolean;
  showGrid: boolean;
  frame: Frame;
  look: Look;
  animate: boolean;
}

/** Below this size the 15x15 avatar reads as noise, so `'auto'` draws the small one without its grid. */
export const AUTO_FULL_MIN_SIZE = 40;
/** Every `detail` a caller can ask for. */
export const DETAILS: readonly Detail[] = Object.freeze(['auto', 'full', 'small']);

/**
 * Checks the shared options, throwing a `RangeError` named for the style
 * rather than drawing nothing, and settles the `'auto'` ones for the size.
 *
 * @param style - The style's name, for error messages
 * @param opts - Caller options
 * @returns Size, detail, grid, frame, look and motion to draw with
 */
export function settle(style: string, opts: CommonOptions): Settled {
  if (opts.animate !== undefined && typeof opts.animate !== 'boolean') {
    throw new RangeError(`${style}: animate must be true or false`);
  }
  const size = opts.size ?? 96;
  if (typeof size !== 'number' || !Number.isFinite(size) || size <= 0) {
    throw new RangeError(`${style}: size must be a positive, finite number`);
  }
  const detail = opts.detail ?? 'auto';
  if (!DETAILS.includes(detail)) throw new RangeError(`${style}: unknown detail "${String(detail)}"`);
  const isSmall = detail === 'small' || (detail === 'auto' && size < AUTO_FULL_MIN_SIZE);
  const auto = opts.showGrid === 'auto' || opts.showGrid === undefined;
  const look = opts.look ?? 'gapped';
  if (!LOOKS.includes(look)) throw new RangeError(`${style}: unknown look "${String(look)}"`);
  const showGrid = !isSmall && look === 'gapped' && (auto ? size >= AUTO_FULL_MIN_SIZE : opts.showGrid === true);
  checkTitle(style, opts.title);
  const frame = opts.frame ?? 'square';
  if (!FRAMES.includes(frame)) throw new RangeError(`${style}: unknown frame "${String(frame)}"`);
  return { size, isSmall, showGrid, frame, look, animate: opts.animate === true };
}

// Characters XML can't hold: most C0 controls, U+FFFE, U+FFFF and unpaired surrogates.
const NOT_XML =
  // biome-ignore lint/suspicious/noControlCharactersInRegex: matching them is the point
  /[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]|[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/;

/**
 * Checks a `title` option: a string XML can hold, `null` or left out. Anything else would
 * throw a TypeError or make an SVG that doesn't parse.
 *
 * @param style - The style's name, for error messages
 * @param title - The option's value
 */
export function checkTitle(style: string, title: unknown): void {
  if (title === undefined || title === null) return;
  if (typeof title !== 'string') throw new RangeError(`${style}: title must be a string or null`);
  if (NOT_XML.test(title)) throw new RangeError(`${style}: title has a character SVG can't hold`);
}

const HEX = /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const PALETTE_KEYS = ['bg', 'grid', 'body', 'shade', 'screen', 'glow', 'accent'] as const;

/**
 * Checks a caller's palette object. Its colours go straight into SVG
 * attributes, so anything but a hex colour is rejected; each is read once
 * into a copy, so a getter can't pass the check and then change.
 *
 * @param style - The style's name, for error messages
 * @param custom - The palette option, already known to be an object
 * @returns A checked copy
 */
export function checkPalette(style: string, custom: object | null): Palette {
  if (custom === null || Array.isArray(custom)) {
    throw new RangeError(`${style}: palette must be an index into PALETTES or a palette object`);
  }
  const source = custom as Record<string, unknown>;
  const checked = { name: String(source.name ?? 'Custom') } as Palette;
  for (const key of PALETTE_KEYS) {
    const colour = source[key];
    if (typeof colour !== 'string' || !HEX.test(colour)) {
      throw new RangeError(`${style}: palette.${key} must be a hex colour such as #1d1210`);
    }
    checked[key] = colour;
  }
  return checked;
}

/**
 * Every cell shape a caller can ask for. Botling and Beastie seeds pick from it by index, so its
 * order and length are part of ADR 0001's promise.
 */
export const SHAPES: readonly Shape[] = Object.freeze(['square', 'circle', 'triangle', 'diamond']);

/**
 * Checks a `shape` option.
 *
 * @param style - The style's name, for error messages
 * @param shape - The option's value
 * @returns The shape, known to be one of {@link SHAPES}
 */
export function checkShape(style: string, shape: unknown): Shape {
  if (!SHAPES.includes(shape as Shape)) throw new RangeError(`${style}: unknown shape "${String(shape)}"`);
  return shape as Shape;
}

/**
 * Checks an index option, such as a numeric `palette`, so a bad value fails loudly instead of drawing nothing.
 *
 * @param style - The style's name, for error messages
 * @param name - The option's name
 * @param value - The option's value
 * @param length - How many there are to index
 * @param extra - Added to the message, such as `, or a palette object`
 * @returns The index
 */
export function checkIndex(style: string, name: string, value: unknown, length: number, extra = ''): number {
  if (!Number.isInteger(value) || (value as number) < 0 || (value as number) >= length) {
    throw new RangeError(`${style}: ${name} must be an integer from 0 to ${length - 1}${extra}`);
  }
  return value as number;
}

/**
 * An SVG as a data URI, for an `<img src>` or CSS `url()`.
 *
 * @param svg - A standalone SVG document
 * @returns A `data:image/svg+xml` URI
 */
export const toDataUri = (svg: string): string => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

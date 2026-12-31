import type { Shape } from '../../../core/portrait/canvas.js';
import { Role, type RoleGrid } from '../../../core/types.js';

/** How the 15x15 avatar sits on the 64x64 portrait: `s` portrait cells per avatar cell, offset `ox`, `oy`. */
export interface Fit {
  s: number;
  ox: number;
  oy: number;
}

/** The portrait point at the middle of avatar cell (`c`, `r`). */
export const point = (f: Fit, c: number, r: number): [number, number] => [
  f.ox + (c + 0.5) * f.s,
  f.oy + (r + 0.5) * f.s,
];

/** One portrait cell's vote: the avatar cells around it, in row order, with their weights. */
interface Vote {
  rs: number[];
  cs: number[];
  w: number[];
  all: number;
}

// Portrait cells are looked up in flat arrays: the 64x64 portrait and a margin round it,
// as shapes are also asked about cells just outside it. Cells further out take a Map.
const PAD = 16;
const SIDE = 64 + 2 * PAD;
const slot = (x: number, y: number): number =>
  x >= -PAD && y >= -PAD && x < SIDE - PAD && y < SIDE - PAD ? (y + PAD) * SIDE + x + PAD : -1;

// The votes depend only on the fit, the spread and the cell, so every trace of an animated
// portrait's frames shares them. A few fits and spreads are in use, so this stays small.
const VOTES = new Map<string, { near: (Vote | undefined)[]; far: Map<number, Vote> }>();

/** The avatar cells round portrait cell (`x`, `y`) and their weights, summed in the same order every time. */
function vote(f: Fit, sigma: number, x: number, y: number): Vote {
  const u = (x + 0.5 - f.ox) / f.s - 0.5;
  const v = (y + 0.5 - f.oy) / f.s - 0.5;
  const out: Vote = { rs: [], cs: [], w: [], all: 0 };
  for (let r = Math.floor(v) - 1; r <= Math.ceil(v) + 1; r++) {
    for (let c = Math.floor(u) - 1; c <= Math.ceil(u) + 1; c++) {
      const w = Math.exp(-((c - u) ** 2 + (r - v) ** 2) / (2 * sigma * sigma));
      out.all += w;
      out.rs.push(r);
      out.cs.push(c);
      out.w.push(w);
    }
  }
  return out;
}

/**
 * Traces a set of avatar cells as a smooth shape on the portrait: each
 * portrait cell takes a Gaussian-weighted vote of the avatar cells around
 * it and is inside when at least half the weight says so. Single cells come
 * out as round dots, steps as curves, and the avatar's outline is kept.
 *
 * @param g - The avatar's grid
 * @param keep - Which cells are in the set; asked once for every cell, so it must not have side effects
 * @param f - Where the avatar sits on the portrait
 * @param sigma - The vote's spread, in avatar cells
 */
export function trace(g: RoleGrid, keep: (r: number, c: number) => boolean, f: Fit, sigma = 0.5): Shape {
  const n = g.length;
  const id = `${f.s},${f.ox},${f.oy},${sigma}`;
  if (!VOTES.has(id) && VOTES.size > 32) VOTES.clear();
  const votes = VOTES.get(id) ?? { near: [], far: new Map<number, Vote>() };
  VOTES.set(id, votes);
  // Which avatar cells are kept, and the box round them: a portrait cell whose vote
  // reaches no kept cell is outside without counting.
  const kept = new Uint8Array(n * n);
  let top = n;
  let bottom = -1;
  let left = n;
  let right = -1;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (!keep(r, c)) continue;
      kept[r * n + c] = 1;
      top = Math.min(top, r);
      bottom = Math.max(bottom, r);
      left = Math.min(left, c);
      right = Math.max(right, c);
    }
  }
  // The portrait's cells, once answered: 0 not asked yet, 1 inside, 2 outside.
  const near = new Uint8Array(SIDE * SIDE);
  const far = new Map<number, boolean>();
  const bar = sigma > 0.7 ? 0.42 : 0.5;
  const inside = (x: number, y: number, i: number): boolean => {
    const u = (x + 0.5 - f.ox) / f.s - 0.5;
    const v = (y + 0.5 - f.oy) / f.s - 0.5;
    if (Math.ceil(v) + 1 < top || Math.floor(v) - 1 > bottom) return false;
    if (Math.ceil(u) + 1 < left || Math.floor(u) - 1 > right) return false;
    let ballot = i < 0 ? votes.far.get(y * 1000 + x) : votes.near[i];
    if (!ballot) {
      ballot = vote(f, sigma, x, y);
      if (i < 0) votes.far.set(y * 1000 + x, ballot);
      else votes.near[i] = ballot;
    }
    const { rs, cs, w, all } = ballot;
    let yes = 0;
    for (let k = 0; k < w.length; k++) {
      const r = rs[k] as number;
      const c = cs[k] as number;
      if (r >= 0 && c >= 0 && r < n && c < n && kept[r * n + c] === 1) yes += w[k] as number;
    }
    return yes / all >= bar;
  };
  return (x, y) => {
    const i = slot(x, y);
    if (i < 0) {
      const key = y * 1000 + x;
      const hit = far.get(key);
      if (hit !== undefined) return hit;
      const is = inside(x, y, i);
      far.set(key, is);
      return is;
    }
    if (near[i] === 0) near[i] = inside(x, y, i) ? 1 : 2;
    return near[i] === 1;
  };
}

/** Groups cells of one role into 4-connected clumps. */
export function clumps(g: RoleGrid, keep: (r: number, c: number) => boolean): [number, number][][] {
  const seen = new Set<string>();
  const out: [number, number][][] = [];
  for (let r = 0; r < g.length; r++) {
    for (let c = 0; c < g.length; c++) {
      if (!keep(r, c) || seen.has(`${r},${c}`)) continue;
      const clump: [number, number][] = [];
      const stack: [number, number][] = [[r, c]];
      seen.add(`${r},${c}`);
      while (stack.length > 0) {
        const [cr, cc] = stack.pop() as [number, number];
        clump.push([cr, cc]);
        for (const [nr, nc] of [
          [cr - 1, cc],
          [cr + 1, cc],
          [cr, cc - 1],
          [cr, cc + 1],
        ] as const) {
          if (nr < 0 || nc < 0 || nr >= g.length || nc >= g.length) continue;
          if (keep(nr, nc) && !seen.has(`${nr},${nc}`)) {
            seen.add(`${nr},${nc}`);
            stack.push([nr, nc]);
          }
        }
      }
      out.push(clump);
    }
  }
  return out;
}

/** Whether a screen cell's clump touches nothing but empty cells and accents: a planet's sparkle. */
export function isolated(g: RoleGrid, r: number, c: number): boolean {
  const seen = new Set<string>();
  const todo: [number, number][] = [[r, c]];
  while (todo.length > 0) {
    const [cr, cc] = todo.pop() as [number, number];
    if (seen.has(`${cr},${cc}`)) continue;
    seen.add(`${cr},${cc}`);
    for (const [nr, nc] of [
      [cr - 1, cc],
      [cr + 1, cc],
      [cr, cc - 1],
      [cr, cc + 1],
    ] as const) {
      const v = g[nr]?.[nc];
      if (v === Role.Body || v === Role.Shade) return false;
      if (v === Role.Screen) todo.push([nr, nc]);
    }
  }
  return true;
}

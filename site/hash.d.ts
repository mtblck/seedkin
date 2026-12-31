// Types for hash.js, so test/site-hash.test.ts type-checks against the plain-JS site module.
export const MAX_SEED: number;
export function cleanSeed(raw: string): string;
export interface Group {
  name: string;
  choices: readonly (readonly [string, ...unknown[]])[];
}
export function parseHash(
  hash: string,
  groups: readonly Group[],
  defaults: Readonly<Record<string, string>>,
): { seed: string | null; options: Record<string, string> };
export function toHash(
  state: { seed: string; [option: string]: string },
  defaults?: Readonly<Record<string, string>>,
): string;

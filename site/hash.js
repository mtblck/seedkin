// The playground's and home page's URL hash, kept pure so test/site-hash.test.ts can check it.
// The hash holds the seed and any option off its default; it never reaches the server.

/** The longest seed read from a link: the same as the seed box's maxlength and the image API. */
export const MAX_SEED = 200;

/**
 * Cleans a seed from a link: line breaks dropped (a text box can't show them), then cut to
 * MAX_SEED UTF-16 units like the box's maxlength, never halving an emoji.
 *
 * @param {string} raw - The seed as the link has it
 * @returns {string} The seed the box can hold
 */
export function cleanSeed(raw) {
  const seed = raw.replace(/[\r\n]+/g, '');
  if (seed.length <= MAX_SEED) return seed;
  const end = /[\uD800-\uDBFF]/.test(seed[MAX_SEED - 1] ?? '') ? MAX_SEED - 1 : MAX_SEED;
  return seed.slice(0, end);
}

/**
 * Reads a link's hash into playground state. An option the groups don't offer falls back to
 * its default, so an old or edited link still opens.
 *
 * @param {string} hash - location.hash, with or without its '#'
 * @param {{ name: string, choices: [string, ...unknown[]][] }[]} groups - The option groups
 * @param {Record<string, string>} defaults - Each option's default, by name
 * @returns {{ seed: string | null, options: Record<string, string> }} The seed (null when the link has none) and options
 */
export function parseHash(hash, groups, defaults) {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const raw = params.get('seed');
  const options = {};
  for (const [k, fallback] of Object.entries(defaults)) {
    const v = params.get(k);
    const known = groups.some((g) => g.name === k && g.choices.some(([value]) => value === v));
    options[k] = known ? v : fallback;
  }
  return { seed: raw === null ? null : cleanSeed(raw), options };
}

/**
 * Writes playground state as a hash: the seed, then only the options off their defaults.
 *
 * @param {{ seed: string } & Record<string, string>} state - The seed and options
 * @param {Record<string, string>} [defaults] - Each option's default, by name
 * @returns {string} The hash, without its '#'
 */
export function toHash(state, defaults = {}) {
  const hash = new URLSearchParams({ seed: state.seed });
  for (const [k, fallback] of Object.entries(defaults)) if (state[k] !== fallback) hash.set(k, state[k]);
  return hash.toString();
}

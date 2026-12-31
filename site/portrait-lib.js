// Each style's portrait entry point, loaded on first use: portraits are heavy, so no page loads
// them up front. Spelled out, not built from the name, so the site build can bundle each one.
const LOADERS = {
  botling: () => import('/lib/styles/botling/portrait/index.js'),
  snoot: () => import('/lib/styles/snoot/portrait/index.js'),
  noggin: () => import('/lib/styles/noggin/portrait/index.js'),
  beastie: () => import('/lib/styles/beastie/portrait/index.js'),
  sprite: () => import('/lib/styles/sprite/portrait/index.js'),
};

/**
 * Loads one style's portrait module.
 * @param {string} name - The style's name, such as snoot
 * @returns {Promise<{ portrait: (seed: string, options?: object) => string, portraitDataUri: (seed: string, options?: object) => string }>} The module, or a rejection for an unknown style
 */
export function portraitLib(name) {
  const load = LOADERS[name];
  return load ? load() : Promise.reject(new Error(`no portrait for ${name}`));
}

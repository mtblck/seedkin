import { describe, expect, it } from 'vitest';
import { API_STYLES, avatarResponse } from '../server/avatar.js';
import { imageUrl, options, type PlaygroundState } from '../site/snippet.js';

const auto = { shape: 'auto', palette: 'auto', grid: 'auto' };

/** What the API serves for a URL, fetched as the browser would from its path. */
const served = (url: string): string | null => avatarResponse('GET', url.replace('https://seedkin.dev', '')).body;

describe('playground image URL', () => {
  it('leaves out options on auto', () => {
    expect(imageUrl({ seed: 'jolly-sprocket-65', ...auto })).toBe(
      'https://seedkin.dev/api/2.x/botling/svg?seed=jolly-sprocket-65',
    );
  });

  it('escapes the seed and names a holiday palette', () => {
    const url = imageUrl({ seed: "Sam & Jo's #1?", ...auto, palette: 'halloween', grid: 'off' }, 'snoot');
    expect(url).toBe(
      "https://seedkin.dev/api/2.x/snoot/svg?seed=Sam%20%26%20Jo's%20%231%3F&palette=halloween&grid=false",
    );
  });

  const states: Omit<PlaygroundState, 'seed'>[] = [
    auto,
    { ...auto, shape: 'diamond', look: 'sticker', frame: 'circle', palette: '3', grid: 'on', motion: 'on' },
    { ...auto, palette: 'christmas', look: 'inked', grid: 'off' },
    { ...auto, skin: '2', element: 'water' },
  ];
  for (const [name, style] of Object.entries(API_STYLES)) {
    it(`draws the ${name} on screen`, () => {
      for (const [i, s] of states.entries()) {
        // Only the style's own options apply to it, as in its playground.
        const state = { seed: ['a b&c', 'a+b%😀', '=&=', ' x '][i] ?? 'x', ...s } as PlaygroundState;
        if (name !== 'noggin') delete state.skin;
        if (name !== 'sprite') delete state.element;
        const want = style.draw(state.seed, options(state, {}, style.holidays as never));
        expect(served(imageUrl(state, name))).toBe(want);
      }
    });
  }
});

// Draws the landing page's portraits off the main thread: a Sprite's animated portrait takes
// up to 200ms on a slow phone, long enough to hold up a key press. Takes { name, seed, animate }
// and answers with { uri } or, when the style's module fails to load, { failed: true }.

import { drawPortrait } from '/portrait-lib.js';

self.addEventListener('message', async ({ data: { name, seed, animate } }) => {
  try {
    self.postMessage({ uri: await drawPortrait(name, seed, animate) });
  } catch {
    self.postMessage({ failed: true });
  }
});

// Draws the landing page's portraits off the main thread: a Sprite's animated portrait takes
// up to 200ms on a slow phone, long enough to hold up a key press. Takes { name, seed, animate }
// and answers with { uri } or, when the style's module fails to load, { failed: true }.

import { portraitLib } from '/portrait-lib.js';

self.addEventListener('message', async ({ data: { name, seed, animate } }) => {
  try {
    const { portraitDataUri } = await portraitLib(name);
    self.postMessage({ uri: portraitDataUri(seed, { size: 192, animate, title: null }) });
  } catch {
    self.postMessage({ failed: true });
  }
});

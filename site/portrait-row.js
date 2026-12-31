// The home page's portraits of the seed. A portrait takes 5 to 25ms to draw, several times that
// on a slow phone, so they're drawn in a worker where the browser starts one: on-screen ones
// first, then the rest. Without one they're drawn here, one per task with a yield between so a
// key pressed meanwhile isn't kept waiting, and only those on screen (or about to be).

import { drawPortrait } from '/portrait-lib.js';
import { portraitQueue } from '/portrait-queue.js';

const nextTask = () =>
  globalThis.scheduler?.yield ? globalThis.scheduler.yield() : new Promise((go) => setTimeout(go, 0));

/**
 * Starts the worker, if it can, and answers with a draw function that uses it, or draws here
 * once the worker has failed. It's asked for one portrait at a time.
 */
function drawer(src) {
  let worker;
  let pending; // The portrait the worker is drawing: { name, seed, animate, resolve, reject }.
  try {
    if (src) worker = new Worker(src, { type: 'module' });
  } catch {
    /* no module workers: draw here */
  }
  worker?.addEventListener('message', ({ data }) => {
    const asked = pending;
    pending = undefined;
    if (data.uri) asked?.resolve(data.uri);
    else asked?.reject(new Error(`no ${asked?.name} portrait`));
  });
  // A worker that fails to load, or breaks, hands its portrait and the rest to this page.
  worker?.addEventListener('error', (e) => {
    e.preventDefault();
    worker?.terminate();
    worker = undefined;
    const asked = pending;
    pending = undefined;
    if (asked) drawPortrait(asked.name, asked.seed, asked.animate).then(asked.resolve, asked.reject);
  });
  return {
    draw: (name, seed, animate) =>
      worker
        ? new Promise((resolve, reject) => {
            pending = { name, seed, animate, resolve, reject };
            worker.postMessage({ name, seed, animate });
          })
        : drawPortrait(name, seed, animate),
    inWorker: () => worker !== undefined,
  };
}

/**
 * Draws the row's images (img[data-portrait]) for each seed asked for.
 * @param {HTMLImageElement[]} imgs - The images
 * @param {string | undefined} workerSrc - The worker's script, from the row's data-worker
 * @returns {{ paint: (seed: string, animate: boolean) => void }} Asks for a seed
 */
export function portraitRow(imgs, workerSrc) {
  const { draw, inWorker } = drawer(workerSrc);
  const queue = portraitQueue({ imgs, draw, nextTask, everywhere: inWorker });
  const watch = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) queue.see(target, isIntersecting);
    },
    { rootMargin: '100px' },
  );
  for (const img of imgs) watch.observe(img);
  return { paint: (seed, animate) => void queue.paint(seed, animate) };
}

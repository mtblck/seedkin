// The home page's portrait row, without the DOM: which portrait to draw next, one at a time,
// and what to do with the answer. site/portrait-row.js gives it a worker and an
// IntersectionObserver; test/site.test.ts gives it fakes.

const title = (name) => `${name[0].toUpperCase()}${name.slice(1)}`;
const label = (name, stale) =>
  stale ? `The ${title(name)} portrait, being redrawn` : `The ${title(name)} for this seed as a portrait`;

/**
 * Draws a row of portrait images, one at a time, so each seed typed replaces the last.
 * Images on screen come first; the rest follow only when `everywhere()` says so. A drawing
 * that comes back after a newer seed or Animate setting was asked for is thrown away.
 * @param {object} options
 * @param {{ dataset: { portrait: string }, src: string, alt: string, closest: (s: string) => { remove: () => void } | null }[]} options.imgs -
 *   The images, each naming its style in data-portrait; one whose style fails is removed with its <li>
 * @param {(name: string, seed: string, animate: boolean) => Promise<string>} options.draw - Draws one, as a data URI
 * @param {() => Promise<void>} options.nextTask - Waits for the next task, between drawings
 * @param {() => boolean} options.everywhere - Whether images off screen are drawn too, after the rest
 * @returns {{ paint: (seed: string, animate: boolean) => Promise<void>, see: (img: object, visible: boolean) => Promise<void> }}
 *   paint asks for a seed, see says an image came on or went off screen; both settle when the row is drawn
 */
export function portraitQueue({ imgs, draw, nextTask, everywhere }) {
  const onScreen = new Set();
  const shown = new WeakMap();
  let wanted;
  let running;
  const key = () => (wanted === undefined ? undefined : `${wanted.animate}:${wanted.seed}`);
  const stale = (img) => shown.get(img) !== key();
  const next = () =>
    imgs.find((img) => onScreen.has(img) && stale(img)) ?? (everywhere() ? imgs.find(stale) : undefined);

  async function drain() {
    for (let img = next(); img && wanted !== undefined; img = next()) {
      const asked = key();
      const { seed, animate } = wanted;
      const name = img.dataset.portrait;
      try {
        const uri = await draw(name, seed, animate);
        // A newer seed came while this one drew: the next pass draws that instead.
        if (key() === asked) {
          img.src = uri;
          img.alt = label(name, false);
          shown.set(img, asked);
        }
      } catch {
        // A module that fails to load leaves no broken image behind.
        imgs.splice(imgs.indexOf(img), 1);
        img.closest('li')?.remove();
      }
      await nextTask();
    }
  }
  const run = () => {
    running ??= drain().finally(() => {
      running = undefined;
      // Asked for again between the last pass and here.
      if (wanted !== undefined && next()) return run();
    });
    return running;
  };

  return {
    paint(seed, animate) {
      wanted = { seed, animate };
      // Until it's redrawn, a portrait of an earlier seed or setting doesn't claim to be this one.
      for (const img of imgs) if (img.alt) img.alt = label(img.dataset.portrait, stale(img));
      return run();
    },
    see(img, visible) {
      onScreen[visible ? 'add' : 'delete'](img);
      return run();
    },
  };
}

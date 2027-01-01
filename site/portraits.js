// The Portraits docs page: draws the demo row, one animated portrait per style, with the
// package's own portrait entry points from /lib. Images, not inline SVG, so the CSP holds.
import { drawPortrait } from '/portrait-lib.js';

const STYLES = ['botling', 'snoot', 'noggin', 'beastie', 'sprite'];
const demo = document.querySelector('.portrait-demo');
if (demo) {
  const seed = demo.dataset.seed ?? 'jolly-sprocket-65';
  const animate = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  for (const name of STYLES) {
    const img = demo.querySelector(`img[data-style="${name}"]`);
    drawPortrait(name, seed, animate)
      .then((uri) => {
        if (img) img.src = uri;
      })
      // A module that fails to load leaves no broken image behind.
      .catch(() => img?.remove());
  }
}

// The playground's portrait card: the seed drawn as a portrait, with its code and downloads.
// The style's portrait code loads on first draw, a moment after the page, and the card stays
// hidden if it can't load. Drawn as an image, since the CSP blocks the <style> inside an
// inlined SVG.
import { highlight } from '/highlight.js';
import { portraitLib } from '/portrait-lib.js';
import { copyText, downloadButtons, imageFile, sayer } from '/save.js';
import { portraitOptions, portraitSnippet } from '/snippet.js';

const $ = (id) => document.getElementById(id);

/**
 * Starts the portrait card for a style.
 *
 * @param {string} name - The style's name, such as snoot
 * @param {() => { seed: string, palette: string, motion?: string, element?: string, skin?: string }} state - The playground's current state
 * @returns {() => void} Redraws the card, a moment after the last call, as a portrait can take 100ms
 */
export function portraitPlay(name, state) {
  const card = $('portrait');
  if (!card) return () => {};
  let lib;
  const load = () => (lib ??= portraitLib(name));
  const say = sayer($('portrait-status'));
  let timer;
  let drawn;

  function redraw() {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      const s = state();
      const code = portraitSnippet(s, name);
      // Only what the snippet shows (seed, palette, holiday, motion, element, skin) reaches the portrait.
      if (code === drawn) return;
      try {
        const { portraitDataUri } = await load();
        $('portrait-img').src = portraitDataUri(s.seed, portraitOptions(s, { size: 256, title: null }));
        $('portrait-img').alt = `The ${name} for "${s.seed}" as a portrait`;
        $('portrait-code').innerHTML = highlight(code, 'js');
        drawn = code;
        card.hidden = false;
      } catch {
        card.hidden = true;
      }
    }, 200);
  }

  $('copy-portrait').addEventListener('click', () => copyText(say, portraitSnippet(state(), name), 'Code'));
  // The SVG as drawn; a PNG is the still portrait at 512px.
  downloadButtons($('portrait-downloads'), say, (format) => {
    // Copied now: the seed can change while the PNG is being made.
    const s = { ...state() };
    const label = format.toUpperCase();
    return {
      file: `${name}-portrait-${s.seed.slice(0, 40) || name}.${format}`,
      label,
      fail: `Couldn't make the ${label}`,
      make: async () => {
        const { portrait } = await load();
        return imageFile((extra, over) => portrait(s.seed, { ...portraitOptions(s, extra), ...over }), format);
      },
    };
  });
  return redraw;
}

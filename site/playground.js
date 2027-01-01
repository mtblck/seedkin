// The playground every style page shares: the avatar, its sizes, code and downloads in one
// column, and the options beside it. A style page passes its functions and option groups
// (site/botling.js, site/snoot.js). State lives in the URL hash, which never reaches the
// server or analytics: seeds stay in the browser.
import { parseHash, toHash } from '/hash.js';
import { highlight } from '/highlight.js';
import { mountPanel } from '/options-panel.js';
import { pickAcross } from '/pick.js';
import { portraitPlay } from '/portrait-play.js';
import { copyText, downloadButtons, imageFile, sayer } from '/save.js';
import { imageUrl, options as optionsFor, snippet as snippetFor } from '/snippet.js';

const $ = (id) => document.getElementById(id);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

/**
 * Starts the playground.
 *
 * @param {object} style - The style's name (its function's name), noun ('robot'), draw and
 *   dataUri functions, randomSeed, holidays (HOLIDAY_PALETTES or {}), describe(seed, options)
 *   for screen readers, swatch(palette) giving its four colours, and groups: option groups
 *   as { name, legend, choices: [[value, label, swatch?]] }, the first choice the default; a
 *   swatch is a palette or an array of colours. A style's own groups start with 'auto', which
 *   snippet.js leaves out of the code.
 *   Two groups may share a name (everyday and holiday palettes): picking in one clears the other.
 *   A group with many choices can add sections ([{ label, values }]), othersLabel and
 *   featured(seed, options) giving the values to name for this avatar; the rest fold away as tiles.
 *   A group with button: true (Motion) isn't drawn in the panel: a button stands for it.
 */
export function playground(style) {
  const { name, noun, draw: drawStyle, dataUri, randomSeed, holidays = {}, groups } = style;
  const DEFAULTS = {};
  for (const g of groups) DEFAULTS[g.name] ??= g.choices[0][0];
  const state = { seed: '', ...DEFAULTS };
  const options = (extra) => optionsFor(state, extra, holidays);
  const snippet = () => snippetFor(state, name);
  const say = sayer($('status'));
  const portrait = portraitPlay(name, () => state);

  // Safari throttles history calls (about 100 per 30s), so typing updates the hash in a debounce.
  let hashTimer;
  function saveHash() {
    clearTimeout(hashTimer);
    hashTimer = setTimeout(() => {
      try {
        history.replaceState(null, '', `#${toHash(state, DEFAULTS)}`);
      } catch {
        /* throttled or blocked: the avatar still draws, only the link lags */
      }
    }, 300);
  }

  /**
   * The avatar at a size. An animated one goes in an <img>: the CSP's style-src 'self'
   * would block the <style> inside an inlined SVG, but an image is its own document.
   */
  function avatar(size) {
    const opts = options({ size, title: null });
    if (!opts.animate) return drawStyle(state.seed, opts);
    return `<img src="${dataUri(state.seed, opts)}" alt="" width="${size}" height="${size}">`;
  }

  function draw() {
    $('big').innerHTML = avatar(240);
    $('big').setAttribute('aria-label', style.describe(state.seed, options()));
    $('sizes').innerHTML = [96, 48, 32, 24].map((size) => `<li>${avatar(size)}<span>${size}px</span></li>`).join('');
    $('code').innerHTML = highlight(snippet(), 'js');
    portrait();
    arrange();
    $('animate').setAttribute('aria-pressed', String(state.motion === 'on'));
    for (const input of document.querySelectorAll('.choices input')) input.checked = state[input.name] === input.value;
    for (const link of document.querySelectorAll('[data-to]')) {
      link.href = `/styles/${link.dataset.to}/#${toHash({ seed: state.seed })}`;
    }
    saveHash();
  }

  // The option groups, as radio buttons styled as segments or swatches (site/options-panel.js).
  const arrangePanel = mountPanel(groups, style.swatch);
  const arrange = () =>
    arrangePanel(
      (key) => state[key],
      (g) => g.featured(state.seed, options()),
    );
  const pick = (e) => {
    state[e.target.name] = e.target.value;
    draw();
    gallery();
  };
  $('options').addEventListener('change', pick);
  $('colours').addEventListener('change', pick);
  $('reset').addEventListener('click', () => {
    // Motion is the Animate button, not an option in the panel, so Reset leaves it be.
    for (const g of groups) if (!g.button) state[g.name] = DEFAULTS[g.name];
    draw();
    gallery();
    say('Options reset to what the seed picks');
  });

  const copy = (text, what, noun) => copyText(say, text, what, noun);

  // More seeds, drawn with the options on screen, so a change shows on many avatars at once.
  // Redrawn when an option changes, not on every keystroke in the seed box.
  let seeds = [];
  const shuffle = () => (seeds = Array.from({ length: 24 }, () => randomSeed()));
  function gallery() {
    $('gallery').innerHTML = seeds
      .map(
        (s) =>
          `<li><button type="button" data-seed="${s}" aria-label="Try ${s}"><img src="${dataUri(s, options({ size: 64, title: null }))}" alt="" width="64" height="64"></button></li>`,
      )
      .join('');
  }

  $('seed').addEventListener('input', (e) => {
    state.seed = e.target.value;
    draw();
  });
  $('seed-form').addEventListener('submit', (e) => e.preventDefault());
  // A new seed, cells and palette (everyday or holiday). Look, frame, grid and motion stay as they are.
  $('random').addEventListener('click', () => {
    state.seed = $('seed').value = randomSeed();
    for (const key of ['shape', 'palette']) {
      // Everyday and holiday groups keep their shares; Sprite's narrows to the form's nine.
      const pool = groups
        .filter((g) => g.name === key)
        .map((g) => {
          const all = g.choices.map(([v]) => v).filter((v) => v !== 'auto');
          return { all, from: g.featured ? g.featured(state.seed, options()) : all };
        });
      const value = pickAcross(pool);
      if (value) state[key] = value;
    }
    draw();
    gallery();
  });
  // The Animate button beside Random is the Motion option (a group with button: true).
  $('animate').addEventListener('click', () => {
    state.motion = state.motion === 'on' ? 'off' : 'on';
    draw();
    gallery();
  });
  $('shuffle').addEventListener('click', () => {
    shuffle();
    gallery();
    say('New seeds, with the same options');
  });
  $('gallery').addEventListener('click', (e) => {
    const button = e.target.closest('button[data-seed]');
    if (!button) return;
    state.seed = $('seed').value = button.dataset.seed;
    draw();
    // Move focus with the view, so keyboard and screen-reader users land on the new avatar too.
    $('seed').focus({ preventScroll: true });
    $('seed').scrollIntoView({ behavior: reducedMotion.matches ? 'auto' : 'smooth', block: 'center' });
    say(`Showing ${button.dataset.seed}`);
  });
  $('copy-code').addEventListener('click', () => copy(snippet(), 'Code'));
  $('copy-svg').addEventListener('click', () => copy(drawStyle(state.seed, options()), 'SVG', 'SVG'));
  // The API needs a seed (ADR 0017), so an empty box gets a hint rather than a URL that fails.
  $('copy-url').addEventListener('click', () =>
    state.seed ? copy(imageUrl(state, name), 'Image URL', 'image URL') : say('Type a seed to get its image URL'),
  );

  downloadButtons($('downloads'), say, (format) => {
    const label =
      format === 'gif' && state.motion === 'on' ? 'Animated GIF' : format === 'jpeg' ? 'JPG' : format.toUpperCase();
    // Named and drawn now: the seed can change while a GIF is being made.
    const file = `${name}-${state.seed.slice(0, 40) || noun}.${format === 'jpeg' ? 'jpg' : format}`;
    const blob = imageFile((extra, over) => drawStyle(state.seed, { ...options(extra), ...over }), format);
    return {
      file,
      label,
      making: format === 'svg' ? '' : `Making the ${label}…`,
      fail: `Couldn't make the ${label}; try the SVG instead`,
      make: () => blob,
    };
  });

  /** Loads the state from the URL hash: on load, and when a shared link is opened in this tab. */
  function readHash() {
    const { seed, options: chosen } = parseHash(location.hash, groups, DEFAULTS);
    Object.assign(state, chosen, { seed: seed ?? randomSeed() });
    $('seed').value = state.seed;
    draw();
    gallery();
  }
  // replaceState doesn't fire hashchange, so this only runs for real navigations.
  window.addEventListener('hashchange', readHash);
  shuffle();
  readHash();
}

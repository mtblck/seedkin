// The family pages: the landing page's seed box, which grows one seed in every style and as
// portraits, and the style strips on /styles/. Packaged styles come from the package build
// (/lib); the lab ones from lab/preview.ts, imported as /preview.js. Seeds stay in the URL hash.

import { parseHash, toHash } from '/hash.js';
import { beastie, beastieDataUri } from '/lib/styles/beastie/index.js';
import { botling, botlingDataUri, randomSeed } from '/lib/styles/botling/index.js';
import { noggin, nogginDataUri } from '/lib/styles/noggin/index.js';
import { snoot, snootDataUri } from '/lib/styles/snoot/index.js';
import { sprite, spriteDataUri } from '/lib/styles/sprite/index.js';
import { portraitLib } from '/portrait-lib.js';
import { PREVIEWS } from '/preview.js';

// The landing page's Animate button, on by default (its aria-pressed in the HTML) unless the
// visitor asks for reduced motion. It moves the seed box's row only; fixed-seed avatars and the
// /styles/ strips stay still. An animated avatar goes in an <img>, because the CSP's style-src
// 'self' would block the <style> inside an inlined SVG. The SVG also holds still for reduced
// motion, but not every browser passes that preference into an <img>, so the default checks too.
let animate = false;
// Its Sticker button, off by default, draws the row with square cells and the sticker look,
// and the kin's links carry that to the playground. Lab previews have neither option.
let sticker = false;
const STICKER = { shape: 'square', look: 'sticker' };
/** Draws a style still, inline, or animated, as an image, as a sticker when that's on. */
const drawer = (draw, dataUri) => (seed, size, frame) => {
  const opts = { size, frame, ...(sticker && STICKER), title: null };
  return animate
    ? `<img src="${dataUri(seed, { ...opts, animate: true })}" alt="" width="${size}" height="${size}">`
    : draw(seed, opts);
};
const DRAW = {
  botling: drawer(botling, botlingDataUri),
  snoot: drawer(snoot, snootDataUri),
  noggin: drawer(noggin, nogginDataUri),
  beastie: drawer(beastie, beastieDataUri),
  sprite: drawer(sprite, spriteDataUri),
  ...Object.fromEntries(
    PREVIEWS.map((p) => [p.name.toLowerCase(), (seed, size, frame) => p.render(seed, size, frame, animate)]),
  ),
};
const $ = (id) => document.getElementById(id);

/**
 * Draws [data-avatar] elements: those with a data-seed of their own (drawn once, on load),
 * or by default those without, with this seed. An element can also set its size and frame
 * with data-size and data-frame.
 */
function grow(seed, selector = '[data-avatar]:not([data-seed])') {
  for (const el of document.querySelectorAll(selector)) {
    const { avatar, frame } = el.dataset;
    const size = Number(el.dataset.size) || (el.dataset.seed ? 96 : 128);
    el.innerHTML = DRAW[avatar](el.dataset.seed ?? seed, size, frame);
    // Decorative: the style's name is next to it.
    el.firstElementChild?.setAttribute('aria-hidden', 'true');
  }
  for (const link of document.querySelectorAll('[data-to]')) {
    link.href = `/styles/${link.dataset.to}/#${new URLSearchParams({ seed, ...(sticker && STICKER) })}`;
  }
}

// The landing page's portraits of the seed. A portrait takes 5 to 25ms to draw, several times
// that on a slow phone, so typing redraws them in a debounce, in a worker where the browser
// starts one, and else here, one portrait per task with a yield between, so a key pressed
// meanwhile isn't kept waiting. Only portraits on screen are drawn, the rest when they scroll
// into view, and a newer seed takes over from an older one between portraits.
const portraits = [...document.querySelectorAll('img[data-portrait]')];
const PORTRAIT = {};
const onScreen = new Set();
const shown = new WeakMap();
let wanted;
let painting = false;
let portraitTimer;
const want = () => (wanted === undefined ? undefined : `${animate}:${wanted}`);
const nextTask = () =>
  globalThis.scheduler?.yield ? globalThis.scheduler.yield() : new Promise((go) => setTimeout(go, 0));
let worker;
let pending; // The portrait the worker is drawing: { name, seed, resolve, reject }.
try {
  const src = document.querySelector('[data-worker]')?.dataset.worker;
  if (src && portraits.length) worker = new Worker(src, { type: 'module' });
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
  if (asked) drawHere(asked.name, asked.seed).then(asked.resolve, asked.reject);
});

/** Draws one portrait here, loading its style's portrait code on first use. */
async function drawHere(name, seed) {
  PORTRAIT[name] ??= portraitLib(name);
  const { portraitDataUri } = await PORTRAIT[name];
  return portraitDataUri(seed, { size: 192, animate, title: null });
}

/** Draws one portrait in the worker, or here when there's none. One is asked for at a time. */
function draw(name, seed) {
  if (!worker) return drawHere(name, seed);
  return new Promise((resolve, reject) => {
    pending = { name, seed, resolve, reject };
    worker.postMessage({ name, seed, animate });
  });
}

/** Draws the on-screen portraits that don't show the wanted seed yet, one at a time. */
async function drain() {
  if (painting) return;
  painting = true;
  try {
    for (;;) {
      const img = portraits.find((i) => onScreen.has(i) && shown.get(i) !== want());
      if (!img || want() === undefined) return;
      const name = img.dataset.portrait;
      const key = want();
      try {
        const uri = await draw(name, wanted);
        // A newer seed came while this one drew: draw that instead.
        if (want() !== key) continue;
        img.src = uri;
        img.alt = `The ${name[0].toUpperCase()}${name.slice(1)} for this seed as a portrait`;
        shown.set(img, key);
      } catch {
        // A module that fails to load leaves no broken image behind.
        portraits.splice(portraits.indexOf(img), 1);
        img.closest('li')?.remove();
      }
      await nextTask();
    }
  } finally {
    painting = false;
  }
}
function paint(seed) {
  clearTimeout(portraitTimer);
  portraitTimer = setTimeout(() => {
    wanted = seed;
    drain();
  }, 250);
}
if (portraits.length) {
  const watch = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) onScreen[isIntersecting ? 'add' : 'delete'](target);
      drain();
    },
    { rootMargin: '100px' },
  );
  for (const img of portraits) watch.observe(img);
}

/** Grows the seed box's row, and its portraits. */
function update(seed) {
  grow(seed);
  if (portraits.length) paint(seed);
}

// Safari throttles history calls, so typing updates the hash in a debounce.
let hashTimer;
function saveHash(seed) {
  clearTimeout(hashTimer);
  hashTimer = setTimeout(() => {
    try {
      history.replaceState(null, '', `#${toHash({ seed })}`);
    } catch {
      /* throttled or blocked: only the link lags */
    }
  }, 300);
}

grow('', '[data-avatar][data-seed]');
if (matchMedia('(prefers-reduced-motion: reduce)').matches) $('animate')?.setAttribute('aria-pressed', 'false');
animate = $('animate')?.getAttribute('aria-pressed') === 'true';
const input = $('seed');
if (input) {
  const readHash = () => {
    input.value = parseHash(location.hash, [], {}).seed ?? randomSeed();
    update(input.value);
  };
  input.addEventListener('input', () => {
    update(input.value);
    saveHash(input.value);
  });
  $('seed-form').addEventListener('submit', (e) => e.preventDefault());
  $('random').addEventListener('click', () => {
    input.value = randomSeed();
    update(input.value);
    saveHash(input.value);
  });
  $('sticker')?.addEventListener('click', (e) => {
    sticker = !sticker;
    e.currentTarget.setAttribute('aria-pressed', String(sticker));
    grow(input.value);
  });
  $('animate')?.addEventListener('click', (e) => {
    animate = !animate;
    e.currentTarget.setAttribute('aria-pressed', String(animate));
    update(input.value);
  });
  window.addEventListener('hashchange', readHash);
  readHash();
}

for (const strip of document.querySelectorAll('[data-strip]')) {
  const draw = DRAW[strip.dataset.strip];
  strip.innerHTML = Array.from({ length: 8 }, () => `<li>${draw(randomSeed(), 64)}</li>`).join('');
}

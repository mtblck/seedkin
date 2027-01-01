// The playground's option panels: each option group as radio buttons styled as segments or
// swatches, with the palette groups in a Colours card of their own. sharedGroups gives every
// style's common groups. The markup is built by
// pure functions (tested in test/options-panel.test.ts); mountPanel puts it on the page and
// returns arrange(), which moves a sectioned group's choices as the avatar changes.

const title = (s) => s[0].toUpperCase() + s.slice(1).replaceAll('-', ' ');

/**
 * The option groups every style has: cells, look, frame and background grid.
 *
 * @param {{ SHAPES: readonly string[], FRAMES: readonly string[], LOOKS: readonly string[] }} style - The style's exports
 * @returns {{ cells: object, look: object, frame: object, grid: object }} Groups for playground()
 */
export function sharedGroups({ SHAPES, FRAMES, LOOKS }) {
  return {
    cells: { name: 'shape', legend: 'Cells', choices: [['auto', 'Seed picks'], ...SHAPES.map((s) => [s, title(s)])] },
    look: { name: 'look', legend: 'Look', choices: LOOKS.map((l) => [l, title(l)]) },
    frame: { name: 'frame', legend: 'Frame', choices: FRAMES.map((f) => [f, title(f)]) },
    grid: {
      name: 'grid',
      legend: 'Background grid',
      choices: [
        ['auto', 'Auto'],
        ['on', 'On'],
        ['off', 'Off'],
      ],
    },
    // Motion is the Animate button beside Random rather than a row in the options panel.
    motion: {
      name: 'motion',
      legend: 'Motion',
      button: true,
      choices: [
        ['off', 'Still'],
        ['on', 'Animated'],
      ],
    },
  };
}

/**
 * A choice's swatch: a list of colours, such as a skin tone, or a palette through `swatchOf`.
 * The colours go in later through the CSSOM (see mountPanel), which the CSP allows.
 *
 * @param {string[] | object} p - Colours, or a palette
 * @param {(palette: object) => string[]} swatchOf - The style's four colours for a palette
 * @returns {string} HTML
 */
const swatch = (p, swatchOf) =>
  `<i class="sw" aria-hidden="true">${(Array.isArray(p) ? p : swatchOf(p)).map((c) => `<b data-c="${c}"></b>`).join('')}</i>`;

const choice = (i, g, [value, label, p], swatchOf) => {
  const id = `opt-${i}-${value}`;
  return `<input type="radio" name="${g.name}" id="${id}" value="${value}"><label for="${id}">${p ? swatch(p, swatchOf) : ''}<span>${label}</span></label>`;
};

// A group with sections (Sprite's 81 palettes) names a few choices and folds the rest
// away as small tiles, one row per section; arrange() moves each choice to where it belongs.
function sectioned(i, g, swatchOf) {
  const [first, ...rest] = g.choices;
  const sections = g.sections
    .map((s) => {
      const tiles = rest
        .filter(([v]) => s.values.includes(v))
        .map((c) => choice(i, g, c, swatchOf))
        .join('');
      return `<div class="section"><p class="sub">${s.label}</p><div class="choices swatches tiles">${tiles}</div></div>`;
    })
    .join('');
  return `<div class="choices swatches" data-featured>${choice(i, g, first, swatchOf)}</div><details class="others"><summary>${g.othersLabel} <span data-count></span></summary>${sections}</details>`;
}

/** The palette groups get the Colours card; the rest go in the options panel. */
const inCard = (g) => g.name === 'palette';
const picked = (g, i) => (g.sections ? `<span class="picked" id="picked-${i}" aria-hidden="true"></span>` : '');

/**
 * The option panels' markup. The card is titled by its first group, whose legend still names
 * the fieldset for screen readers. Groups with button: true (Motion) have a button instead.
 *
 * @param {{ name: string, legend: string, choices: any[][], sections?: object[], othersLabel?: string, button?: boolean }[]} groups - The style's option groups
 * @param {(palette: object) => string[]} swatchOf - The style's four colours for a palette
 * @returns {{ options: string, card: { heading: string, body: string } | null }} HTML for each panel
 */
export function panelHtml(groups, swatchOf) {
  const cardGroups = groups.filter(inCard);
  const fieldset = (g, i) => {
    const kind = g.choices.some(([, , p]) => p) ? 'swatches' : 'segments';
    const body = g.sections
      ? sectioned(i, g, swatchOf)
      : `<div class="choices ${kind}">${g.choices.map((c) => choice(i, g, c, swatchOf)).join('')}</div>`;
    const legend =
      g === cardGroups[0]
        ? `<legend class="sr-only">${g.legend}</legend>`
        : `<legend>${g.legend}${picked(g, i)}</legend>`;
    return `<fieldset class="group" data-group="${i}">${legend}${body}</fieldset>`;
  };
  const html = (want) => groups.map((g, i) => (!g.button && inCard(g) === want ? fieldset(g, i) : '')).join('');
  if (!cardGroups.length) return { options: html(false), card: null };
  const first = cardGroups[0];
  return {
    options: html(false),
    card: { heading: `${first.legend}${picked(first, groups.indexOf(first))}`, body: html(true) },
  };
}

/**
 * Puts the panels on the page and paints the swatches.
 *
 * @param {object[]} groups - The style's option groups, as for panelHtml
 * @param {(palette: object) => string[]} swatchOf - The style's four colours for a palette
 * @returns {(value: (name: string) => string, featured: (g: object) => string[]) => void} arrange(value, featured):
 *   moves the choices a sectioned group names for this avatar out of the fold, and the rest back
 */
export function mountPanel(groups, swatchOf) {
  const $ = (id) => document.getElementById(id);
  const { options, card } = panelHtml(groups, swatchOf);
  $('options').insertAdjacentHTML('beforeend', options);
  if (card) {
    $('colours-h').innerHTML = card.heading;
    $('colours').insertAdjacentHTML('beforeend', card.body);
    $('colours').hidden = false;
  }
  for (const b of document.querySelectorAll('.sw b')) b.style.background = b.dataset.c;
  // Each sectioned group's choices, with the tile row each one goes back to.
  const placed = groups.flatMap((g, i) => {
    if (!g.sections) return [];
    const set = document.querySelector(`[data-group="${i}"]`);
    // A choice in no section isn't drawn, so it is left out rather than breaking the page.
    const items = g.choices.slice(1).flatMap(([value, label]) => {
      const input = set.querySelector(`input[value="${CSS.escape(value)}"]`);
      return input ? [{ value, label, input, tag: input.nextElementSibling, home: input.parentElement }] : [];
    });
    return [{ g, set, items, key: '', picked: $(`picked-${i}`) }];
  });
  return (value, featuredOf) => {
    for (const entry of placed) {
      const chosen = entry.items.find((it) => it.value === value(entry.g.name));
      entry.picked.textContent = chosen ? `: ${chosen.label}` : '';
      const featured = new Set(featuredOf(entry.g));
      const key = [...featured].join();
      if (key !== entry.key) {
        entry.key = key;
        const top = entry.set.querySelector('[data-featured]');
        // Appended in order, so each row keeps its order. A tile is named on hover; a chip shows its name.
        for (const it of entry.items) {
          const named = featured.has(it.value);
          (named ? top : it.home).append(it.input, it.tag);
          if (named) it.tag.removeAttribute('title');
          else it.tag.title = it.label;
        }
        for (const s of entry.set.querySelectorAll('.section')) s.hidden = !s.querySelector('input');
        entry.set.querySelector('[data-count]').textContent = `(${entry.items.length - featured.size})`;
      }
      // A new pick in the fold opens it, so it stays in view and Tab can reach the group; closing
      // the fold afterwards sticks until the pick changes.
      const outside = chosen && !featured.has(chosen.value) ? chosen.value : '';
      if (outside && outside !== entry.opened) entry.set.querySelector('.others').open = true;
      entry.opened = outside;
    }
  };
}

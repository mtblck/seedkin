// The styles the site shows, as data: scripts/styles.mjs builds each style's page parts from
// this, and reads the option types (shapes, looks, frames, elements) from the style's own exports.

/**
 * Every style in the order the site shows them. `label` names one avatar on the page
 * ('robot', 'Snoot'); `kind` is what it is ('robot', 'animal'); `moves` is what `animate` does; `parts` are the exported lists
 * the Details count, as [export, plural]; `options` are the style's own options for the table, a type of { union: 'LIST' } being the
 * values the style exports as LIST.
 */
export const STYLES = [
  {
    name: 'botling',
    title: 'Botling',
    status: 'stable',
    label: 'robot',
    kind: 'robot',
    moves: 'Hovers, blinks and talks; its top piece wobbles, its side pieces twitch and a scanline sweeps its screen.',
    defaultTitle: 'Robot avatar',
    parts: [
      ['HEADS', 'heads'],
      ['EYES', 'eyes'],
      ['MOUTHS', 'mouths'],
      ['TOPS', 'tops'],
      ['SIDES', 'side pieces'],
      ['ACCESSORIES', 'accessories'],
    ],
    palette:
      'Index into <code>PALETTES</code>, or a palette object: one of <code>HOLIDAY_PALETTES</code>, or your own.',
    details: [
      [
        'Before 2.0',
        'The <code>botling</code> package. Import from <code>seedkin/botling</code> instead: every seed draws the same robot.',
      ],
    ],
    options: [],
  },
  {
    name: 'snoot',
    title: 'Snoot',
    status: 'stable',
    label: 'Snoot',
    kind: 'animal',
    moves: 'Hovers, blinks and twitches its ears.',
    defaultTitle: 'Animal avatar',
    parts: [
      ['SPECIES', 'species'],
      ['EYES', 'eyes'],
      ['MARKINGS', 'markings'],
      ['EXTRAS', 'extras'],
    ],
    palette:
      "Index into Snoot's <code>PALETTES</code> (its coats), or a palette object: one of <code>HOLIDAY_PALETTES</code>, or your own.",
    options: [],
  },
  {
    name: 'noggin',
    title: 'Noggin',
    status: 'stable',
    label: 'Noggin',
    kind: 'person',
    moves: 'Hovers, blinks and talks.',
    defaultTitle: 'Person avatar',
    parts: [
      ['SKIN_TONES', 'skin tones'],
      ['HAIRS', 'hairstyles'],
      ['HAIR_COLOURS', 'hair colours'],
      ['EYES', 'eyes'],
      ['MOUTHS', 'mouths'],
      ['FACIAL', 'kinds of facial hair'],
      ['EYEWEAR', 'kinds of eyewear'],
      ['HEADWEAR', 'kinds of headwear and earrings'],
    ],
    palette:
      "Index into Noggin's <code>PALETTES</code> (its outfits); or a palette object laid over the seed's colours, such as an outfit from <code>HOLIDAY_PALETTES</code>, which keeps the seed's skin and hair.",
    options: [
      [
        'skin',
        '<code>number</code>',
        'picked by the seed',
        'Index into <code>SKIN_TONES</code>, lightest first. Hair and outfit move to colours that stand out from it.',
      ],
    ],
  },
  {
    name: 'beastie',
    title: 'Beastie',
    status: 'stable',
    label: 'Beastie',
    kind: 'monster',
    moves: 'Hovers, blinks and talks; horns and antennae wobble, arms and wings twitch.',
    defaultTitle: 'Monster avatar',
    parts: [
      ['BODIES', 'bodies'],
      ['EYES', 'eyes'],
      ['MOUTHS', 'mouths'],
      ['TOPS', 'tops'],
      ['SIDES', 'side pieces'],
    ],
    palette:
      "Index into Beastie's <code>PALETTES</code> (its hides), or a palette object: one of <code>HOLIDAY_PALETTES</code>, or your own.",
    options: [],
  },
  {
    name: 'sprite',
    title: 'Sprite',
    status: 'stable',
    label: 'Sprite',
    kind: 'sprite',
    moves:
      'Flips through four frames: flames sway, drops wobble, clouds hover, and embers, bubbles and stars drift around it.',
    smallMoves: 'animated, it moves the same way',
    defaultTitle: 'Sprite avatar',
    shapeDefault: "<code>'square'</code>",
    parts: [
      ['ELEMENTS', 'elements'],
      ['EYES', 'eyes'],
      ['MOUTHS', 'mouths'],
    ],
    palette:
      "Index into Sprite's <code>PALETTES</code>, or a palette object: one of <code>HOLIDAY_PALETTES</code>, or your own. The seed picks from its element's.",
    options: [
      [
        'element',
        { union: 'ELEMENTS' },
        'picked by the seed',
        'The element. The rest of the seed stays the same: its form, face and palette choice.',
      ],
    ],
  },
];

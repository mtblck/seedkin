import { describe, expect, it } from 'vitest';
import { type PanelGroup, panelHtml, sharedGroups } from '../site/options-panel.js';
import { FRAMES, LOOKS, SHAPES } from '../src/styles/botling/index.js';

const shared = sharedGroups({ SHAPES, FRAMES, LOOKS });
const swatchOf = (p: object) => Object.values(p as Record<string, string>);
const palette: PanelGroup = {
  name: 'palette',
  legend: 'Palette',
  choices: [
    ['auto', 'Seed picks'],
    ['0', 'Mint', { a: '#000', b: '#fff' }],
  ],
};

describe('playground option panels', () => {
  it('names every shape, look and frame the style exports', () => {
    expect(shared.cells.choices.map(([v]) => v)).toEqual(['auto', ...SHAPES]);
    expect(shared.look.choices.map(([v]) => v)).toEqual([...LOOKS]);
    expect(shared.frame.choices.map(([v, label]) => `${v}:${label}`)).toContain('squircle:Squircle');
    expect(shared.look.choices).toContainEqual(['soft-inked', 'Soft inked']);
  });

  it('draws groups as segments, with a radio per choice labelled for it', () => {
    const { options, card } = panelHtml([shared.cells, shared.grid], swatchOf);
    expect(card).toBeNull();
    expect(options).toContain(
      '<fieldset class="group" data-group="0"><legend>Cells</legend><div class="choices segments">',
    );
    expect(options).toContain(
      '<input type="radio" name="grid" id="opt-1-on" value="on"><label for="opt-1-on"><span>On</span></label>',
    );
  });

  it('leaves out button groups and puts palettes in the Colours card', () => {
    const { options, card } = panelHtml([shared.motion, shared.look, palette], swatchOf);
    expect(options).not.toContain('name="motion"');
    expect(options).not.toContain('name="palette"');
    expect(card?.heading).toBe('Palette');
    // The card's title names it, so its legend is for screen readers only.
    expect(card?.body).toContain('<legend class="sr-only">Palette</legend><div class="choices swatches">');
    expect(card?.body).toContain('<i class="sw" aria-hidden="true"><b data-c="#000"></b><b data-c="#fff"></b></i>');
  });

  it('puts everyday and holiday palettes in one card, titled by the first', () => {
    const holidays: PanelGroup = {
      name: 'palette',
      legend: 'Holidays',
      choices: [['halloween', 'Halloween', ['#f80']]],
    };
    const { options, card } = panelHtml([shared.look, palette, holidays], swatchOf);
    expect(options).not.toContain('Holidays');
    expect(card?.heading).toBe('Palette');
    expect(card?.body).toContain('<legend class="sr-only">Palette</legend>');
    expect(card?.body).toContain('<legend>Holidays</legend>');
    expect(card?.body.indexOf('Palette')).toBeLessThan(card?.body.indexOf('Holidays') ?? -1);
  });

  it('folds a sectioned group away, naming the pick in its heading', () => {
    const many: PanelGroup = {
      ...palette,
      choices: [...palette.choices, ['1', 'Rust', ['#a00']], ['2', 'Moss', ['#0a0']]],
      sections: [
        { label: 'Warm', values: ['1'] },
        { label: 'Cool', values: ['0', '2'] },
      ],
      othersLabel: 'More palettes',
    };
    const { card } = panelHtml([shared.look, many], swatchOf);
    expect(card?.heading).toBe('Palette<span class="picked" id="picked-1" aria-hidden="true"></span>');
    expect(card?.body).toContain('<summary>More palettes <span data-count></span></summary>');
    expect(card?.body).toMatch(/<p class="sub">Warm<\/p><div class="choices swatches tiles"><input [^>]+value="1">/);
    expect(card?.body).toMatch(/<div class="choices swatches" data-featured><input [^>]+value="auto">/);
  });
});

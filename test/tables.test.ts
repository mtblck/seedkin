import { describe, expect, it } from 'vitest';
import { labelCells } from '../scripts/tables.mjs';

describe('labelCells', () => {
  it('labels every cell after the first with its column heading', () => {
    const html =
      '<table><thead><tr><th>Option</th><th>Type</th><th>Default</th></tr></thead>' +
      '<tbody><tr><td><code>size</code></td><td><code>number</code></td><td>96</td></tr></tbody></table>';
    expect(labelCells(html)).toContain(
      '<tr><td><code>size</code></td><td data-label="Type"><code>number</code></td><td data-label="Default">96</td></tr>',
    );
  });

  it('follows row headings and colspan, and keeps a label already given', () => {
    const html =
      '<table><thead><tr><th><span class="sr-only">Feature</span></th><th>A</th><th>B</th><th>C</th><th>D</th></tr></thead>' +
      '<tbody><tr><th scope="row">API</th><td>Yes</td><td colspan="2" class="na">No</td><td>Maybe</td></tr>' +
      '<tr><th scope="row">Art</th><td data-label="Mine">MIT</td><td>x</td><td>y</td><td>z</td></tr></tbody></table>';
    const out = labelCells(html);
    expect(out).toContain(
      '<th scope="row">API</th><td data-label="A">Yes</td><td colspan="2" class="na" data-label="B">No</td><td data-label="D">Maybe</td>',
    );
    expect(out).toContain('<td data-label="Mine">MIT</td><td data-label="B">');
  });

  it('leaves tables without a head, and the rest of the page, alone', () => {
    const html = '<p>a</p><table><tbody><tr><td>1</td><td>2</td></tr></tbody></table>';
    expect(labelCells(html)).toBe(html);
  });

  it("escapes quotes in a heading, reads the head's last row, and keeps tables apart", () => {
    const one =
      '<table><thead><tr><th colspan="2">Group</th></tr><tr><th>Name</th><th>Say "hi" &amp; go</th></tr></thead>' +
      '<tbody><tr><td>a</td><td>b</td></tr></tbody></table>';
    const two =
      '<table><thead><tr><th>X</th><th>Y</th></tr></thead><tbody><tr><td>1</td><td>2</td></tr></tbody></table>';
    const out = labelCells(one + two);
    expect(out).toContain('<td data-label="Say &quot;hi&quot; &amp; go">b</td>');
    expect(out).toContain('<td data-label="Y">2</td>');
  });
});

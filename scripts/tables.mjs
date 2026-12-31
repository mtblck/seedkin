// Gives each table cell the name of its column, so a table can stack into one block per row
// on a phone and still say what each value is (pages.css shows it with attr(data-label)).

/**
 * Adds `data-label="<column heading>"` to every `<td>` after a row's first cell, in tables
 * with a `<thead>`. A cell that already has a `data-label` keeps it, and `colspan` is followed.
 *
 * @param {string} html - A page
 * @returns {string} The page with its table cells labelled
 */
export function labelCells(html) {
  return html.replace(/<table[\s>][\s\S]*?<\/table>/g, (table) => {
    const head = table.match(/<thead[\s>][\s\S]*?<\/thead>/)?.[0];
    if (!head) return table;
    const names = [...head.matchAll(/<th[\s>][\s\S]*?<\/th>/g)].map(([th]) =>
      th
        .replace(/<[^>]+>/g, '')
        .replace(/"/g, '&quot;')
        .trim(),
    );
    return table.replace(/<tbody[\s>][\s\S]*?<\/tbody>/, (body) =>
      body.replace(/<tr[\s>][\s\S]*?<\/tr>/g, (row) => {
        let col = 0;
        return row.replace(/<(td|th)(\s[^>]*)?>/g, (cell, tag, attrs = '') => {
          const at = col;
          col += Number(attrs.match(/colspan="(\d+)"/)?.[1] ?? 1);
          if (tag === 'th' || at === 0 || !names[at] || attrs.includes('data-label')) return cell;
          return `<td${attrs} data-label="${names[at]}">`;
        });
      }),
    );
  });
}

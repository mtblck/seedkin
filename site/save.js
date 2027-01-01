// What the playground's copy and download buttons share, for the avatar and the portrait:
// copying text, a row of download buttons, saving a file, and a status line that clears itself.
import { track } from '/track.js';

/**
 * Saves a blob as a file, through a link the browser downloads.
 *
 * @param {Blob} blob - The file's contents
 * @param {string} file - Its name
 */
export function save(blob, file) {
  const url = URL.createObjectURL(blob);
  Object.assign(document.createElement('a'), { href: url, download: file }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * A status line that says one thing at a time and clears a moment later.
 *
 * @param {HTMLElement} el - The live region to write to
 * @returns {(text: string) => void} Says `text`
 */
export function sayer(el) {
  let timer;
  return (text) => {
    el.textContent = text;
    clearTimeout(timer);
    timer = setTimeout(() => (el.textContent = ''), 2500);
  };
}

/**
 * Copies text and says so, counting the copy.
 *
 * @param {(text: string) => void} say - The status line
 * @param {string} text - What to copy
 * @param {string} what - What it is, to start a sentence: 'Code', 'SVG', 'Image URL'
 * @param {string} [noun] - The same mid-sentence; 'SVG' and 'image URL' keep their capitals
 * @returns {Promise<void>} Settles once the copy has worked or failed
 */
export async function copyText(say, text, what, noun = what.toLowerCase()) {
  try {
    await navigator.clipboard.writeText(text);
    say(`${what} copied`);
    track('copied');
  } catch {
    say(`Couldn't copy the ${noun}; select it and copy instead`);
  }
}

/**
 * Wires a row of buttons with data-format to downloads, one at a time.
 *
 * @param {HTMLElement} row - The buttons' container, marked aria-busy while a file is made
 * @param {(text: string) => void} say - The status line
 * @param {(format: string) => { file: string, label: string, making?: string, fail: string, make: () => Promise<Blob> }} job -
 *   What a press makes, called at once so it reads the state on screen; `making` is said while it works
 */
export function downloadButtons(row, say, job) {
  let busy = false;
  row.addEventListener('click', async (e) => {
    const format = e.target.closest('button[data-format]')?.dataset.format;
    if (!format || busy) return;
    const { file, label, making, fail, make } = job(format);
    busy = true;
    row.setAttribute('aria-busy', 'true');
    if (making) say(making);
    try {
      save(await make(), file);
      say(`${label} downloaded`);
      track('downloaded');
    } catch {
      say(fail);
    } finally {
      busy = false;
      row.removeAttribute('aria-busy');
    }
  });
}

/**
 * An avatar or portrait as a file. PNG and JPG are the still picture at 512px; a 256px GIF
 * moves if the picture does. Their code loads on first use, so the page doesn't carry a GIF
 * encoder for everyone. The SVG is drawn before anything awaits, so the file is the picture
 * on screen when the button was pressed.
 *
 * @param {(extra?: object, over?: object) => string} draw - Draws the picture: its options
 *   with `extra` under them and `over` on top
 * @param {string} format - svg, png, jpeg or gif
 * @returns {Promise<Blob>} The file
 */
export async function imageFile(draw, format) {
  if (format === 'svg') return new Blob([draw()], { type: 'image/svg+xml' });
  const size = format === 'gif' ? 256 : 512;
  const svg = draw({ size, title: null }, format === 'gif' ? {} : { animate: false });
  const { gif, still } = await import('/export.js');
  return format === 'gif' ? gif(svg, size) : still(svg, size, format);
}

// "Used it" counts for mattblack.space's dashboard (mtblck/dashboard, docs/events.md, ADR 0033).
// Page views and engaged visits are counted by peepless.js, which every page loads (see
// partials/head.html); this only names the action. peepless sends the event's name to
// /_mb/events (rewritten to the shared counter in vercel.json), never this page's URL, so
// seeds in the hash stay in the browser. It sends nothing off seedkin.dev, from automated
// browsers or from a device opted out with ?mb-ignore.

/** Counts an action (`copied`, `downloaded`). Does nothing if peepless.js didn't load. */
export function track(event) {
  globalThis.peepless?.track(event);
}

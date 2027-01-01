/*
 * Vercel Web Analytics: cookieless page views, for Vercel's own dashboard.
 * Vercel serves /_vercel/insights/ only on its own deployments, so the script
 * is left out on localhost, where it would 404. A file rather than an inline
 * script, because the CSP is script-src 'self'.
 */
(() => {
  if (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) return;
  // A browser opted out with ?mb-ignore isn't counted here either, as the privacy page says.
  // peepless.js is deferred before this file, so it has already read the link and stored the note.
  // Nor is one that sends Global Privacy Control, as peepless is told (data-respect-gpc).
  if (navigator.globalPrivacyControl === true) return;
  try {
    if (localStorage.getItem('peepless:ignore') === '1') return;
  } catch {
    // Storage blocked: carry on, as peepless does.
  }
  // The insights script reports the full URL, query and hash and all. Seeds live in the hash,
  // and a hand-made link can carry one in the query, so send only the page's address.
  // This is the queue @vercel/analytics' inject() uses.
  window.vaq = window.vaq || [];
  window.va = window.va || ((...args) => window.vaq.push(args));
  window.va('beforeSend', (event) => ({ ...event, url: event.url.split(/[?#]/)[0] }));
  var s = document.createElement('script');
  s.defer = true;
  s.src = '/_vercel/insights/script.js';
  document.head.appendChild(s);
})();

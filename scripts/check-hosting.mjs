// npm run hosting:check: fails if vercel.json's security headers or CSP regress, or if the
// site sources pick up an inline script or handler the CSP would block.
import fs from 'node:fs';
import path from 'node:path';

// The repo root to check; a test passes a fixture directory here. With --built it also reads
// the pages in dist-site/, which CI asks for after building them.
const args = process.argv.slice(2);
const built = args.includes('--built');
const root = path.resolve(args.find((a) => a !== '--built') ?? '.');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

const fail = (msg) => {
  console.error(`hosting:check: ${msg}`);
  process.exitCode = 1;
};
const config = JSON.parse(read('vercel.json'));
const all = config.headers?.find((h) => h.source === '/(.*)')?.headers ?? [];
const header = (key) => all.find((h) => h.key === key)?.value;
const csp = header('Content-Security-Policy') ?? '';
const directive = (name) =>
  csp
    .split(';')
    .map((d) => d.trim())
    .find((d) => d.startsWith(`${name} `));

if (directive('script-src') !== "script-src 'self'")
  fail(`script-src must be exactly 'self', got: ${directive('script-src')}`);
if (/unsafe-(inline|eval)/.test(csp)) fail('the CSP must not allow unsafe-inline or unsafe-eval');
if (!directive('frame-ancestors')?.includes("'none'")) fail("frame-ancestors must be 'none'");
if (!directive('object-src')?.includes("'none'")) fail("object-src must be 'none'");
for (const key of ['X-Content-Type-Options', 'Referrer-Policy', 'Strict-Transport-Security', 'Permissions-Policy']) {
  if (!header(key)) fail(`missing ${key}`);
}
for (const key of ['cleanUrls', 'trailingSlash', 'routes']) if (key in config) fail(`vercel.json must not set ${key}`);

// "Used it" beacons stay same-origin (connect-src 'self') through this one rewrite to Boards.
const events = config.rewrites?.find((r) => r.source === '/_mb/events');
if (events?.destination !== 'https://mattblack.space/boards/api/events')
  fail('vercel.json must rewrite /_mb/events to https://mattblack.space/boards/api/events');

// The site build names /assets/ files by a hash of their content, so they can be cached for good.
const assets = config.headers?.find((h) => h.source === '/assets/(.*)')?.headers ?? [];
if (assets.find((h) => h.key === 'Cache-Control')?.value !== 'public, max-age=31536000, immutable')
  fail('vercel.json must cache /assets/(.*) with Cache-Control: public, max-age=31536000, immutable');

// Every page and partial under site/, and with --built the built pages in dist-site/, since
// scripts/site.mjs and tipjar add markup the sources don't have.
const pagesIn = (dir) =>
  fs.existsSync(path.join(root, dir))
    ? fs
        .readdirSync(path.join(root, dir), { recursive: true })
        .filter((f) => f.endsWith('.html'))
        .map((f) => `${dir}/${f.split(path.sep).join('/')}`)
    : [];
if (built && !fs.existsSync(path.join(root, 'dist-site')))
  fail('--built, but there is no dist-site/ (run npm run site)');
const htmlFiles = [...pagesIn('site'), ...(built ? pagesIn('dist-site') : [])];
for (const file of htmlFiles) {
  const html = read(file);
  // JSON-LD is data the browser never runs, so the CSP doesn't apply to it.
  for (const tag of html.match(/<script\b[^>]*>/g) ?? [])
    if (!/\bsrc=/.test(tag) && !/\btype="application\/ld\+json"/.test(tag)) fail(`inline script in ${file}: ${tag}`);
  if (/\son[a-z]+\s*=/i.test(html)) fail(`inline event handler in ${file}`);
  if (/\sstyle\s*=/i.test(html)) fail(`style attribute in ${file} (style-src is 'self')`);
}

// Markup the scripts build with innerHTML is held to the same rule as the page.
for (const file of fs.readdirSync(path.join(root, 'site')).filter((f) => f.endsWith('.js'))) {
  const js = read(`site/${file}`);
  if (/\sstyle\s*=\s*["'`$]/.test(js)) fail(`style attribute in site/${file} (set styles through the CSSOM)`);
  if (/\son[a-z]+\s*=\s*["'`]/.test(js)) fail(`inline event handler in site/${file}`);
  if (/\beval\s*\(|new Function\s*\(/.test(js)) fail(`eval in site/${file} (script-src has no unsafe-eval)`);
}

if (!process.exitCode) console.log('hosting:check: ok');

# Security

## Reporting a vulnerability

Please report privately, not in a public issue: the repo's *Security* tab →
*Report a vulnerability* (private to the maintainer).

Include what you found, how to reproduce it, and what it lets someone do. I aim
to reply within a week. Fixes go out on `main` and in a new `seedkin` release.

## What's in scope

Seedkin turns a string into an SVG string, in any of its styles. It has no
dependencies, makes no requests and stores nothing. The things worth reporting are:

- **Markup injection.** Apps put Seedkin's SVG straight into pages (inline or
  as a `data:` URI). A seed or option that gets script, an event handler or
  arbitrary markup into the output is a vulnerability. The seed never appears in
  the output; the `title` option is escaped.
- **Resource use.** A seed or option that makes `botling()` (or any style's function)
  hang, throw something other than a `RangeError` for a bad option, or produce
  output far larger than usual.
- **The image URL API.** `seedkin.dev/api/2.x/<style>/svg` (ADR 0017) draws with
  the package's own code. A query that gets markup into the SVG, gets past its
  limits, or makes it serve anything but an avatar or a 400 is in scope.
- **The playground's content security policy.** `vercel.json` sets a strict
  policy for the site. A bypass, or a page that works only because the policy is
  looser than it says, is in scope.
- **Supply chain.** A dependency or workflow that could ship code nobody here
  wrote.

Out of scope: avatars you don't like the look of (please open an issue), and
issues in the hosting provider itself.

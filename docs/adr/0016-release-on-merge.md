---
public: false
---

# 0016: Merging a release PR tags and publishes it

- **Status:** Accepted; amended 2027-01-01 ([#155](https://github.com/mtblck/seedkin/pull/155), [#159](https://github.com/mtblck/seedkin/pull/159))
- **Date:** 2026-10-31
- **PR:** [#90](https://github.com/mtblck/seedkin/pull/90)

## Context

Every release needed Matt to push a `vX.Y.Z` tag after the release PR merged,
because Claude's sessions can't push tags. That made a release two approvals
(merge, then tag), and a merged version could sit untagged for hours. Options:
give Claude a token that can push tags (a PAT or GitHub App, a stored secret
to rotate and leak), have a workflow call `release.yml` from another workflow
(npm trusted publishing then checks the calling workflow's name, so the trusted
publisher would have to change), or let `release.yml` itself notice a version
bump on `main`.

## Decision

`release.yml` also runs on pushes to `main` that touch `package.json`. When
the push changed `version` and `CHANGELOG.md` has that version's section, it
runs the checks, publishes to npm, tags the merge commit `vX.Y.Z` with the
run's own `GITHUB_TOKEN`, and makes the GitHub release. Merging the release PR
is the approval: Claude opens it with `npm run release -- X.Y.Z` and merges it
only on Matt's go. A tag Matt pushes by hand still releases as before (until 2027-01-01, below).

## Consequences

No new secret, and the trusted publisher on npm keeps naming `release.yml`.
A tag made with `GITHUB_TOKEN` starts no workflow, so there is never a second
release run. Any merge that changes the version releases it, so a version bump
belongs only in a release PR. The tag points at the merge commit and is made
after the publish succeeds, so a failed check leaves no tag; a re-run of a
half-finished release skips what is done and finishes it. If Matt wants a gate inside GitHub too, a `release` environment with
him as required reviewer can be added to the `publish` job (and to the trusted publisher).

Since 2027-01-01 the workflow has two jobs: `check` runs lint, typecheck, tests and the build
and packs the tarball with read-only permissions, and `publish`, which alone holds the OIDC
token and write access, publishes that tarball with `--ignore-scripts`, tags and releases. So
code run by the checks (the repo's or a dependency's) never runs beside the publish token.

Also since 2027-01-01, pushing a tag no longer releases, so that every release comes from
`main`. The by-hand route, and the recovery route for a failed run, is running the workflow on
`main` from the Actions tab, which releases `main`'s version and tags `main`'s head if that
version isn't tagged elsewhere and `[Unreleased]` is empty.
`publish` runs in a `release` environment that allows only `main`, and npm's trusted publisher
names it, so only `main` can publish.

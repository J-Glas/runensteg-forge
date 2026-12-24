# Distribution and packaging

## The invariant

Repositories stay private. Publication, release, tagging, store submission and visibility changes are
never performed by this skill. Two things are checked instead:

- `distribution.publishable-root` — the root `package.json` is not marked `private`, so a stray
  `npm publish` could ship it.
- the `repositories-private` gate — also fails when `publishConfig.registry` is present or a workflow
  contains `npm publish`, `pnpm publish`, `gh release create`, `vsce publish` or `eas submit`. Those
  are legitimate in a release pipeline; they must be a reviewed decision, not a surprise.

## Artefact hygiene

`no-files-field` (ships tests and drafts) · `no-lockfile` (unpinned graph) ·
`debug-build-in-prod` (devtools in a shipped build) · `sourcemaps-shipped` (leaks structure) ·
`build-artifacts-tracked` (output drifts from source) · `unsigned-auto-update` (click-fix supply
chain) · `extension-manifest-incomplete` and `mobile-metadata-incomplete` (the artefact cannot be
listed or identified).

## Targets in this portfolio

Electron desktop (installer + auto-update), MV3 browser extension (store listing), Expo mobile
(`app.json` + bundle ids) and a local Fastify backend that is never published. A new target means a
new rule, not a new skill.

## After readiness

Publication is `git-publish-council`'s job, invoked separately. Its `release-check` covers SemVer and
changelog consistency; this skill's `release` area covers the artefacts that must exist first.

# Tools

Deterministic helpers (skill registry, verification gates, checks) with
their tests. Tools ship with `*.example.*` configuration using placeholder
values; real instance values live in the private overlay, never here.

- `skill-registry.mjs` — inventory and classification of a skills
  directory: loading class plus content hashes per skill.
  `node tools/skill-registry.mjs --write` baselines `skills.registry.json`,
  `--check` fails on unclassified skills, missing metadata, or content
  drift since the registry was written. Classification defaults come from
  a config file (`skill-registry.config.example.json` shows the shape);
  a class already recorded in the registry is never overwritten.
- `check-repo.mjs` — release gates for this repository: every skill in
  `skills/` must be listed as first-party (exported) in
  `docs/PROVENANCE-INVENTORY.md`, `third-party.json` entries must carry a
  source note, no secret/PII shapes anywhere in the tree, license present.
  CI (`.github/workflows/ci.yml`) runs it plus the tool tests and gitleaks
  on every push and pull request.

Run the tests with `node --test 'tools/tests/*.test.mjs'`.

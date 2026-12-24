# Dependencies and SBOM

Recomputed from the repository contents on 2026-12-18 (v0.1.0 release tree). This is a software bill of materials for what the
toolkit **distributes and runs**, not for the synthetic apps used only as
test fixtures.

## Runtime dependencies

**None.** The `agent-verify` CLI (`cli/`) and the deterministic helpers
(`tools/`) use only the Node.js standard library (Node >= 18). There is no
`node_modules`, no install step, and no network, cloud, or LLM dependency for
any core function.

```
$ node -e "console.log(require('./cli/package.json').dependencies)"
{}
$ node -e "console.log(require('./cli/package.json').devDependencies)"
{}
```

## Build / test dependencies

**None beyond Node.js.** Tests run with the built-in test runner:

```
node tools/run-tests.mjs cli/tests
node tools/run-tests.mjs tools/tests
```

## Third-party packages inside test fixtures (NOT distributed, NOT installed)

The audit skills test against small synthetic applications. Those fixtures
declare npm packages in their own `package.json` so the fixture is realistic,
but the toolkit never installs or ships them. They are listed here for
completeness only:

| Fixture | Declared package | Role |
| --- | --- | --- |
| `skills/engineering-health-audit/tests/fixtures/clean-js` | `vitest@2.1.9` (dev) | test-runner marker in a synthetic clean project |
| `skills/engineering-health-audit/tests/fixtures/vuln-js` | `express@4.19.2` | synthetic vulnerable app the audit must flag |
| `skills/engineering-health-audit/tests/fixtures/workspace-js` | `typescript@^5.6.0` | synthetic workspace |
| `skills/production-readiness-council/tests/fixtures/drift-app` | `mongodb-driver-legacy@^1.0.0` | synthetic drift fixture |
| `skills/production-readiness-council/tests/fixtures/unready-app` | `express@^4.19.0` | synthetic unready app |
| `skills/production-readiness-council/tests/fixtures/ready-app` | `typescript@^5.6.0` (dev) | synthetic ready app |

These are not resolved, downloaded, or executed by the toolkit; they are data
for the skills' own test suites.

## Referenced third-party skills (fetched from upstream, never vendored)

69 third-party skills are **referenced** by manifest in
[`third-party.json`](../third-party.json), not copied into this repository.
Each entry carries its upstream source, a pinned commit SHA, and a license.
They are fetched on demand with `tools/install-third-party.mjs`. As of
2026-12-18: **69 entries, 69 pinned, 0 unpinned, 0 without a license** (7 mattpocock paths that did not exist at the pin were removed — see PROVENANCE-INVENTORY).

Upstream projects referenced and their licenses (verified 2026-12-16):

| Upstream | License |
| --- | --- |
| aws/agent-toolkit-for-aws | Apache-2.0 |
| cloudflare/skills | (per upstream repo) |
| mattpocock/skills | MIT |
| obra/superpowers | MIT |
| addyosmani/agent-skills | MIT |
| awesome-skills/code-review-skill | MIT |
| vercel-labs/skills | (per upstream repo) |
| btseee/clean-code-skills | (per upstream repo) |
| OthmanAdi/planning-with-files | (per upstream repo) |

## Vendored third-party content (with license + provenance in-tree)

| Component | Upstream | License | Provenance record |
| --- | --- | --- | --- |
| `skills/codeguard/` | cosai-oasis/project-codeguard @ `1da7e1096793` | CC-BY-4.0 | `skills/codeguard/LICENSE.md`, `skills/codeguard/PROVENANCE.md` |

## First-party content

Everything else is first-party, MIT-licensed (see [`LICENSE`](../LICENSE)).
15 skill directories are exported (14 `first-party`, 1 `third-party-modified`
= CodeGuard); see [`PROVENANCE-INVENTORY.md`](PROVENANCE-INVENTORY.md).

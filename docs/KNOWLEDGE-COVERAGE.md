# Knowledge coverage matrix (Phase C)

This matrix records how the reusable engineering knowledge from the private
source configuration was evaluated for this public toolkit. It is sanitized:
it names concepts and public artifacts, never private hosts, accounts, paths,
or operational records.

Classification key: **EXPORT** (copied as-is after sanitization), **GENERALIZE**
(instance-specific workflow rewritten as a generic procedure), **REIMPLEMENT**
(concept rebuilt independently as new first-party code), **REFERENCE** (kept
upstream, pinned in `third-party.json`), **DEFER** (valuable but out of 0.1.0
scope), **EXCLUDE** (private/instance-specific or unresolved origin).

## Engineering concepts (the knowledge, independent of its original form)

| Concept | Class | Where it lives now / why |
| --- | --- | --- |
| Test-first engineering | EXPORT + REIMPLEMENT | `independent-verification`, `software-quality`; enforced by the CLI (a `command` check runs the real test suite, exit code gated). |
| Acceptance criteria as the unit of "done" | REIMPLEMENT | The `agent-verify` CLI turns acceptance criteria into executable checks with an explicit required/optional flag. |
| Evidence-based completion ("verified, not claimed") | REIMPLEMENT | CLI five-state model: a missing/skipped/unexecuted required check never yields `PASS`. `independent-verification` skill carries the principle. |
| Independent verification / falsification | EXPORT | `independent-verification` skill (re-derive criteria from spec, try to falsify every DONE claim). |
| Evidence-kind compatibility (a mock never satisfies a runtime criterion) | EXPORT | `independent-verification` skill; reflected in CLI check types (a `command` is not an `artifact` is not a `git` check). |
| Agent task decomposition | GENERALIZE (partial) | Touched in `product-engineering`/`project-bootstrap`; **thin** in 0.1.0 — flagged as a gap, candidate for DEFER (see roadmap). |
| Context / token efficiency ("diff first, minimal context") | GENERALIZE | Principle embedded in skills and the tools' JSON-first output; the instance-specific `ae context` tooling was EXCLUDED (platform-bound). |
| Agent coordination (exclusive write ownership) | EXCLUDE (0.1.0) | The source's coordination guard is tied to the private multi-agent platform; the generic idea is noted in `git-worktree-integration` but the platform tool is not exported. |
| Safe change management (forbidden/required paths, baselines) | REIMPLEMENT | CLI `git-clean` / `git-changed` checks (forbidden paths, required paths, baseline ref). |
| Engineering lifecycle automation (DISCOVER→…→RECONCILE, DoD, evidence ladder) | GENERALIZE | Principles in `product-engineering` and `independent-verification`; the instance state machine (`lifecycle/organization.json`, `elc`) is EXCLUDED as platform-bound. |
| Reproducible quality gates | EXPORT + REIMPLEMENT | `software-quality`, `engineering-health-audit`, `production-readiness-council`; CLI is itself a reproducible gate. |
| Git workflow discipline (conventional, atomic, no `--no-verify`, feature branches) | GENERALIZE | `git-publish-council`, `git-worktree-integration` references. |
| Agent instruction templates | EXPORT | `templates/AGENTS.md`, `templates/SKILL.md` with placeholder values. |
| Cross-harness configuration | GENERALIZE | `skills/*/adapters/*` (Claude Code, Codex, OpenCode, Gemini CLI, Cursor, Cline, Vibe); harness-specific private config EXCLUDED. |
| Failure recovery / remediation loop | EXPORT | `independent-verification` remediation loop; `git-publish-council` next-action guidance. |
| Review workflows | EXPORT | `ai-council`, `independent-verification`, `production-readiness-council`. |
| Release readiness checks | EXPORT | `production-readiness-council`, `git-publish-council` release-readiness reference. |
| Dependency and license verification | EXPORT + REIMPLEMENT | `legal-compliance` (license policy, SBOM, PII-flow scan); `tools/check-repo.mjs`; `docs/DEPENDENCIES.md`. |

## Source artifacts (concrete files/dirs in the private source)

| Source artifact | Class | Reason |
| --- | --- | --- |
| 15 first-party skills (ai-council, software-quality, …) | EXPORT / GENERALIZE | Generic, reusable; exported after per-file sanitization. |
| CodeGuard rules | EXPORT (third-party-modified) | CC-BY-4.0 with license + provenance in `skills/codeguard/`. |
| 69 third-party skills (AWS, Cloudflare, mattpocock, …) | REFERENCE | Pinned in `third-party.json`, fetched not vendored. |
| 27 unknown-origin skills (`rc-*` locals, unresolved) | EXCLUDE | No verified upstream / rights; see `PROVENANCE-INVENTORY.md`. |
| `tools/` (skill registry, repo gate, installer) | EXPORT | Deterministic, generic; instance defaults replaced with `*.example.*`. |
| `templates/` (AGENTS.md, SKILL.md, gate config) | EXPORT | Placeholder values only. |
| Standalone acceptance verifier (new) | REIMPLEMENT | Built fresh as the `agent-verify` CLI — the flagship. |
| `lifecycle/organization.json`, `policy.json`, `elc` state machine | EXCLUDE | Platform/instance state machine; principles generalized into skills. |
| `lifecycle/identity.json`, `repositories.json` | EXCLUDE | Contains private identity, accounts, Windows paths, private repo list. |
| `git-hooks/` (identity gate, coordination guard) | EXCLUDE / DEFER | Tied to the private identity + coordination platform; a generic pre-commit gate is a DEFER candidate for 0.2.x. |
| `sync/` (config.json, mcp.json, lkg, backups) | EXCLUDE | Instance sync config, MCP endpoints, local snapshots. |
| `compliance-toolchain/rules/licenses.rego` | DEFER | Reusable OPA/conftest license gate; worth generalizing later. `legal-compliance` already covers the policy in prose. |
| `harness-assets/opencode/` | EXCLUDE | Local provider keys / reinstallable binaries; machine-specific restore notes. |
| `runners/` (devin, codex, vibe, agy runners) | EXCLUDE | Instance orchestration tied to specific accounts/hosts. |
| Private multi-agent operations platform (orchestrator, automerge, harness) | EXCLUDE | Instance-specific operations tooling; not generalizable. |
| `verification/` (dated evidence records) | EXCLUDE | Operational evidence / internal reports. |

## Gaps and deferrals (honest)

- **Task decomposition** is thin in 0.1.0 — present as principle, not as a
  dedicated skill. Deferred, noted on the roadmap.
- **Generic git pre-commit gate** (identity-free) and a **reusable OPA license
  gate** are strong DEFER candidates distilled from EXCLUDED platform code.
- The CLI deliberately reimplements the "evidence, not claims" idea rather than
  exporting the platform's state machine, so a user adopts the principle
  without the private infrastructure.

Nothing classified EXCLUDE appears in this repository; the release gate
(`tools/check-repo.mjs`) enforces that every shipped skill is an exported
first-party/third-party-modified entry.

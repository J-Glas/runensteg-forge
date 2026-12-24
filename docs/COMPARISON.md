# Feature comparison and consolidation

How `agent-verify` relates to other open-source agent-verification and
spec-driven-development projects, based on a source-code-level audit (each
project cloned at a pinned commit and its actual source, tests, dependencies,
and license read — not its README). Revisions were read on 2026-12-18.

This is an honest map, not a sales chart. Where a competitor is ahead, it says
so. No capability, star count, or benchmark here is invented; anything that
could not be confirmed from source is marked UNVERIFIED.

## Projects audited

| Project | Revision read | License | What it is (from source) |
| --- | --- | --- | --- |
| [agent-countercheck](https://github.com/datacrate360/agent-countercheck) | `bba8043` (2026-10-31) | MIT | Rust. Re-runs checks in a **real OS sandbox** (Linux Landlock+namespaces, Windows restricted token, macOS sandbox-exec), git-pinned external checks, golden-output baseline, sealed receipt. Most capable competitor. |
| [cadence](https://github.com/thomas-powers-jr/cadence) | `9b05b14` (2026-12-18) | MIT | TypeScript. DRAFT→BUILD→SETTLE loop with sealed gates; **test-gutting catch is LLM-based** (`@anthropic-ai/sdk`). Not zero-dep. |
| [specweave](https://github.com/anton-abyzov/specweave) | `7d92b75` (2026-12-18) | MIT | TypeScript. Spec/handoff product with a **git-SHA-bound CI-proof receipt** (stale when tree dirty / HEAD moved) and a closure gate. |
| [receiptcheck](https://github.com/rachelcooray/receiptcheck) | `ce335fb` (2026-12-12) | MIT | Python, zero core deps. Deterministic rules that flag an agent claiming success its own tool results contradict. Optional LLM second pass. |
| [agentreceipt](https://github.com/Pranayg911/agentreceipt) | `1a89b49` (2026-06-06) | MIT asserted in `package.json`, **no LICENSE file** | TypeScript. Deterministic claim-vs-evidence + Ed25519-signed offline receipt + PR gate. No tests found. |
| [spec-kit](https://github.com/github/spec-kit) | `ef49c03` (2026-12-17) | MIT | Python. Spec-driven-development scaffolding. A process harness, not a verifier. |
| [superpowers](https://github.com/obra/superpowers) | `522986d` (2026-12-11) | MIT | Agent **skills/prompts** pack. Not executable verification. |
| [openspec](https://github.com/Fission-AI/OpenSpec) | `3a36996` (2026-12-15) | MIT | TypeScript spec-alignment CLI + skills. Not a verifier. |
| AgentProof (bnovik0v, NordicAgents) | — | MIT | Out of scope: LLM CAPTCHA / workflow-graph safety, not code-acceptance. |
| GitVouch, "Agent Acceptance" | — | — | **UNVERIFIED**: no canonical repository resolves to these names. |

## Capability comparison

Legend: ✔ present · ~ partial · �’ different approach · ✘ absent · (LLM) requires a model.

| Capability | agent-verify | countercheck | cadence | specweave | receiptcheck | agentreceipt |
| --- | --- | --- | --- | --- | --- | --- |
| No LLM / offline / zero runtime deps | ✔ | ✔ | ✘ (SDK dep) | ✘ | ~ (zero core) | ~ |
| Externally-controlled, un-overridable acceptance policy | ✔ (SHA pin + required-set, outside repo) | ✔ (git-pinned checks) | ~ (sealed gates in repo) | ~ (closure gate in repo) | ✘ | ✘ |
| Detects the agent weakening its own criteria | ✔ (removed/downgraded required check) | ~ (protected files) | (LLM) | ✘ | ✘ | ✘ |
| Fail-before / pass-after regression proof | ✔ | ✘ (golden compares outputs, not test runs) | ✘ | ✘ | ✘ | ✘ |
| Git-revision-bound evidence | ✔ (`--baseline`, report `revision`) | ✔ | ✔ (`ci-proof.ts`) | ✔ | ✘ | ✔ |
| Stale-evidence detection | ✔ (revision + clean-tree stamp) | ~ | ✘ | ✔ (dirty-tree rule) | ✘ | ~ |
| 5-state incl. explicit UNVERIFIED | ✔ | ✔ ("proves nothing") | ~ | ~ | ~ | ~ |
| Required-unexecuted never PASS | ✔ | ✔ | ✔ | ~ | n/a | ~ |
| Machine-readable report (stable JSON) | ✔ | ✔ (sealed receipt) | ~ | ✔ | ✔ (signed) | ✔ (signed) |
| Structured remediation packet | ✔ | ✘ | ✘ | ✘ | ✘ (prose) | ✘ (prose) |
| Real OS sandbox for untrusted code | ✘ (documented limit) | ✔ (3 OSes) | ✘ | ✘ | n/a | ✘ |
| PR / CI integration | ✔ | ✔ | ✔ | ✔ (`gh api`) | ~ | ✔ (`action.yml`) |
| Argv-only exec (no shell interpolation) | ✔ | ✘ (shell inside sandbox) | ✔ (injected runner) | ✔ | n/a | ✔ |
| Agent-agnostic (no host lock-in) | ✔ | ✔ | ✘ (host adapters) | ✘ | ✔ | ~ |

## What agent-verify reused, integrated, implemented, deferred, excluded

Per the project's license/IP policy, the **default is independent implementation
from the general concept**. No third-party source code, tests, prompts, or
assets were copied. REUSE (copying) was considered only for permissively
licensed code and was not needed for any capability.

- **ALREADY IMPLEMENTED** (present before this audit): external acceptance
  policy, protected criteria (forbidden/required paths), independent execution,
  five-state model with explicit UNVERIFIED, required-unexecuted-never-PASS,
  machine-readable JSON, completion gates, agent-agnostic operation, PR/CI
  example.
- **IMPLEMENT (built fresh from the concept, this release):**
  fail-before/pass-after regression check (no audited project does this
  cleanly); revision-bound evidence and a clean-tree stale-evidence stamp
  (concept observed in SpecWeave's `ci-proof.ts`, reimplemented, not copied);
  a structured machine-readable remediation packet (no audited project ships
  one).
- **DEFER:** a real OS sandbox. Only `agent-countercheck` has one; it is MIT
  but written in Rust and not embeddable in a zero-dependency Node tool, and
  copying it would cross a language boundary and pull native dependencies.
  `agent-verify` keeps its honest "no sandbox — run inside your own isolation"
  limitation (see `cli/README.md`) rather than claim isolation it does not
  provide. Tracked on the roadmap.
- **EXCLUDE:** both AgentProof projects (off-topic). `agentreceipt`'s source is
  excluded from any copying until it ships a real LICENSE file (an SPDX field
  in `package.json` alone is insufficient evidence of redistribution rights);
  only its concepts informed design.

## The honest differentiator

Several projects pin checks to a git revision and refuse to let an agent bypass
a gate. The capability that is **hardest to find elsewhere** is the combination
`agent-verify` leads with: an **external, SHA-pinned acceptance policy the
evaluated repository cannot override** (a removed or downgraded required check
is reported as "acceptance policy was modified"), plus a **fail-before/pass-after
regression proof** that a test actually guards the change — delivered by a
zero-dependency, no-LLM program. `agent-countercheck` is stronger on execution
isolation (a real sandbox); `agent-verify` is stronger on criteria-authority
separation and regression proof, with no model and no dependencies. Pick the one
whose threat model matches yours; they are complementary.

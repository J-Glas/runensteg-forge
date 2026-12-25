---
name: software-quality
description: "Load this skill for code quality, architecture, reliability, performance, testing or security-review work: before writing non-trivial code, before architecture decisions, when adding dependencies, when a build or test fails, when reviewing a diff or a whole repository, before a release. Risk-based engineering governance with framework-backed requirements (ISO/IEC 25010, OWASP ASVS/Top 10/SAMM, NIST SSDF, CWE, SLSA), a unified control matrix, evidence-based findings and explicit quality gates. Never claims a certification or a security guarantee."
metadata:
  version: "1.0"
  spec: agentskills.io
  policy: "~/.agents/skills/ai-council/references/engineering-governance-policy.md"
---

# Software Quality & Security — operational implementation

Operates the canonical policy
`skill://ai-council` → `~/.agents/skills/ai-council/references/engineering-governance-policy.md`.
This file is the entry point; the policy is binding.

**Boundary that always applies:** no score, certification, or guarantee. A green
run evidences the *automated* subset, not security.

## When to load

- Before nontrivial code (feature, module, migration, refactoring)
- Architecture/design decision, module boundaries, new dependency
- Security-relevant change (auth, input, files, network, secrets, MCP/tools)
- Build/test/performance debugging, flaky tests, memory/CPU
- Review of a diff or repository (audit)
- Before release/tag/push to a public target

Do not load for trivial convention-covered changes (L0); the `ai-council`
decision plus `codeguard` rules are enough.

## Procedure

1. **CodeGuard first, not last.** `skill://codeguard` loads rule groups
   (always-apply: hardcoded credentials, crypto algorithms, digital certificates;
   then tag/language-based). Apply rules **before** writing, not as an
   after-the-fact scanner.
2. **Determine scope** (Policy § 4): L1 Routine / L2 Significant / L3 High Risk.
3. **Evidence requirements**: `references/quality-framework-registry.md`,
   `references/security-framework-registry.md`, and the central
   `references/control-matrix.md`. Every requirement needs a source **and
   version**.
4. **Measure instead of guessing**: `references/toolchain.md` — which tools for
   which stack, what they actually prove, and what they cannot do.
5. **Document findings** using `references/findings-schema.md` (ID, repo/branch,
   file:line, reproduction, framework reference, CWE/CVE, risk, confidence).
   Confirmed ≠ suspected ≠ unverifiable.
6. **Fix what is unambiguously solvable** (Policy § 6 order) in small, verifiable
   steps; preserve behaviour and public interfaces.
7. **Verify**: actually run builds/tests/scans and state the result; measure
   before/after for performance work.
8. **Gate + Git** (Policy § 7, `skill://ai-council` →
   `~/.agents/skills/ai-council/references/git-governance-policy.md`): atomic
   commit, no omnibus commits, no secrets, no push of confirmed serious findings
   to public targets.

## Progressive disclosure

| File | Purpose |
|---|---|
| `references/quality-framework-registry.md` | quality/architecture/testing frameworks with versions |
| `references/security-framework-registry.md` | security frameworks/standards with versions |
| `references/control-matrix.md` | shared quality/security/legal/Git matrix |
| `references/quality-gates.md` | gate levels, baseline, suppression rules, release criteria |
| `references/audit-playbook.md` | review dimensions: code, architecture, reliability, performance, AI code, testing |
| `references/findings-schema.md` | finding schema incl. CWE/CVE/confidence |
| `references/toolchain.md` | tool selection, invocations, limits |
| `tools/import-cycles.mjs` | cyclic imports (zero-dependency) |

## Anti-patterns this skill explicitly prevents

- Dogmatic SOLID/DRY: abstractions without a second user.
- Coverage as a quality metric; tests without assertions; tests checking mocks
  instead of behaviour; disabling tests to pass gates.
- `any`/`@ts-ignore`/lint-disable as default solutions; broad `catch` blocks that
  swallow errors.
- Scanner result as approval; findings without evidence; invented benchmarks.
- Complete rewrites of working components instead of targeted improvement.

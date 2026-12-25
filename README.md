<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/brand/lockup-dark.svg">
    <img alt="Runensteg Forge — agent-verify" src="docs/assets/brand/lockup-light.svg" height="72">
  </picture>
</h1>

> **Agent says done. `agent-verify` checks it for real.** Deterministic final verification for coding agents — locally or in CI, with zero dependencies and zero LLM tokens.

**Don't make any mistakes! But verified with Forge!**

See **[docs/TESTING.md](docs/TESTING.md)** for the CI matrix, local test commands,
tested edge cases, and known limitations. It states what is verified and what is
not, without treating a green run as a security guarantee.

`agent-verify` is a standalone Node.js CLI that re-runs your acceptance checks at the current Git revision instead of trusting an agent's report. It is plain deterministic software: no model, no network, no API key.

[![CI](https://github.com/J-Glas/runensteg-forge/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/J-Glas/runensteg-forge/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-2f6fed.svg)](LICENSE)
[![Node](https://img.shields.io/badge/node-%E2%89%A518-2f6fed.svg)](cli/package.json)
![Dependencies: 0](https://img.shields.io/badge/dependencies-0-1f9d55.svg)
![No LLM required](https://img.shields.io/badge/LLM-not%20required-1f9d55.svg)
![Platforms: Linux · macOS · Windows](https://img.shields.io/badge/platforms-Linux%20%C2%B7%20macOS%20%C2%B7%20Windows-51607a.svg)

## Trust boundary

- Locally, it stops sloppiness, context loss, and hallucinated tests by checking real repository state.
- Active reward hacking is stopped only by an external policy outside the agent's write permissions, enforced in CI or a trusted sandbox.
- `PASS` means every configured required check passed; it is not proof of complete correctness or security.

## 5-minute quickstart

Requires **Node.js ≥ 18**. From the root of this cloned repository:

```bash
# 1. Point AV at the real CLI entry point.
AV="$(pwd)/cli/bin/agent-verify.mjs"
node "$AV" --version

# 2. In YOUR existing Git project (with at least one commit), create a starter policy.
cd ~/my-project
node "$AV" init

# 3. Edit verification.json: replace the starter test command with your real
#    acceptance command(s), then verify independently of the agent's claim.
node "$AV" run --baseline HEAD --trust-commands

# 4. Optional: save the stable JSON receipt from the SAME authorized run.
node "$AV" run --baseline HEAD --trust-commands --json > evidence.json
```

A missing, skipped, or unexecuted **required** check never yields `PASS`. Command checks execute only with `--trust-commands`; keep the external policy and trusted runner outside the agent's write access. See [`SECURITY.md`](SECURITY.md) and [`docs/KNOWN-LIMITATIONS.md`](docs/KNOWN-LIMITATIONS.md).

## Token-saving agent snippet

Copy this rule into `AGENTS.md`, `CLAUDE.md`, or your system prompt:

```md
When you believe a coding task is complete:
1. Set AV to the agent-verify repository's cli/bin/agent-verify.mjs path, not the target project's.
2. Run only: node "$AV" run --baseline HEAD --trust-commands — only for trusted code or inside your isolation boundary.
3. Read just OVERALL and [FAIL]/[ERR ]/[UNVR]/[SKIP] entries plus their evidence.
4. Fix the implementation, never the acceptance policy or tests, and rerun.
5. Repeat until OVERALL: PASS; then report PASS and changed files.
Do not paste full logs into context. Do not claim success from your own tests.
Use --json only for a trusted receipt outside the agent context; it is larger, not a token saver.
```

## CI integration

The repository's [CI workflow](.github/workflows/ci.yml) runs the deterministic gates and self-verification. A ready-to-copy verification job is in [`cli/README.md`](cli/README.md#ci-example); it uses the same CLI with `--baseline origin/main`. For adversarial evaluations, store the acceptance policy in a protected CI location the agent cannot modify.

## What a verdict means

`agent-verify` runs configured commands, file/artifact checks, Git constraints, regression proofs, and dependency probes. It emits a revision-bound verdict and compact remediation: `PASS`, `FAIL`, `ERROR`, `SKIPPED`, or `UNVERIFIED`.

- A `PASS` covers only the configured required checks at the evaluated revision.
- It does not prove missing requirements are captured, general correctness, or security.
- It does not sandbox commands; run untrusted repositories inside your own isolation boundary.
- Semantic test-gutting needs protected-test constraints or an external SHA-pinned policy.

Details: [`cli/README.md`](cli/README.md), [`SECURITY.md`](SECURITY.md), [`docs/KNOWN-LIMITATIONS.md`](docs/KNOWN-LIMITATIONS.md), and [`validation/RELIABILITY.md`](validation/RELIABILITY.md).

## Installation and examples

No install is needed from a checkout:

```bash
git clone https://github.com/J-Glas/runensteg-forge.git
cd runensteg-forge
node cli/bin/agent-verify.mjs --help
```

A published npm package is planned for the first tagged release. See [`cli/verification.example.json`](cli/verification.example.json) and [`validation/`](validation/) for worked acceptance policies.

## Optional / Experimental companion skills

All 15 companion skills are retained, but **none is required** to use `agent-verify`. They are optional and experimental: independent verification, AI councils, codebase insights, production readiness, Git workflows, and legal/licensing helpers. Browse [`skills/`](skills/) and [`skills/README.md`](skills/README.md); adopt the CLI alone if that is all you need.

## Contributing, security, and licensing

Contributions are welcome under the [MIT license](LICENSE). See [`CONTRIBUTING.md`](CONTRIBUTING.md), [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md), and [`DCO.md`](DCO.md). Report vulnerabilities privately via [`SECURITY.md`](SECURITY.md); known limitations are in [`docs/KNOWN-LIMITATIONS.md`](docs/KNOWN-LIMITATIONS.md) and tracked issues in [`docs/KNOWN-ISSUES.md`](docs/KNOWN-ISSUES.md).

First-party content is MIT. CodeGuard (`skills/codeguard/`) is CC-BY-4.0; third-party skills are referenced by pinned commit in [`third-party.json`](third-party.json). See [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md) and [`docs/DEPENDENCIES.md`](docs/DEPENDENCIES.md).

<sub>If this tool saves you from shipping a false "done", a ⭐ helps others find it.</sub>

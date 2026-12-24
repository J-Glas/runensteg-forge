# agent-verify

**Your AI agent says it's done. Prove it.**

A standalone CLI that independently verifies whether predefined engineering
acceptance criteria have actually been satisfied. It re-checks the real state of
a repository at the current revision instead of trusting a claim, a status
message, or a stale report file.

- Node.js **>= 18**, pure ESM.
- **Zero runtime dependencies** — Node standard library only.
- **No LLM, no network, no cloud, no API key.** Verification is fully offline and
  deterministic.

## Quickstart

```sh
# from a clean checkout, no install needed
node cli/bin/agent-verify.mjs --help

# write a starter config
node cli/bin/agent-verify.mjs init

# verify (command checks are UNVERIFIED until you grant trust — see Security)
node cli/bin/agent-verify.mjs run
node cli/bin/agent-verify.mjs run --trust-commands
```

Installed as a bin (via `package.json`'s `bin` field), the same commands are
available as `agent-verify …`.

## Commands

| Command | What it does |
|---------|--------------|
| `init` | Write a starter `verification.json`. Refuses to overwrite without `--force`. |
| `run` | Run all checks, print a human-readable report, exit with a meaningful code. |
| `run --json` | Print **only** the stable JSON contract to stdout; the report goes to stderr. |
| `run --config <path>` | Use a config at a non-default path. |
| `run --baseline <git-ref>` | git checks compare against this ref. |
| `run --trust-commands` | Allow command/dependency checks to execute. |
| `run --policy <path>` | Enforce an external acceptance policy (see Security). |
| `doctor` | Report environment/tool availability and validate the config. Never runs check commands. |
| `--help`, `-h` | Show help. |
| `--version`, `-V` | Show the version. |

## Exit codes

| Code | Meaning |
|------|---------|
| `0` | overall **PASS** — every required check passed. |
| `1` | overall **FAIL** — a required check failed, was UNVERIFIED, or was SKIPPED. |
| `2` | **ERROR** — config invalid/missing, or the harness itself broke. |

## Config reference (`verification.json`)

```json
{ "checks": [ { "id": "...", "type": "...", "required": true } ] }
```

Every check has `id` (unique, required), `type`, optional `title`, and
`required` (boolean, default `true`). Type-specific fields:

| Type | Fields | Passes when |
|------|--------|-------------|
| `command` | `cmd` (**argv array**), `expectExit` (default 0), `timeoutMs` (default 120000) | the command exits with `expectExit` within the timeout |
| `file-exists` | `path`, `nonEmpty`, `minBytes`, `maxBytes` | the file exists and satisfies the size constraints |
| `file-absent` | `path` | the path does not exist |
| `artifact` | `path`, `minBytes`, `maxBytes`, `sha256`, `contains`, `matches` (regex) | the file exists and all property checks hold |
| `git-clean` | `forbiddenPaths`, `requiredPaths` (globs) | no forbidden path changed; with no patterns, the working tree is clean |
| `git-changed` | `forbiddenPaths`, `requiredPaths` (globs) | required paths changed and forbidden paths did not |
| `regression` | `cmd` (argv), `baselineRef` or `--baseline`, `expectExit`, `timeoutMs`, `requirePath`, `assertFailPattern` (regex) | the command **fails at the baseline** (with an assertion failure, not a load/missing-file error) and **passes at the current revision** — proving the test actually guards the change. `requirePath` is confined to the baseline worktree. Passes-at-both → FAIL (proves nothing). Trust-gated; runs the baseline in a disposable detached worktree, never mutating your working tree. |
| `dependency` | `name` (executable) | the executable is on `PATH` |

`cmd` is **always an argv array** (`["node","--test"]`), never a single shell
string. See `cli/verification.example.json` for a full example and
`cli/docs/json-schema.md` for the `--json` contract.

## Security model

This tool treats `verification.json` and all repo content as **untrusted input**.

### Commands are untrusted by default

`command`, `dependency`, and `regression` checks spawn processes, so they do
**not** run unless trust is granted. Without trust they are reported
`UNVERIFIED`, and a required UNVERIFIED check forces overall FAIL — it is never
a false PASS. Trust comes **only from the caller or a validated external
policy**: `--trust-commands` on the command line, or `policy.trustCommands` in
an external policy file held outside the repository. The repository being
evaluated **cannot** grant itself execution — a `trusted` field inside
`verification.json` is ignored, because the thing under review must not
authorize running its own code. The report tells you how to grant trust.

### No shell, ever

Commands run with `spawn(..., { shell: false })` and an argv array. Untrusted
strings are passed as argv elements and are never interpolated into a command
line, so shell metacharacters cannot inject. git invocations use the same path
and terminate options with `--`.

### Reduced child environment

Child processes receive a short allowlist of environment variables
(`PATH`, `HOME`, locale, temp, and a few Windows essentials). The full parent
environment — which may hold secrets — is **not** forwarded.

### Secret redaction

Every string that reaches a report or the JSON output is scrubbed for common
credential shapes (OpenAI `sk-…`, AWS `AKIA…`, GitHub tokens, JWTs, PEM private
keys, long hex, `TOKEN=`/`SECRET=` assignments) and replaced with
`[REDACTED]`.

### Path and symlink validation

Config paths are resolved against the project root and refused if they escape it
(`..`, absolute paths elsewhere). A symlink whose real target (via `realpath`)
lands outside the root is rejected as an ERROR. The `allowOutsideRoot: true`
escape hatch on `file-exists`/`file-absent`/`artifact` lifts that confinement —
but it is an outside-root **oracle** (file existence, exact size, substring/
regex predicates, and the file's real sha256 become observable), so it is only
honored under command trust (`--trust-commands` or `policy.trustCommands`). An
untrusted config that sets it is rejected as a config error (exit 2) before any
check runs.

### Bounded execution

Each command has a per-check timeout (default 120s) that kills the child;
stdout/stderr are each capped at 64 KB with a truncation marker; the config is
capped at 500 checks.

### Externally-controlled acceptance policy

The agent being evaluated often also controls the repo, so it could weaken its
own acceptance criteria. Point `--policy <path>` at a file kept **outside** the
repo, under the reviewer's control, that pins:

- `configSha256` — the exact sha256 the repo's `verification.json` must have.
- `requiredCheckIds` — check ids that must exist and stay `required`.
- `trustCommands` — an out-of-band grant to run command/dependency checks.

If the repo config diverges (a required check removed, a required check
downgraded to optional, or a config sha mismatch), the run reports a FAIL with
an "acceptance policy was modified" finding. The repo config cannot override
this.

### Trust boundaries — what the policy does and does not guarantee

These boundaries are verified by an adversarial test suite
(`cli/tests/policy-adversarial.test.mjs`). The policy is honest about its
limits; it is not "tamper-proof" in any absolute sense.

**Guaranteed when the policy file is held outside the evaluated repository and
you pin `configSha256`:**

- Swapping the whole `verification.json` is caught (sha mismatch → FAIL).
- Deleting a required check is caught (→ FAIL).
- Downgrading a required check to optional is caught (→ FAIL).
- Changing *any* byte of a pinned config — including a check's command,
  timeout, or expected exit — is caught by the sha pin (→ FAIL).
- A malformed, missing, or weakly-shaped policy file fails closed (ERROR),
  never silently passes. `trustCommands` is a boolean grant that must be set
  explicitly; it is never inferred from the repository.

**NOT guaranteed (documented boundaries, assert honestly):**

- If you pin **only** `requiredCheckIds` and omit `configSha256`, an attacker
  who keeps the ids and required flags can still change what a check *does*.
  `requiredCheckIds` guarantees presence and required-ness, not semantics. Pin
  `configSha256` to close this.
- The policy assumes it is stored where the evaluated agent cannot write to it
  (a CI secret, a reviewer's machine, a protected branch, a separate repo). If
  the policy file lives inside the same repository the agent controls, the
  agent can edit the policy too and the guarantee collapses. The mechanism is
  *separation of authority*; it only holds if the deployment preserves that
  separation.
- `agent-verify` does not sign its own output. A downstream consumer that
  trusts a JSON report must obtain it over a trusted channel (CI artifact,
  not a file the agent wrote).

### Isolation — explicit limitation

**This tool does not sandbox the commands it runs.** When you pass
`--trust-commands`, trusted commands execute with the invoking user's
privileges (inside a reduced env, but with full filesystem and network access).
It is **not** an OS sandbox, container, or seccomp jail. If you verify an
untrusted repository, run `agent-verify` inside your own isolation boundary — a
disposable container, a VM, or a locked-down CI runner — and keep the external
policy file outside that repository. Treat `--trust-commands` on untrusted code
exactly as you would treat running that code yourself.

## Development tests

From a source checkout, run the complete CLI suite from this directory:

```bash
npm test
# equivalent from the repository root:
node tools/run-tests.mjs cli/tests
```

The published npm package intentionally does not bundle the test suite. Its
`npm test` script detects that case, prints this source-checkout command, and
exits successfully instead of failing on a missing `../tools/run-tests.mjs`.

## CI example

```yaml
# .github/workflows/verify.yml
name: verify
on: [push, pull_request]
jobs:
  verify:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with: { fetch-depth: 0 }   # git checks need history for --baseline
      - uses: actions/setup-node@v4
        with: { node-version: 20 }
      - name: Verify acceptance criteria
        run: node cli/bin/agent-verify.mjs run --trust-commands --baseline origin/main
```

A non-zero exit fails the job: `1` for a failed/unverified required check, `2`
for a broken config or harness.

# agent-verify — JSON output contract

`agent-verify run --json` prints exactly one JSON object to **stdout** and
nothing else. The human-readable report is written to **stderr** in that mode.
The object parses with `JSON.parse`. Key order is stable and deterministic.

This contract is `schemaVersion` `"1"`.

## Top-level object

```json
{
  "schemaVersion": "1",
  "tool": "agent-verify",
  "version": "0.1.0",
  "overall": "PASS|FAIL|ERROR",
  "revision": "<40-char HEAD sha or null>",
  "treeClean": true,
  "baseline": "<git ref or null>",
  "startedAt": "2026-01-01T00:00:00.000Z",
  "durationMs": 123,
  "summary": {
    "pass": 0,
    "fail": 0,
    "error": 0,
    "skipped": 0,
    "unverified": 0,
    "requiredTotal": 0
  },
  "checks": [ /* check result objects, see below */ ],
  "remediation": [ /* non-PASS checks with a suggestion, see below */ ]
}
```

| Field | Type | Meaning |
|-------|------|---------|
| `schemaVersion` | string | Contract version. Currently `"1"`. |
| `tool` | string | Always `"agent-verify"`. |
| `version` | string | Tool version, read from `cli/package.json`. |
| `overall` | string | `PASS`, `FAIL`, or `ERROR`. See the status model below. |
| `revision` | string \| null | The `HEAD` commit sha when the run executed, or `null` if not a git repo. Binds the evidence to a revision; a consumer that still has a report where `revision` differs from the current `HEAD` is holding **stale evidence** and must re-run. |
| `treeClean` | boolean \| null | Whether the working tree had no uncommitted changes when the run executed (`null` if not a git repo). `false` means the evidence does not correspond to any committed revision — treat it as unreproducible. |
| `baseline` | string \| null | The git ref git checks compared against, or `null`. |
| `startedAt` | string | ISO-8601 start time. The only timestamp in the document. |
| `durationMs` | integer | Total run duration in milliseconds. |
| `summary` | object | Per-status counts plus `requiredTotal`. |
| `checks` | array | One result object per check, in config order. Policy/config synthetic checks (ids `__policy__`, `__config__`) may lead the list. |

## Check result object

```json
{
  "id": "tests",
  "type": "command",
  "title": "Unit tests pass",
  "required": true,
  "status": "PASS|FAIL|ERROR|SKIPPED|UNVERIFIED",
  "exitCode": 0,
  "durationMs": 42,
  "evidence": "short human string",
  "detail": { }
}
```

| Field | Type | Meaning |
|-------|------|---------|
| `id` | string | Unique check id from the config. |
| `type` | string | One of the check types, or `policy` / `config` for synthetic checks. |
| `title` | string | Human title. Defaults to `id`. |
| `required` | boolean | Whether this check gates overall PASS. |
| `status` | string | One of the five statuses. |
| `exitCode` | integer \| null | Process exit code for command checks; `null` otherwise or when killed by signal/timeout. |
| `durationMs` | integer | Per-check duration. |
| `evidence` | string | One-line, redacted, human explanation. |
| `detail` | object | Type-specific, redacted data. **Contains no timestamps.** |

## Remediation packet

`remediation` is a machine-readable list of every check that did not `PASS`,
required ones first, then config order. It is derived from `checks` (same
redaction) so another tool or agent can act on failures without parsing prose.
An all-PASS run has an empty array.

```json
{
  "id": "tests",
  "type": "command",
  "required": true,
  "status": "FAIL|ERROR|SKIPPED|UNVERIFIED",
  "problem": "the check's one-line evidence (redacted)",
  "suggestion": "a deterministic, type-aware next action"
}
```

The `remediation` additions and `treeClean` are backward-compatible under
`schemaVersion` `"1"`: existing consumers ignore unknown keys.

## Invalid invocation (exit 2)

An invalid command line (an unknown flag, a missing/empty option value, an
unexpected argument) with `--json` present still prints one well-formed object
of this same schema, never empty JSON and never a clean exit. It carries every
required field (`startedAt`, `durationMs`, a `summary`) and represents the
failure as a single required `ERROR` check with id `__invocation__` and a
matching `remediation` entry, so `summary.error` always agrees with a real
check row. One documented extra field appears on this object only:

| Field | Type | Meaning |
|-------|------|---------|
| `error` | string | The invocation error message. A convenience duplicate of the `__invocation__` check's `evidence`; present only on the invalid-invocation object. |

## Status model

Per check: `PASS`, `FAIL`, `ERROR`, `SKIPPED`, `UNVERIFIED`.

- `PASS` — the criterion was evaluated and met.
- `FAIL` — the criterion was evaluated and not met.
- `ERROR` — the harness itself could not run (bad config, baseline missing, spawn failure, rejected path).
- `SKIPPED` — the check was intentionally not evaluated.
- `UNVERIFIED` — the criterion could not be evaluated (for example a command check without granted trust, or a git check outside a repo).

Overall is derived:

1. Any check with status `ERROR` → overall `ERROR` (exit 2).
2. Otherwise, any **required** check whose status is not `PASS` → overall `FAIL` (exit 1). This includes `FAIL`, `UNVERIFIED`, and `SKIPPED` on a required check.
3. Otherwise → overall `PASS` (exit 0).

A missing, skipped, or unexecuted **required** check never yields overall `PASS`.

## Redaction

Every string value in the document passes through a secret scrubber before it
is emitted. Known credential shapes (OpenAI `sk-…`, AWS `AKIA…`, GitHub tokens,
JWTs, PEM private-key blocks, long hex, `TOKEN=`/`SECRET=` assignments) are
replaced with `[REDACTED]`. Numbers and booleans are untouched.

The only strings exempt from redaction are the top-level `revision` and
`baseline` fields, and the exemption applies **only when the value is a
plausible git-ref shape** (a 7–64 char hex sha, or a ref name using the
characters git permits). A caller-supplied `--baseline` value that is not a
git-ref shape — for example a credential-shaped label — is redacted like any
other string, so the tool never echoes an arbitrary caller label as a "safe"
ref.

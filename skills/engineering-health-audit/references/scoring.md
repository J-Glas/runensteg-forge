# Gates and scoring

Everything here is implemented in `scripts/lib/gates.mjs`. If the code and this file
disagree, the code is wrong — fix it, do not adjust the document.

## 1. Gate statuses

| Status | Meaning |
|---|---|
| `PASS` | The check ran and found nothing blocking. |
| `FAIL` | The check ran and found a blocking issue. |
| `NOT APPLICABLE` | The check does not apply here (no build script, no lockfile, not part of this mode). |
| `NOT VERIFIED` | The check was required but could not be measured (tool missing, offline, command could not start, budget exhausted). |

`NOT VERIFIED` is never treated as `PASS`. `release-ready` is `NOT VERIFIED` when any
blocking gate is `NOT VERIFIED`, even if nothing failed.

## 2. Gates

| Gate | Blocking | PASS condition | Notes |
|---|---|---|---|
| `secrets` | yes | no security finding from `builtin.secret.*` or `gitleaks.*` above `info` | evaluated with built-in detection even when gitleaks is missing; the evidence says so |
| `critical` | yes | no open, confirmed `critical` finding | any category |
| `stability` | yes | no open `critical`/`high` stability finding | data-integrity proxy |
| `dependencies` | yes | no `high`/`critical` advisory record | `NOT APPLICABLE` without a lockfile |
| `build` | yes | project build command exits 0 | `NOT APPLICABLE` if no build script |
| `typecheck` | yes | type check exits 0 | `tsc --noEmit`, `pyright`, `mypy`, `cargo check` |
| `tests` | yes | test command exits 0 | a command that cannot start is `NOT VERIFIED` |
| `lint` | no | lint command exits 0 | advisory |
| `licenses` | no | no copyleft licence in the resolved inventory | `NOT APPLICABLE` with zero components |
| `release-ready` | yes | computed | `FAIL` if any blocking gate fails; `NOT VERIFIED` if any blocking gate is unverified |

Command sources: `.eha/config.json` → `commands.{build,test,typecheck,lint,performance}`,
else the manifest's scripts, else the ecosystem default. Overrides never disable a
blocking gate — a missing command yields `NOT APPLICABLE`, and `release-ready` then
depends on the remaining measurable gates.

## 3. Finding weights

| Severity | Weight |
|---|---|
| critical | 25 |
| high | 10 |
| medium | 3 |
| low | 1 |
| info | 0 |

`confirmed` findings count with full weight; `suspected` with half; `fixed`,
`false-positive` and `accepted` count zero. Each finding is counted once (deduplicated
by stable ID), regardless of how many scanners saw it.

## 4. Dimension score

```
score = max(0, round(100 − Σ weight(finding)))
```

A dimension is only scored when evidence exists:

| Dimension | Measured when |
|---|---|
| security | built-in analyzers ran over the tree (>1 file) |
| stability | same |
| quality | same |
| testing | analyzers ran, or a test command executed |
| supply-chain | osv-scanner or syft produced a result |
| architecture | mode `architecture` or `deep`, and analyzers ran |
| performance | mode `performance` or `deep` **and** a `performance` command is configured |

Everything else is reported as `not measured` — never as 100.

## 5. Overall score

```
overall = round(mean(dimension scores that are not null))
if any open confirmed critical finding: overall = min(overall, 40)
```

Grades: `A ≥ 90`, `B ≥ 75`, `C ≥ 60`, `D ≥ 40`, `E < 40`.

The cap exists so that no average can hide a critical defect. It is the only
non-additive rule in the model, and the report always shows the uncapped `raw` value
next to it.

## 6. What the score is not

Not a certification, not a comparison across projects of different kinds, and not a
substitute for reading the findings. Two projects at 82 can be in completely different
states. Use `history` for the same project over time — that is the comparison the
number supports.

## 7. Accepted risk

A finding may be marked `accepted` with a reason (`acceptedReason`). It then stops
affecting the score and the gates, appears in the report under "accepted risks", and
must be re-confirmed at the next audit — an accepted risk is a decision with an owner,
not a deletion.

## 8. Anti-gaming rules

- Never lower a threshold, suppress a rule, skip a scanner or disable a gate to reach
  `PASS`.
- Never mark a finding `fixed` without a re-run that no longer reports it.
- Never convert `NOT VERIFIED` into `PASS` in prose.
- If a gate is inconvenient because the project genuinely lacks the capability, the
  correct outcome is `NOT APPLICABLE` with the reason, and a note in the limits.

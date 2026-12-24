# Scoring and gates

## Gates

Defined in `scripts/lib/store.mjs`. Four possible statuses: `PASS`, `FAIL`, `NOT APPLICABLE`,
`NOT VERIFIED`.

| Gate | Blocking | Basis |
| --- | --- | --- |
| `release-metadata` | yes | no finding ≥ medium in the release area |
| `licence` | yes | no finding ≥ medium in the licensing area |
| `legal-artefacts` | yes | no finding ≥ medium in the legal area |
| `privacy` | yes | no finding ≥ medium in the privacy area |
| `distribution` | yes | no finding ≥ medium in the distribution area |
| `commercial` | yes | no finding ≥ medium in the commercial area |
| `security` | yes | no finding ≥ high in the security area |
| `secrets` | yes | no credential match in tracked, shippable content (test paths and gitignored runtime files stay visible but do not block) |
| `repositories-private` | yes | root package not publishable, no publish registry, no auto-publishing workflow |
| `git-identity-and-repository-security` | yes | canonical identity policy present and provider-verified; effective identity and complete reachable history pass `identity-check --all`; the existing repository-private/security gates still apply |
| `tests`, `typecheck` | yes | the executed command passed |
| `build` | no | advisory; the audit skill owns build gating |
| `production-ready` | yes | aggregate of the blocking gates |

`NOT APPLICABLE` (deliberately out of scope, e.g. `--no-commands`) and `NOT VERIFIED` (should have
run, did not, e.g. missing scanner) are different answers on purpose: only the caller can declare a
check out of scope.

## Area scores

```
penalty = Σ w(severity)              confirmed finding
        = Σ w(severity) / 2          suspected finding
w       = critical 25 · high 10 · medium 3 · low 1 · info 0
area    = max(0, 100 − penalty)       null when the area was not examined
overall = mean(examined areas)        capped at 40 while a confirmed critical is open
```

An unexamined area scores `null` and is excluded from the mean — never extrapolated to 100.

Grades: `A ≥ 90` ship it · `B ≥ 75` shippable with named exceptions · `C ≥ 60` gaps before release
· `D ≥ 40` not ready · `E` blocker.

## What a score is not

Not a certification, not a compliance statement, not a substitute for a human release decision. It
summarises measured findings; the report always lists those findings individually.

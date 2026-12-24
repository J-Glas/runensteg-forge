# Finding schema

Used by `scripts/lib/findings.mjs`. Semantic (model-written) findings must use exactly
this shape and are merged with `eha.mjs add-findings --file <json> --invoked`.

```json
{
  "findings": [
    {
      "category": "security|stability|quality|architecture|performance|testing|supply-chain",
      "rule": "semantic.<short-slug>",
      "severity": "critical|high|medium|low|info",
      "confidence": "confirmed|suspected|false-positive",
      "title": "one sentence, states the defect, not the topic",
      "file": "relative/path/from/project/root",
      "line": 42,
      "framework": "OWASP ASVS V5.3.4 / CWE-89",
      "cwe": "CWE-89",
      "explanation": "why this is a defect here",
      "rootCause": "the underlying design decision that produced it",
      "impact": "what breaks, for whom, under which conditions",
      "evidence": "the smallest decisive fragment (redacted)",
      "reproduce": "how to see it again, locally",
      "remediation": "the smallest correct fix",
      "effort": "S|M|L",
      "regressionRisk": "low|medium|high",
      "verification": "the check that proves the fix",
      "status": "open|fixed|accepted|false-positive"
    }
  ]
}
```

## Rules

- **ID**: assigned by the engine as `EHA-<CAT>-<hash8>` from rule + file + evidence
  anchor. Never invent one; re-submitting the same finding keeps its identity.
- **Severity**: consequence, not convenience. `critical` = exploitable now, or data loss
  or a broken trust boundary on a live path. Do not use `critical` for style.
- **Confidence**: `confirmed` only when the defect is visible in the code and its effect
  is demonstrable; `suspected` when the pattern is present but context could disarm it —
  then `verification` must say what would settle it.
- **Evidence**: redacted by the engine, but do not paste secrets yourself either.
- **One finding per cause**, not per location. Twelve copies of one duplicated helper is
  one finding whose evidence lists the locations.
- **Remediation must be actionable by someone who has not read this conversation.**

## Stable identity and trend

The ID survives re-ordering and line shifts, so the same defect keeps one identity across
runs. `state` is assigned per run: `new`, `recurring`, `resolved`. `firstSeen` /
`lastSeen` carry the run IDs. Never re-open a finding by editing its ID.

## Merging

`add-findings` deduplicates by ID, keeps the highest severity for an ID, and preserves
the earliest `firstSeen`. Scanner findings and semantic findings coexist; `source`
records which produced it (`builtin`, `gitleaks`, `osv-scanner`, `syft`, `semgrep`,
`semantic`).

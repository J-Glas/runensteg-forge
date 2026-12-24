# Audit report template

`scripts/lib/report.mjs` renders this structure deterministically. Use this file when
writing a report by hand (e.g. after semantic analysis) so both forms stay comparable.
Do not invent sections; if a section has no content, write `not measured` or
`not applicable` — never a plausible-looking placeholder.

---

# Engineering health audit — {project}

- **Run:** `{runId}` · mode `{mode}`
- **Project path:** `{dir}`
- **Repository state:** `{gitHead}` · {clean|dirty} working tree · branch `{branch}`
- **Stack:** {language} · {frameworks} · {ecosystems}

## 1. Executive summary

**Overall engineering health: {score}/100 ({grade})** {— capped because …}

- Findings: {total} total, {open} open — {n} critical, {n} high, {n} medium, {n} low, {n} info
- Confirmed: {n} · suspected: {n}
- Release readiness: **{PASS|FAIL|NOT VERIFIED}**

## 2. Scope and method

Mode, categories in scope, phases executed, files considered.

## 3. Tools applied

| Tool | Status | Version | Note |

Unavailable tools are listed with `NOT VERIFIED` and the reason. Built-in analyzers
always run.

## 4. Quality gates

| Gate | Blocking | Status | Evidence |

## 5. Scores by dimension

| Dimension | Score | Grade |

Unmeasured dimensions say `not measured`.

## 6–12. Findings by category

Security · stability · quality · architecture · performance · testing · supply chain.
One table per category: ID, severity, confidence, location, finding, framework.

## 13. Prioritised remediation backlog

Ordered by severity, then blast radius, then effort. Every row actionable.

## 14. Implemented fixes

Empty if read-only. Each entry: finding ID, change, verification result.

## 15. Verification and baseline comparison

New / recurring / resolved counts, score delta against the previous run.

## 16. Detailed findings

Full record for critical/high/medium: explanation, root cause, impact, evidence,
reproduction, remediation, effort, regression risk, verification method.

## 17. Remaining and accepted risks

Explicit, with owner or reason. Accepted risks are decisions, not deletions.

## 18. Audit limitations

What was not measured and why (missing tool, offline, budget, out-of-scope category).

## 19. Recommended next actions

Smallest set of actions that would move the worst gate.

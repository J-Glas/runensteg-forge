---
name: codebase-insights
description: "Deterministic, token-free source metrics for a repository or the registered portfolio (lines of code by language, application versus test split, comment ratio, history and before/after deltas). Manual invocation only — activate exclusively when the user explicitly asks for code metrics, lines-of-code counts, a portfolio baseline or a before/after size comparison, or names this skill. Never activate automatically, on session start, after code changes, or from another skill; it is a measurement tool, not a review."
metadata:
  version: "1.0"
  spec: agentskills.io
  canonical: "~/.agents/skills/codebase-insights"
  invocation: manual-only
  runtime: "node >= 20, no third-party dependencies, no network"
---

# Codebase Insights

Counting, not judging. The numbers here describe size and shape; they are never evidence
of quality, and an increase is never automatically an improvement.

**Manual-only.** Run it when you want a number, not on every change.

## 1. Commands

```bash
node ~/.agents/bin/cbi count      --project <path>     # one repository
node ~/.agents/bin/cbi portfolio                        # registered projects
node ~/.agents/bin/cbi history    --project <path>      # recorded measurements
node ~/.agents/bin/cbi compare    --project <path>      # last two, with the delta
```

`--json` on every command for machine consumption. `portfolio` reads the same registry as
`engineering-health-audit` and `git-publish-council` (`~/.agents/projects.json`), so a
project is registered once, not three times.

## 2. What is counted (and what is not)

- **Source files only.** The file list comes from `git ls-files --cached --others
  --exclude-standard` when the directory is a git repository, so `.gitignore` decides what
  is source. Without git, a directory walk with an explicit ignore list is used.
- **Excluded always:** dependency and build directories (`node_modules`, `dist`, `build`,
  `out`, `coverage`, `target`, `vendor`, virtualenvs, caches), lockfiles
  (`package-lock.json`, `pnpm-lock.yaml`, `yarn.lock`, …), minified bundles and source maps.
- **Code / comment / blank** are separated per language using that language's line and
  block comment tokens. This is line-based counting, not a parser: a trailing comment on a
  code line counts as code, a Python docstring counts as a comment.
- **Application vs test** is decided by path (`tests/`, `__tests__/`, `spec/`, `e2e/`,
  `fixtures/`).
- Binary files and files over 2 MiB are skipped and reported as `skippedFiles`.

## 3. History

Every `count`/`portfolio` run appends one line to
`~/.agents/insights/<project>-<hash>/history.jsonl`. That is the before/after evidence —
`compare` reads it instead of trusting a note in a report. History is local state and is
gitignored; it contains no source, only numbers.

## 4. How to report the numbers honestly

- State the measurement method next to the number (`line-based, git-aware file list`).
- Never present LOC as quality, and never describe a larger codebase as better.
- Prefer the test/app ratio and comment ratio as *descriptions*, not as targets.
- If a metric changed because files were excluded differently, say so before quoting a delta.

## 5. Boundaries

No network, no model, no telemetry, no background service, no dashboard. It writes only
under `~/.agents/insights/`. Deleting that directory loses history, nothing else.

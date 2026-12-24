# codebase-insights — usage

Deterministic, token-free source metrics. No network, no model, no dependencies.

```bash
cbi count     --project <path>   # one repository
cbi portfolio                    # registered projects (~/.agents/projects.json)
cbi history   --project <path>   # recorded measurements
cbi compare   --project <path>   # last two measurements with the delta
```

Counting method: `git ls-files --cached --others --exclude-standard` (so `.gitignore`
decides what is source), dependency/build directories, lockfiles, minified bundles and
source maps excluded, binary files and files > 2 MiB skipped. Lines are classified as
code / comment / blank per language using that language's comment tokens — line-based,
not a parser. Application, test and docs/config code are reported in separate buckets
because "test/app ratio" is only meaningful for program code.

History is appended per run to `~/.agents/insights/<project>-<hash>/history.jsonl`
(local, gitignored, numbers only). That file — not a note in a report — is the
before/after evidence `compare` uses.

Never present LOC as quality, and never call a larger codebase an improvement.

Tests: `node tests/run-tests.mjs` (22 assertions, isolated `AGENTS_HOME`).

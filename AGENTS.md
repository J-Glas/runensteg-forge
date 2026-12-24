# Repository instructions

- Work strictly sequentially: no parallel workflows, subagents, or test runs.
- Run focused tests first; when a suite is necessary, use `node --test --test-concurrency=2`.
- Make at most two fix attempts per problem, then stop and report the exact failure.
- Do not start open-ended regex or redaction loops; document edge cases in `docs/KNOWN-LIMITATIONS.md`.
- Do not modify `cli/src/redact.mjs`, `cli/src/checks.mjs`, `cli/src/exec.mjs`, or `cli/tests/*` without explicit owner approval.
- Preserve all skills, backups, and unrelated work; secondary skills remain optional/experimental.
- Stop before irreversible or outward-facing actions such as tags, releases, public switches, pushes, or publication unless the owner explicitly approves.

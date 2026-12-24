# Contributing

Thanks for considering a contribution. This toolkit favors quality over size:
a well-tested helper or a sharp, generic skill is worth more than volume.

## Ground rules

- **Verified, not claimed.** Every change ships with the evidence that it
  works: tests, a check run, or inspected output. "It should work" is not
  evidence. The repository's own gate (`node tools/check-repo.mjs`) and test
  suites must pass.
- **No private or instance-specific data.** Never add real hosts, accounts,
  budgets, notification endpoints, local filesystem paths, personal names, or
  internal repository names. Use placeholders and synthetic examples. The
  secret/PII gate and the gitleaks config will flag obvious cases, but you are
  responsible for the semantic review.
- **Provenance before inclusion.** Any skill or snippet copied from elsewhere
  needs a classification (see `docs/PROVENANCE.md`). First-party content is
  MIT. Third-party content is **referenced** in `third-party.json` with a
  pinned commit and license, not vendored — unless it carries its own license
  text and a provenance record in the skill directory.
- **No new runtime dependencies.** The CLI and tools are Node standard library
  only. If you think a dependency is unavoidable, open an issue first and make
  the case.
- **Small, reviewable commits.** One logical change per commit, present-tense
  summary, body explaining why.

## Development

```bash
# from a clean checkout (Node >= 18)
node tools/check-repo.mjs                 # release gate: provenance, secrets, license
node --test "tools/tests/*.test.mjs"      # tool tests
node --test cli/tests/                     # CLI + adversarial fixtures
node cli/bin/agent-verify.mjs run --config verification.json --trust-commands
```

A change to the CLI must keep the adversarial fixtures green and must not
produce a single false `PASS` (see `cli/tests/REPORT.md`). Never weaken a test
to make it pass; fix the code or mark the case honestly.

## Pull requests

- Describe what changed and how you verified it (paste the commands you ran).
- Keep the PR focused; unrelated cleanups go in their own PR.
- CI (`.github/workflows/ci.yml`) runs the gate, tests, and secret scan on
  Linux, macOS, and Windows across Node 18/20/22. It must be green.
- By contributing you agree your contribution is licensed under the
  repository's MIT license (CodeGuard content remains CC-BY-4.0).

## Code of conduct

This project follows the [Contributor Covenant](CODE_OF_CONDUCT.md).

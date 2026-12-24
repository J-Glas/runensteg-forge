# Audit methodology — how a change in the numbers is explained

This file exists because a falling finding count is not evidence of better software. A scan can
change for four different reasons, and they must never be mixed:

1. **Software changed.** Code was fixed, so a rule no longer matches.
2. **Scanner precision changed.** A rule got smarter: fewer false positives, or the same finding
   at a lower confidence.
3. **Recall changed.** A rule got broader: a defect that was previously invisible is now found.
4. **Scoring changed.** The formula or the gate thresholds changed.

Only (1) is an engineering improvement. (2) and (3) are improvements to the *instrument*, and
they are recorded as such. (4) is recorded as a methodology change with its own before/after
table. A run that lowers the score while raising recall is not a regression in the software.

## Fixed comparison method

For any before/after claim, run exactly this and keep both artifacts:

```sh
node ~/.agents/skills/engineering-health-audit/scripts/eha.mjs scan \
  --project <path> --mode standard --invoked          # writes audits/<slug>/runs/<stamp>/
```

Both runs must use the same mode, the same tool availability (external scanners present or
absent), and the same `--no-commands` flag. A run with typecheck/tests enabled can fail gates
for reasons unrelated to the finding count, and a run without them cannot prove readiness; a
comparison must state which of the two it is. Findings are compared by `rule` and `file`, not by
the headline number, because a rule that moves a finding from medium to info changes the number
without changing the code.

## Worked example of a measurement

Project: `example-service` (synthetic), mode `standard`, gates executed.

| Run | Findings | critical | high | medium | low | info | Score | What changed |
|---|---|---|---|---|---|---|---|---|
| 2026-11-25 21:59 | 733 | 0 | 1 | 290 | 317 | 125 | 46 | baseline before the lexer work |
| 2026-11-26 09:39 | 725 | 0 | 4 | 267 | 319 | 135 | 45 | recall: a new rule catches shell commands built from template interpolations; it also over-matched `db.exec()` (false positives) |
| 2026-11-26 09:46 | 721 | 0 | **0** | 267 | 319 | 135 | 53 | precision: the new rule excludes SQL receivers; the four false positives are gone |
| 2026-11-26 09:54 | 726 | 0 | 0 | 272 | 319 | 135 | 53 | recall: a timeout-gated fetch was reported because the rule only looked 8 lines ahead; the argument span is used now, so 5 genuine cases appeared and the false positive in backend-client.ts disappeared |
| 2026-11-26 10:00 | 726 | 0 | 0 | **154** | 437 | 135 | 53 | classification, not suppression: 120 network calls in tests and e2e scripts moved from medium to low (identical total) |

How each delta is classified:

- **Recall (new detection), 0 → 4 high:** `builtin.sast.shell-exec-template` did not exist before.
  It is a genuine gap: `exec(\`tar -xzf ${file}\`)` is CWE-78 and the older rule only matched
  string concatenation with `+`.
- **Precision (new false positives), 4 high → 0:** all four hits were `db.exec()` with a SQL
  template. Excluded by receiver name and by a SQL keyword directly after the opening backtick.
- **Recall restored, two false negatives fixed:** the previous precision pass guarded every rule
  with a per-line quote counter. An apostrophe in a block comment (`/* don't */ eval(x)`) or a
  quote inside a regex literal (`/[^"]/; eval(x)`) left the counter believing the rest of the line
  was a string, so a real `eval()` sank without a finding. Replaced by a one-pass lexer; both cases
  are now fixtures.
- **Not a software improvement:** the drop from 733 to 721 findings between the baseline and the
  final run is explained by the rule changes above plus repository content added the same day. No
  finding was suppressed to reach it.

## Known limitations of the instrument (accepted residual risk)

| Limitation | Consequence | Why it stays |
|---|---|---|
| The lexer is lexical, not semantic | A multi-line regex literal or an unterminated string can mis-classify the region that follows it | It can only make the analyzer more cautious inside that region, and a parser-level analysis would need a real AST for eight languages |
| Rules are pattern-based | A sink constructed indirectly (a variable holding a function name) is invisible | The instrument is a floor, not a substitute for review; `--mode deep` adds external scanners |
| `notContext` exclusions are name and content heuristics | A shell wrapper that is literally named `db` would be missed | Narrow and documented; the alternative was a false positive on every SQL migration |
| Two platform skips in the project's own suite | Windows has no POSIX mode bits; one tar fixture needs a real symlink | Documented in the project's `docs/TEST-SKIPS.md`, with the security-relevant ones converted to run |

## Rules for changing a rule

1. A rule change needs a fixture that fails without it, in both directions where applicable: one
   file that must be reported, one that must not.
2. Never lower a severity to make a gate pass. Lower it, or exclude it, only with a written reason
   in `compliance/LEGAL-RISK-REGISTER.md` or the project's own risk register.
3. A suppression comment with a written justification downgrades a finding to `info`; it never
   deletes it.
4. If a change moves the aggregate score, record it in this file with the run identifiers.

## Status of the twelve rule changes from the earlier sprint

The earlier pass touched rules to cut false positives. Each one was re-checked in this pass
against an adversarial fixture, in both directions. "Proved by" names the assertion that fails
without the rule.

| Item | Verdict | Proved by |
|---|---|---|
| Secret detection in test files | **works**: a credential-shaped literal in a test stays visible, at `medium`/`suspected`, never silently dropped | EHA builtin: `inTest` branch, fixture `vuln-js`; PRC `T2f` |
| Secret detection in ignored files | **works**: a credential in a gitignored runtime file is still reported as a finding, only the *gate* is not blocked | PRC `T2p`, `T2q`, `T2r` |
| Secret detection in untracked files | **not separately verified**: the ignored-file case is proved (PRC `T2r`); an untracked-but-not-ignored file goes through the same discovery and scan path, but no fixture isolates it. Recorded as an assumption, not as evidence | — |
| Secret leakage into release artifacts | **works**: a credential in the client bundle is a critical finding and fails the `secrets` gate | PRC `T2f`, `readiness.commercial.secret-in-client-bundle` |
| Secrets after the string-literal guard | **works**, and was at risk: the guard could have blinded the scanner, since every secret is a string. Verified by fixture: the secret rules run before the guard and the guard is not applied to them | EHA `T2y a credential inside a string literal is still a secret` |
| Plaintext HTTP exemptions | **partly**: a remote `http://` endpoint is still a finding; a loopback/LAN endpoint is not | PRC `T2m` (unsafe web surface detected), `T2o` (LAN endpoint not a finding). **Not verified in this pass:** that a *public* IP over plain HTTP is caught — the fixture covers hostnames only. Recorded as open, not as passing |
| Private network and LAN exemptions | **works as designed**, with the residual risk above. A LAN endpoint is not a transport-security defect; a public one is. The rule does not exempt `http://` for public hosts | PRC `T2o`, `readiness.security.plaintext-remote-endpoint` |
| CSP parsing | **works**: unsafe directives are detected, `'self'`-only is not | PRC `T2m` (`readiness.security.csp-unsafe-directives`), EHA extension checks |
| Browser extension permission checks | **works**: overbroad permissions (`<all_urls>`, `tabs` without use) are findings; optional host permissions are not treated as safe | PRC `T2m` (`readiness.security.overbroad-permissions`), `readiness.distribution.extension-manifest-incomplete` |
| Version drift checks | **works**: a placeholder version and a manifest/`package.json` mismatch are both detected | PRC `T2b`, `T2m` (`readiness.release.placeholder-version`, `readiness.release.version-drift`) |
| Legal document detection | **was broken, fixed in this pass**: a file with the right name passed; content, placeholders and a trademark in the product name are now required | PRC `T2v`, `T2w`, `T2x` |
| Release workflow trigger detection | **works**: a release gated behind a tag or manual dispatch is reported, not blocked | PRC `T2p` |
| Dependency findings | **works**: a copyleft or non-commercial dependency is reported as `suspected`, never as confirmed on a name alone | PRC `T2n`, `readiness.legal.copyleft-dependency` |
| Missing assertion detection | **works**: only collected tests can be "missing an assertion"; a helper under `tests/` is `info` | EHA `T2m`, `T2n` (fixture `vuln-js/tests/helpers/noise.js`) |

Two items remain **open on purpose**, and neither is reported as passing:

1. a public IP over plain HTTP (the fixture uses hostnames);
2. the mobile scraper's race-based `fetch` timeout, which cancels the caller's promise but not
   the request. Fixing it means editing mobile code whose tests cannot run in this environment.

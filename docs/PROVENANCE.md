# Provenance policy

Nothing enters this repository until its origin is classified. The private
source repository contains a mixture of first-party skills, imported
third-party skills, and private operational configuration; "not in the lock
file" does not mean "written here".

## Classification per skill

Every candidate skill gets exactly one classification before export:

| Class | Meaning | Export rule |
| --- | --- | --- |
| `first-party` | Written for this toolkit, no copied third-party text | May be included under the root MIT license |
| `third-party-referenced` | Imported from an upstream project, unmodified | Not copied; entry in `third-party.json` with upstream, pinned commit, license |
| `third-party-modified` | Imported and locally changed | Included only with upstream license text and a provenance record in the skill directory |
| `private` | Contains instance data (hosts, accounts, budgets, endpoints, local paths, internal process) | Never exported |
| `unknown` | Origin not yet verified | Not exported until classified |

## Checks before any public release

1. Provenance inventory complete: every skill in the source classified,
   counts reconciled against the source registry.
2. Secret scan over the full history of this repository (gitleaks or
   equivalent), plus a denylist scan for local paths, private domains,
   IP addresses, and notification topics.
3. License check: root license present, every third-party entry has a
   license, and any copied third-party text carries its license.
4. Registry hashes verified against actual content, not only classified.
5. No personal data: commit identity uses a noreply address, no local
   filesystem paths, no internal repository or infrastructure names.

## Known findings from the 2026-12-16 audit of the source

- 121 skills in the source registry; only 29 pinned in the source lock file.
- Imported packs (e.g. Cloudflare, AWS) were vendored without their license
  texts; they become manifest references here instead of copies.
- One skill carries complete CC-BY-4.0 provenance in the source and is the
  model for the `third-party-modified` rule.
- Registry hash drift existed in the source (40 of 121 hashes stale);
  hash verification is therefore a release gate, not a report.

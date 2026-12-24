# Privacy, legal and licensing artefacts

This skill checks that the artefacts exist and are consistent. It does not decide whether they are
legally sufficient — that belongs to `legal-compliance` and, where required, to qualified counsel.

## Privacy

| Check | Why it matters |
| --- | --- |
| policy exists | GDPR Art. 13/14 requires information at collection time |
| retention stated | Art. 5(1)(e) storage limitation |
| no PII in logs | Art. 32 confidentiality; a log is a data store |
| telemetry not default-on | Art. 6/7 lawful basis; ePrivacy consent |
| third-party hosts documented | Art. 28 processor documentation |

A local-first application still processes personal data: course names, deadlines and grades are
personal for the person they belong to.

## Legal

- `legal.no-terms` — a commercial offer needs terms; without them the contract is whatever a court
  infers.
- `legal.no-third-party-notices` — Apache-2.0 §4(d) and MIT both require attribution.
- `legal.copyleft-dependency` — always `suspected`: a dependency name that suggests GPL/AGPL/SSPL is
  a prompt to confirm with the licence text or the SBOM.
- `legal.no-copyright-holder` — a licence without a holder protects nobody.

Never invent a licence, never invent terms, never claim a compliance certification.

## Licensing

`licensing.no-license-file`, `licensing.no-spdx-field`, `licensing.manifest-file-mismatch` (manifest
says MIT, file is Apache — a contradiction that confuses every consumer),
`licensing.unlicensed-binary-assets`. For a private product `UNLICENSED` in `package.json` plus a
proprietary LICENSE file is legitimate: the checks require consistency, not openness.

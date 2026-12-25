# IP, copyright, and licensing playbook

Version 1.0 · Legal anchors: UrhG (especially §§ 69a–69g, 44a, 44b, 51, 51a, 63,
13, 106, 108b), MarkenG (§§ 14, 23, 143), PatG (§ 142), GeschGehG (§§ 2–5, 23),
UWG (§§ 3, 4, 16), EU: Directive 2009/24/EC (software), Directive (EU)
2016/943, DSM Directive (Art. 3, 4, 17). Standards: REUSE 3.3, SPDX 3.0.1,
CycloneDX 1.7, ISO/IEC 5230:2020, ISO/IEC 18974:2023.

**Principles**
- Missing license information is **not** permission to use — it is a finding
  (unknown license ⇒ no distribution right).
- Never remove or alter copyright notices without a demonstrated basis.
- Never invent license holders, license texts, or permissions.
- Unclear provenance ⇒ `Unknown / Requires Legal Review` with evidence of the
  review attempt (file, search, hash).

## 1. Codebase inventory

| Check | Procedure | Typical finding |
|---|---|---|
| Own vs. third-party code | headers, copyright lines, REUSE tags, commit history, style comparison | third-party code without a license |
| Copied fragments (Stack Overflow, blogs, other repositories) | conspicuous comments, URLs, identical structures, hash comparison | unmet license/attribution obligation |
| AI-generated code | document tool/model and provider terms (rights transfer, output policy) | unclear chain of title, assumed copyright protection that may not exist |
| Vendored/forced dependencies | `vendor/`, `third_party/`, embedded minified files | missing license text/NOTICE, introduced copyleft |
| Generated artifacts | build output, lockfiles, generated icons/fonts | generator provenance/chain of title unresolved |
| Test and training data | fixtures, screenshots, course content | third-party content without permission; persisted PII |

## 2. Licenses & compatibility

1. **Record:** license per component (SPDX identifier), version, source,
   direct/transitive dependency, distribution path (shipped? build only?). Tools:
   `pnpm licenses list`, `syft`, `reuse lint`.
2. **Classify:** permissive (MIT/BSD/Apache-2.0/ISC) · weak copyleft
   (LGPL/MPL/EPL) · strong copyleft (GPL/AGPL) · unclear/proprietary/none.
3. **Check compatibility** against the actual distribution tree:
   - AGPL/SSPL/“Commons Clause”/non-commercial in the shipped bundle →
     **Critical**, distribution blocked until replaced or the source-offer
     question is legally resolved.
   - GPL in the bundle → source availability + license text + change notice
     required; block distribution if refused.
   - LGPL dynamically linked → permitted, but document the relinking option.
   - Apache-2.0 → pass on NOTICE and observe the patent clause.
   - Dual license (e.g. `MIT OR GPL-3.0-or-later`) → document the chosen option
     and name it in NOTICE.
4. **Fulfill obligations:** include license texts, NOTICE/THIRD_PARTY_NOTICES,
   attribution (including CC-BY content such as caniuse-lite), source offer,
   change marking, and no additional restrictions.

## 3. Assets

For a product name, reference the evidence from `brand-naming-clearance` in the
private review report. Document logo provenance in the asset inventory separately
from rights in the name. Before beta or commercial use, document the relevant
review scope of `BRAND_AND_TRADEMARK_CLEARANCE`.

For **every** shipped asset (image, icon, font, audio, video, model, sound):
provenance, license, evidence (receipt, URL, tool/prompt), modifications, and
redistribution rights. If evidence is missing: finding + documented replacement
with an own/AI asset (document AI provenance too; do not assume protectability).
No Google Fonts/CDN integration without review (transfer + license). Do not embed
third-party trademarks/logos.

## 4. Trademarks & product names

- Nominative use for interoperability is narrower than “descriptive” use.
- Product name containing a third-party mark (e.g. “<third-party mark> Bridge”)
  → confusion/officiality risk: `Unknown/High`, a legal decision only. Document
  options: rename, add “unofficial”, check the owner's trademark policy.
- No logos, trade-dress imitation, or suggestion of endorsement.
- Trademark research sources: DPMA register, EUIPO eSearch, WIPO Global Brand
  Database (record the result with its date as evidence).

## 5. Patents & trade secrets

- Do not “review away” patent risk: document a research pointer (technology,
  jurisdiction, recommendation: professional search).
- Trade secrets: no third-party confidential information in the repository
  (customer, employer, NDA content); reverse engineering only within § 69d/§ 69e
  UrhG and § 3 GeschGehG; maintain clean-room documentation.
- Do not take code from former employers' projects (chain of title).

## 6. SBOM & evidence

- Generate a CycloneDX 1.7 (JSON) SBOM per release (`tools/sbom.mjs`), including
  components with `name`, `version`, `purl`, `licenses`, `supplier`, dependency
  edges, and `metadata.timestamp`; check the CISA 2026 minimum elements.
- License inventory as a table (SPDX ID, component, version, distribution
  relevance, obligation, fulfilled?).
- `reuse lint` result as evidence of file-by-file marking.

## 7. Recurring misconceptions

| Assumption | Reality |
|---|---|
| “No LICENSE in the repo = free to use” | The opposite: without a license, there are no rights. |
| “Public on GitHub = open source” | Public ≠ licensed. |
| “Only a dev dependency, so it does not matter” | If it enters the bundle (bundler/minifier, `dist`), it counts. |
| “MIT means anything goes” | The license text + copyright must be included. |
| “AI-generated = free of third-party rights” | Output may infringe third-party rights; protectability is unclear. |
| “Attribution in the README is enough” | On distribution it must reach the recipient (NOTICE/About dialog). |

# Risk Classification — findings, levels, mandatory fields

Version 1.0. Every compliance finding follows this schema regardless of the
framework. The schema feeds the Legal Risk Register (`templates/RISK-REGISTER.md`).

## Levels

| Level | Meaning | Typical consequence |
|---|---|---|
| **Critical** | Legal violation with sanction, criminal, or business-existence risk; irreversible disclosure of personal data; license violation that makes distribution legally impossible. | Blocks public publication; immediate escalation (legal review); isolation/rollback where appropriate. |
| **High** | Clear obligation breach or high third-country/copyleft/trademark risk; missing mandatory information. | Blocks release of the affected distribution path until remediated or a documented decision is made. |
| **Medium** | Obligation with discretion or scope ambiguity, or several small gaps with cumulative effect. | Fix before release or document with residual risk and a deadline. |
| **Low** | Formal defect, missing source attribution without legal consequence, hardening opportunity. | Backlog; fix in batches. |
| **Informational** | Observation or future obligation; no action needed today. | Register entry with the effective date. |
| **Unknown / Requires Legal Review** | Facts or legal situation cannot be conclusively assessed (missing provenance, interpretive question, patent issue, trademark similarity). | Track as an open risk, owner “owner/qualified legal review”, document the gate decision. |

No finding may remain without a level. “Not verifiable” is **not** a level of
“conformant”.

## Mandatory fields per finding

1. `ID` — stable, e.g. `LR-001` (Legal Risk 001).
2. `Title` — one specific sentence.
3. `Description` — the facts, without assessment.
4. `Affected files/components` — paths, modules, configurations, contracts.
5. `Legal basis / framework reference` — provision (article/§ + law) or framework
   + **version**.
6. `Evidence` — file:line, scan run, runtime observation, contract clause,
   screenshot; no finding without evidence.
7. `Risk assessment` — level (above).
8. `Likelihood` — low/medium/high + rationale (technically reachable? triggered by
   users, third parties, updates?).
9. `Potential impact` — personnel, financial (regulatory framework), reputational,
   operational.
10. `Recommended action` — phrased so it can be verified.
11. `Technical implementation` — concrete change (file, configuration, default).
12. `Validation` — how effectiveness was evidenced (test, run, scan, diff).
13. `Residual risk` — what remains, described with an estimate.
14. `Confidence` — high/medium/low, with a reason (e.g. “legal situation requires
    interpretation”, “provenance cannot be evidenced”).

## Assessment rules

- **Risk = likelihood × impact**, not “effort to fix”.
- **Cumulative effect** of several Low findings can produce Medium/High (e.g.
  multiple missing attributions).
- **Automated scans** produce evidence for category 1 (Policy § 10), never overall
  approval.
- **Burden of proof:** anyone claiming “conformant” names evidence + date; anyone
  without evidence records `Unknown`.
- **Future obligations** receive level “Informational” with `effective from
  <date>` — not “High because it will be mandatory at some point”.
- **Residual risk** is always stated, even if it is “none identified”.

## Example classifications

| Facts | Level | Reason |
|---|---|---|
| Cloud AI provider in a third country without adequacy/SCC, receiving personal metadata | High–Critical | Art. 44 ff. DSGVO; remedy: local/opt-in with SCC + TIA or provider change |
| No LICENSE file in the distribution tree | High | Without a license there is no permission to use; distribution is vulnerable |
| GPL/AGPL in the shipped bundle without a source offer | Critical | Copyleft violation; distribution blocked |
| Product name contains a third-party registered mark | Unknown/High | likelihood of confusion; legal decision only |
| Missing copyright notice in one source file | Low | formal defect; REUSE/attribution |
| Telemetry SDK without opt-in | High | Art. 25/§ 25 TDDDG, transparency |
| Asset without evidenced provenance (photo/stock) | Unknown | ownership question open |
